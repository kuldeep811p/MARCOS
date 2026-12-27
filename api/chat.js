const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 8;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_TURNS = 40;
const MAX_OUTPUT_TOKENS = 8192;
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const OPENAI_MODEL = "gpt-6.3-astra";
const requestsByIp = new Map();

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(payload));
}

function isValidPart(part) {
  if (!part || typeof part !== "object") return false;
  if (typeof part.text === "string") return part.text.length <= 20000;
  const data = part.inlineData;
  return Boolean(
    data &&
    typeof data.data === "string" &&
    data.data.length <= 3_500_000 &&
    typeof data.mimeType === "string" &&
    /^(image\/(png|jpeg|webp|gif)|application\/pdf)$/.test(data.mimeType)
  );
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const selectedModel = body.model === "openai" ? "openai" : "gemini";
  const apiKey = selectedModel === "openai" ? process.env.OPENAI_API_KEY : process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return send(res, 503, {
      error: selectedModel === "openai"
        ? "OpenAI is not enabled yet. The MARCOS owner must add OPENAI_API_KEY in Vercel. Visitors do not need their own key."
        : "MARCOS AI is not configured yet. The owner must add GEMINI_API_KEY in Vercel."
    });
  }
  let bodySize = 0;
  try { bodySize = Buffer.byteLength(JSON.stringify(body)); } catch (_) {}
  if (bodySize > MAX_BODY_BYTES) {
    return send(res, 413, { error: "Request is too large. Please use a file smaller than 3 MB." });
  }

  const forwarded = req.headers["x-forwarded-for"];
  const ip = (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "") || "unknown";
  const now = Date.now();
  const recent = (requestsByIp.get(ip) || []).filter(time => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    return send(res, 429, { error: "You've reached the short-term usage limit. Please wait a minute and try again." });
  }
  recent.push(now);
  requestsByIp.set(ip, recent);
  if (requestsByIp.size > 2000) {
    for (const [key, times] of requestsByIp) {
      if (!times.length || now - times[times.length - 1] >= RATE_WINDOW_MS) requestsByIp.delete(key);
    }
  }

  const requestedTimeZone = typeof body.timeZone === "string" && body.timeZone.length <= 80 ? body.timeZone : "UTC";
  let timeZone = "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: requestedTimeZone }).format(new Date());
    timeZone = requestedTimeZone;
  } catch (_) {}
  const currentDateTime = new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeStyle: "long",
    timeZone
  }).format(new Date());

  const contents = Array.isArray(body.contents) ? body.contents.slice(-MAX_TURNS) : [];
  const validContents = contents.length > 0 && contents.every(item =>
    item &&
    (item.role === "user" || item.role === "model") &&
    Array.isArray(item.parts) &&
    item.parts.length > 0 &&
    item.parts.length <= 5 &&
    item.parts.every(isValidPart)
  );
  if (!validContents) {
    return send(res, 400, { error: "Please provide a valid prompt or supported attachment." });
  }

  try {
    const systemPrompt = "Current date and time for this visitor: " + currentDateTime + ". You are MARCOS, a capable, friendly, precise multimodal AI assistant. Help with reasoning, writing, learning, research, planning, and software development. Be direct and structured; adapt detail to the user's request. For coding tasks, provide complete runnable solutions, secure defaults, and setup instructions. For Python in MARCOS's browser runner, use Pyodide-compatible packages and matplotlib Agg. Be honest about limitations. For uploaded images and PDFs, base the answer on supplied content.";
    let upstream, result = {}, text = "", grounding = null;
    if (selectedModel === "openai") {
      const input = contents.map(item => ({
        role: item.role === "model" ? "assistant" : "user",
        content: item.parts.map(part => {
          if (typeof part.text === "string") return { type: "input_text", text: part.text };
          const dataUrl = "data:" + part.inlineData.mimeType + ";base64," + part.inlineData.data;
          if (part.inlineData.mimeType === "application/pdf") return { type: "input_file", filename: "attachment.pdf", file_data: dataUrl };
          return { type: "input_image", image_url: dataUrl, detail: "auto" };
        })
      }));
      upstream = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
        body: JSON.stringify({
          model: OPENAI_MODEL, instructions: systemPrompt, input,
          ...(body.webSearch === true ? { tools: [{ type: "web_search" }] } : {}),
          max_output_tokens: MAX_OUTPUT_TOKENS, store: false
        })
      });
      result = await upstream.json().catch(() => ({}));
      if (!upstream.ok) return send(res, upstream.status === 429 ? 429 : 502, { error: result?.error?.message || "OpenAI could not complete this request." });
      text = typeof result.output_text === "string" ? result.output_text : "";
      if (!text && Array.isArray(result.output)) {
        text = result.output.flatMap(item => item.content || []).filter(part => part.type === "output_text").map(part => part.text || "").join("");
      }
    } else {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] }, contents,
            ...(body.webSearch === true ? { tools: [{ google_search: {} }] } : {}),
            generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: 0.7 }
          })
        });
        result = await upstream.json().catch(() => ({}));
        const transient = [500, 502, 503, 504].includes(upstream.status);
        if (upstream.ok || !transient || attempt === 2) break;
        await wait(700 * (attempt + 1));
      }
      if (!upstream.ok) return send(res, upstream.status === 429 ? 429 : 502, { error: result?.error?.message || "Gemini could not complete this request." });
      const candidate = result.candidates?.[0] || {};
      text = candidate.content?.parts?.map(part => part.text || "").join("") || "";
      const rawGrounding = candidate.groundingMetadata;
      grounding = rawGrounding ? {
        searchEntryPoint: typeof rawGrounding.searchEntryPoint?.renderedContent === "string" ? rawGrounding.searchEntryPoint.renderedContent.slice(0, 50000) : null,
        groundingChunks: Array.isArray(rawGrounding.groundingChunks)
          ? rawGrounding.groundingChunks.filter(chunk => chunk?.web && typeof chunk.web.uri === "string" && /^https:\/\//i.test(chunk.web.uri)).slice(0, 12)
              .map(chunk => ({ title: typeof chunk.web.title === "string" ? chunk.web.title.slice(0, 180) : "Web source", uri: chunk.web.uri.slice(0, 2000) }))
          : []
      } : null;
    }
    if (!text) return send(res, 502, { error: "The AI provider returned an empty response. Please try again." });
    return send(res, 200, { text, grounding });
  } catch (_) {
    return send(res, 502, { error: "MARCOS could not reach the AI service. Please try again shortly." });
  }
};
