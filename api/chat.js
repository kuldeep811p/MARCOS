const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 8;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_TURNS = 40;
const MAX_PARTS_PER_TURN = 5;
const MAX_TEXT_CHARS = 200000;
const MAX_INLINE_DATA_CHARS = 3_500_000;
const MAX_OUTPUT_TOKENS = 8192;
const PROVIDER_TIMEOUT_MS = 18_000;

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-6.3-astra";

// This in-memory limiter is intentionally only a best-effort per-instance guard.
// Use a shared store (for example, Redis/Upstash) and provider spend limits for production.
const requestsByIp = new Map();

function send(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.end(JSON.stringify(payload));
}

function isValidBase64(value) {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_INLINE_DATA_CHARS &&
    value.length % 4 === 0 &&
    /^[A-Za-z0-9+/]*={0,2}$/.test(value);
}

function isValidPart(part) {
  if (!part || typeof part !== "object" || Array.isArray(part)) return false;

  if (Object.prototype.hasOwnProperty.call(part, "text")) {
    return typeof part.text === "string" && part.text.length <= MAX_TEXT_CHARS;
  }

  const data = part.inlineData;
  return Boolean(
    data &&
    typeof data === "object" &&
    isValidBase64(data.data) &&
    typeof data.mimeType === "string" &&
    /^(image\/(png|jpeg|webp|gif)|application\/pdf)$/.test(data.mimeType)
  );
}

function getClientKey(req) {
  // Vercel supplies these forwarding headers. They are a coarse abuse-control key,
  // not an authentication identity and not a substitute for a shared rate limiter.
  const forwarded = req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"];
  if (typeof forwarded !== "string") return "unknown";
  return forwarded.split(",")[0].trim().slice(0, 100) || "unknown";
}

function isRateLimited(key, now) {
  const recent = (requestsByIp.get(key) || []).filter(time => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requestsByIp.set(key, recent);
    return true;
  }
  recent.push(now);
  requestsByIp.set(key, recent);

  if (requestsByIp.size > 2000) {
    for (const [storedKey, times] of requestsByIp) {
      if (!times.length || now - times[times.length - 1] >= RATE_WINDOW_MS) {
        requestsByIp.delete(storedKey);
      }
    }
  }
  return false;
}

function getDateTime(timeZoneValue) {
  const requested = typeof timeZoneValue === "string" && timeZoneValue.length <= 80
    ? timeZoneValue
    : "UTC";
  let timeZone = "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: requested }).format(new Date());
    timeZone = requested;
  } catch (_) {}
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeStyle: "long",
    timeZone
  }).format(new Date());
}

function validateContents(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) return null;
  const contents = value.slice(-MAX_TURNS);
  const valid = contents.every(item =>
    item &&
    typeof item === "object" &&
    (item.role === "user" || item.role === "model") &&
    Array.isArray(item.parts) &&
    item.parts.length > 0 &&
    item.parts.length <= MAX_PARTS_PER_TURN &&
    item.parts.every(isValidPart)
  );
  if (!valid || contents[contents.length - 1].role !== "user") return null;
  return contents;
}

function toOpenAIInput(contents) {
  return contents.map(item => ({
    role: item.role === "model" ? "assistant" : "user",
    content: item.parts.map(part => {
      if (typeof part.text === "string") {
        return { type: "input_text", text: part.text };
      }
      const dataUrl = "data:" + part.inlineData.mimeType + ";base64," + part.inlineData.data;
      if (part.inlineData.mimeType === "application/pdf") {
        return { type: "input_file", filename: "attachment.pdf", file_data: dataUrl };
      }
      return { type: "input_image", image_url: dataUrl, detail: "auto" };
    })
  }));
}

function extractOpenAIText(result) {
  if (typeof result.output_text === "string" && result.output_text.trim()) {
    return result.output_text.trim();
  }
  if (!Array.isArray(result.output)) return "";
  return result.output
    .flatMap(item => Array.isArray(item.content) ? item.content : [])
    .filter(part => part.type === "output_text" && typeof part.text === "string")
    .map(part => part.text)
    .join("\n")
    .trim();
}

function extractGeminiText(result) {
  const candidate = result.candidates && result.candidates[0];
  if (!candidate || !candidate.content || !Array.isArray(candidate.content.parts)) return "";
  return candidate.content.parts
    .map(part => typeof part.text === "string" ? part.text : "")
    .join("")
    .trim();
}

function safeGrounding(candidate) {
  const raw = candidate && candidate.groundingMetadata;
  if (!raw) return null;
  const chunks = Array.isArray(raw.groundingChunks) ? raw.groundingChunks : [];
  return {
    searchEntryPoint: typeof raw.searchEntryPoint?.renderedContent === "string"
      ? raw.searchEntryPoint.renderedContent.slice(0, 50000)
      : null,
    groundingChunks: chunks
      .filter(chunk => chunk?.web && typeof chunk.web.uri === "string" && /^https:\/\//i.test(chunk.web.uri))
      .slice(0, 12)
      .map(chunk => ({
        title: typeof chunk.web.title === "string" ? chunk.web.title.slice(0, 180) : "Web source",
        uri: chunk.web.uri.slice(0, 2000)
      }))
  };
}

async function fetchWithTimeout(url, options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function readJson(response) {
  return response.json().catch(() => ({}));
}

function providerError(response, result, provider) {
  if (response.status === 429) {
    return sendError(429, "The AI service is busy right now. Please wait a moment and try again.");
  }
  // Do not expose raw upstream errors, request details, or provider metadata to visitors.
  return sendError(502, provider + " could not complete this request. Please try again shortly.");
}

function sendError(status, message) {
  return { status, payload: { error: message } };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? req.body
    : {};
  let bodySize = 0;
  try {
    bodySize = Buffer.byteLength(JSON.stringify(body));
  } catch (_) {
    return send(res, 400, { error: "Invalid request body." });
  }
  if (bodySize > MAX_BODY_BYTES) {
    return send(res, 413, { error: "Request is too large. Please use a smaller file (maximum request size is 4 MB)." });
  }

  const contents = validateContents(body.contents);
  if (!contents) {
    return send(res, 400, { error: "Please provide a valid prompt or supported attachment." });
  }
  if (body.webSearch !== undefined && typeof body.webSearch !== "boolean") {
    return send(res, 400, { error: "Invalid web search setting." });
  }

  const selectedModel = body.model === "openai" ? "openai" : "gemini";
  const apiKey = selectedModel === "openai"
    ? process.env.OPENAI_API_KEY
    : process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return send(res, 503, {
      error: selectedModel === "openai"
        ? "OpenAI is not enabled. The MARCOS owner must configure OPENAI_API_KEY in Vercel. Visitors do not need their own key."
        : "MARCOS AI is not configured yet. The owner must add GEMINI_API_KEY in Vercel."
    });
  }

  const now = Date.now();
  if (isRateLimited(getClientKey(req), now)) {
    return send(res, 429, { error: "You've reached the short-term usage limit. Please wait a minute and try again." });
  }

  const currentDateTime = getDateTime(body.timeZone);
  const systemPrompt =
    "Current date and time for this visitor: " + currentDateTime + ". " +
    "You are MARCOS, a capable, friendly, precise multimodal AI assistant. " +
    "Help with reasoning, writing, learning, research, planning, and software development. " +
    "Be direct and structured; adapt detail to the user's request. " +
    "For coding tasks, provide complete runnable solutions, secure defaults, and setup instructions. " +
    "For Python in MARCOS's browser runner, use Pyodide-compatible packages and matplotlib Agg. " +
    "Be honest about limitations and never claim to have executed code or accessed a source unless a tool result confirms it. " +
    "For uploaded images and PDFs, base the answer on the supplied content.";

  try {
    let text = "";
    let grounding = null;

    if (selectedModel === "openai") {
      const response = await fetchWithTimeout("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + apiKey
        },
        body: JSON.stringify({
          model: OPENAI_MODEL,
          instructions: systemPrompt,
          input: toOpenAIInput(contents),
          ...(body.webSearch === true ? { tools: [{ type: "web_search" }] } : {}),
          max_output_tokens: MAX_OUTPUT_TOKENS,
          store: false
        })
      });
      const result = await readJson(response);
      if (!response.ok) {
        const error = providerError(response, result, "OpenAI");
        return send(res, error.status, error.payload);
      }
      text = extractOpenAIText(result);
    } else {
      let response;
      let result = {};
      for (let attempt = 0; attempt < 3; attempt += 1) {
        response = await fetchWithTimeout(
          "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(GEMINI_MODEL) + ":generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              ...(body.webSearch === true ? { tools: [{ google_search: {} }] } : {}),
              generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: 0.7 }
            })
          }
        );
        result = await readJson(response);
        const retryable = [500, 502, 503, 504].includes(response.status);
        if (response.ok || !retryable || attempt === 2) break;
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
      }
      if (!response.ok) {
        const error = providerError(response, result, "Gemini");
        return send(res, error.status, error.payload);
      }
      text = extractGeminiText(result);
      grounding = safeGrounding(result.candidates && result.candidates[0]);
    }

    if (!text) {
      return send(res, 502, { error: "The AI provider returned an empty response. Please try again." });
    }
    return send(res, 200, { text: text.slice(0, 100000), grounding });
  } catch (error) {
    const timedOut = error && error.name === "AbortError";
    return send(res, timedOut ? 504 : 502, {
      error: timedOut
        ? "The AI request took too long. Please try again with a shorter prompt or file."
        : "MARCOS could not reach the AI service. Please try again shortly."
    });
  }
};

module.exports.config = { maxDuration: 60 };
