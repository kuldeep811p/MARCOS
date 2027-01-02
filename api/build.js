const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_PROMPT = 12000;
const MAX_FILES = 24;
const MAX_FILE_CHARS = 45000;
const ALLOWED = /^(index\\.html|[^.\\/][a-zA-Z0-9_./-]*\\.(html|css|js|json|md|svg|txt))$/;

function send(res, status, data) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.end(JSON.stringify(data));
}
function cleanFiles(files) {
  if (!Array.isArray(files)) return [];
  return files.slice(0, MAX_FILES).filter(f =>
    f && typeof f.path === "string" && ALLOWED.test(f.path) &&
    !f.path.split("/").includes("..") &&
    typeof f.content === "string" && f.content.length <= MAX_FILE_CHARS
  ).map(f => ({ path: f.path, content: f.content }));
}
function parseJson(text) {
  const source = String(text || "").trim().replace(/^\`\`\`(?:json)?\\s*/i, "").replace(/\\s*\`\`\`$/, "");
  try { return JSON.parse(source); } catch (_) {
    const match = source.match(/\\{[\\s\\S]*\\}/);
    if (!match) throw new Error("The builder returned an invalid project response.");
    return JSON.parse(match[0]);
  }
}
async function callGemini(prompt, contents) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw Object.assign(new Error("MARCOS builder is not configured. The owner must add GEMINI_API_KEY in Vercel."), { status: 503 });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(MODEL) + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: "user", parts: [{ text: contents }] }],
        generationConfig: { temperature: 0.35, maxOutputTokens: 16000, responseMimeType: "application/json" }
      }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = response.status === 429 ? "The AI service is busy. Wait a moment and retry." : "The AI builder could not complete this request. Check the configured Gemini model and API key.";
      throw Object.assign(new Error(message), { status: response.status === 429 ? 429 : 502 });
    }
    const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "";
    if (!text) throw new Error("The AI builder returned an empty response.");
    return text;
  } finally { clearTimeout(timer); }
}
module.exports = async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "Method not allowed." }); }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const mode = body.mode === "edit" ? "edit" : "create";
  const existing = cleanFiles(body.files);
  if (!prompt || prompt.length > MAX_PROMPT) return send(res, 400, { error: "Enter a project description (maximum 12,000 characters)." });
  if (mode === "edit" && !existing.length) return send(res, 400, { error: "There are no project files to update yet." });
  const system = [
    "You are MARCOS Build Engine, an expert product engineer. Return ONLY valid JSON, no markdown.",
    "Build real, usable, polished web apps. Default to accessible responsive HTML, CSS and vanilla JavaScript.",
    "Output schema: { \"name\": string, \"summary\": string, \"plan\": [string], \"files\": [{\"path\": string, \"content\": string}], \"checks\": [string] }.",
    "Always include index.html and every required CSS/JS asset. Use relative file paths. Keep all source self-contained except optional public CDN imports only when necessary.",
    "Do not use server secrets, fake backend APIs, pretend authentication, or claim external services are connected. Use localStorage for demo persistence when suitable and label demo-only behavior.",
    "Make buttons and forms actually work. Include empty, loading, success and error states where relevant. Use semantic HTML, keyboard access, responsive layout and safe DOM APIs.",
    "For preview, the platform serves static HTML/CSS/JS files in a sandboxed iframe. Do not generate a Node server, build scripts, package installation instructions, or claim arbitrary npm dependencies work.",
    "In edit mode, preserve existing functionality and return only changed or added files. Never delete files by omission. Explain changes in summary and list any limitations honestly.",
    "File limits: at most 24 files, each at most 45,000 characters. Allowed extensions: html, css, js, json, md, svg, txt."
  ].join("\\n");
  let input = "TASK MODE: " + mode.toUpperCase() + "\\nUSER REQUEST:\\n" + prompt;
  if (mode === "edit") input += "\\nEXISTING PROJECT FILES (preserve features; return changed files only):\\n" + JSON.stringify(existing);
  try {
    const raw = await callGemini(system, input);
    const result = parseJson(raw);
    const files = cleanFiles(result.files);
    if (!files.some(f => f.path === "index.html")) {
      if (mode === "create") throw new Error("The generated project is missing index.html. Please retry with a clearer request.");
    }
    if (!files.length) throw new Error("No valid project files were generated. Please retry.");
    return send(res, 200, {
      name: typeof result.name === "string" ? result.name.slice(0, 80) : "Untitled project",
      summary: typeof result.summary === "string" ? result.summary.slice(0, 1200) : "Project updated.",
      plan: Array.isArray(result.plan) ? result.plan.slice(0, 10).map(x => String(x).slice(0, 240)) : [],
      files,
      checks: Array.isArray(result.checks) ? result.checks.slice(0, 10).map(x => String(x).slice(0, 240)) : []
    });
  } catch (error) {
    return send(res, error.status || 502, { error: error.name === "AbortError" ? "The build took too long. Try a smaller first version." : (error.message || "Build failed.") });
  }
};
