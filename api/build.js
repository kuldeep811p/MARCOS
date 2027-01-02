const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const MAX_PROMPT = 12000;
const MAX_FILES = 24;
const MAX_FILE_CHARS = 45000;
const ALLOWED_EXTENSIONS = new Set(["html", "css", "js", "json", "md", "svg", "txt"]);
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 4;
const requestsByIp = new Map();

function send(res, status, data) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.end(JSON.stringify(data));
}
function cleanFiles(files) {
  if (!Array.isArray(files)) return [];
  return files.slice(0, MAX_FILES).filter(file => {
    if (!file || typeof file.path !== "string" || typeof file.content !== "string") return false;
    const path = file.path;
    const ext = path.split(".").pop().toLowerCase();
    return path.length <= 180 && /^[a-zA-Z0-9_./-]+$/.test(path) &&
      !path.startsWith("/") && !path.includes("\\\\") &&
      !path.split("/").includes("..") && ALLOWED_EXTENSIONS.has(ext) &&
      file.content.length <= MAX_FILE_CHARS;
  }).map(file => ({ path: file.path, content: file.content }));
}
function parseJson(text) {
  let source = String(text || "").trim();
  if (source.startsWith("```")) {
    source = source.slice(source.indexOf("\n") + 1);
    if (source.endsWith("```")) source = source.slice(0, -3).trim();
  }
  return JSON.parse(source);
}
async function callGemini(instructions, input) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("MARCOS builder is not configured. The owner must add GEMINI_API_KEY in Vercel."), { status: 503 });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(MODEL) + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 16000, responseMimeType: "application/json" }
      }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = response.status === 429 ? "The AI service is busy. Wait a moment and retry." : "The AI builder could not complete this request. Check the configured Gemini model and API key.";
      throw Object.assign(new Error(message), { status: response.status === 429 ? 429 : 502 });
    }
    const output = data.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("") || "";
    if (!output) throw new Error("The AI builder returned an empty response.");
    return output;
  } finally { clearTimeout(timer); }
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "Method not allowed." }); }
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  let bodySize = 0;
  try { bodySize = Buffer.byteLength(JSON.stringify(body)); } catch (_) { return send(res, 400, { error: "Invalid request body." }); }
  if (bodySize > 900000) return send(res, 413, { error: "Project context is too large. Reduce the number or size of project files." });
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const forwarded = req.headers?.["x-vercel-forwarded-for"] || req.headers?.["x-forwarded-for"] || "unknown";
  const clientKey = String(forwarded).split(",")[0].trim().slice(0, 100) || "unknown";
  const now = Date.now();
  const recent = (requestsByIp.get(clientKey) || []).filter(time => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requestsByIp.set(clientKey, recent);
    return send(res, 429, { error: "You've reached the short-term build limit. Please wait a minute and try again." });
  }
  recent.push(now);
  requestsByIp.set(clientKey, recent);
  if (requestsByIp.size > 2000) {
    for (const [key, times] of requestsByIp) {
      if (!times.length || now - times[times.length - 1] >= RATE_WINDOW_MS) requestsByIp.delete(key);
    }
  }
  const mode = body.mode === "edit" ? "edit" : "create";
  const existing = cleanFiles(body.files);
  if (!prompt || prompt.length > MAX_PROMPT) return send(res, 400, { error: "Enter a project description (maximum 12,000 characters)." });
  if (mode === "edit" && !existing.length) return send(res, 400, { error: "There are no project files to update yet." });
  const instructions = [
    "You are MARCOS Build Engine, an expert product engineer. Return ONLY valid JSON, no markdown.",
    "Output schema: { \"name\": string, \"summary\": string, \"plan\": [string], \"files\": [{\"path\": string, \"content\": string}], \"checks\": [string] }.",
    "Build polished, responsive, accessible, working web apps using HTML, CSS and vanilla JavaScript. Include index.html and every required CSS/JS asset.",
    "Use relative paths. Do not invent backend endpoints, credentials, connected services, or real authentication. Use localStorage for demo persistence and clearly describe demo-only behavior.",
    "Make controls functional; include loading, empty, success and error states where relevant. Use semantic HTML, keyboard access and safe DOM APIs.",
    "Preview supports static HTML/CSS/JS in a sandboxed iframe. Do not generate Node servers, build scripts, package installation instructions or claim arbitrary npm dependencies work.",
    "In edit mode preserve existing features and return only changed or added files. Never delete files by omission. Include only files that actually changed.",
    "Maximum 24 files, 45,000 characters per file. Allowed extensions: html, css, js, json, md, svg, txt."
  ].join("\n");
  let input = "TASK MODE: " + mode.toUpperCase() + "\nUSER REQUEST:\n" + prompt;
  if (mode === "edit") input += "\nEXISTING PROJECT FILES (preserve features; return changed files only):\n" + JSON.stringify(existing);
  try {
    const raw = await callGemini(instructions, input);
    const result = parseJson(raw);
    const files = cleanFiles(result.files);
    if (mode === "create" && !files.some(file => file.path === "index.html")) throw new Error("The generated project is missing index.html. Please retry with a clearer request.");
    if (!files.length) throw new Error("No valid project files were generated. Please retry.");
    return send(res, 200, {
      name: typeof result.name === "string" ? result.name.slice(0, 80) : "Untitled project",
      summary: typeof result.summary === "string" ? result.summary.slice(0, 1200) : "Project updated.",
      plan: Array.isArray(result.plan) ? result.plan.slice(0, 10).map(value => String(value).slice(0, 240)) : [],
      files,
      checks: Array.isArray(result.checks) ? result.checks.slice(0, 10).map(value => String(value).slice(0, 240)) : []
    });
  } catch (error) {
    return send(res, error.status || 502, { error: error.name === "AbortError" ? "The build took too long. Try a smaller first version." : (error instanceof SyntaxError ? "The AI returned an invalid project format. Please retry." : error.message || "Build failed.") });
  }
};

module.exports.config = { maxDuration: 60 };
