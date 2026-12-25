// Public MARCOS chat endpoint. The Gemini key stays on the server.
const MODEL = "gemini-3.5-flash-lite";
const WINDOW_MS = 60_000;
const MAX_PER_IP_PER_WINDOW = 8;
const MAX_TOTAL_PER_WINDOW = 120;
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const rateBuckets = new Map();
let globalWindowStart = Date.now();
let globalCount = 0;

function send(res, status, payload) {
  res.status(status).json(payload);
}

function consumeRateLimit(ip) {
  const now = Date.now();
  if (now - globalWindowStart >= WINDOW_MS) {
    globalWindowStart = now;
    globalCount = 0;
    rateBuckets.clear();
  }
  globalCount += 1;
  if (globalCount > MAX_TOTAL_PER_WINDOW) return false;
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start >= WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= MAX_PER_IP_PER_WINDOW;
}

function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-24).map((message) => {
    if (!message || !["user", "model"].includes(message.role) || !Array.isArray(message.parts)) {
      throw new Error("Invalid conversation history.");
    }
    const text = message.parts
      .filter((part) => part && typeof part.text === "string")
      .map((part) => part.text)
      .join("\n")
      .slice(0, 12_000);
    if (!text) throw new Error("Conversation history contains an empty message.");
    return { role: message.role, parts: [{ text }] };
  });
}

function cleanParts(parts) {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 3) {
    throw new Error("Please send a prompt or one supported file.");
  }
  let totalText = 0;
  let fileCount = 0;
  return parts.map((part) => {
    if (part && typeof part.text === "string") {
      totalText += part.text.length;
      if (part.text.length > 30_000) throw new Error("Your prompt is too long.");
      return { text: part.text };
    }
    const inline = part && part.inlineData;
    if (inline && typeof inline.data === "string" && typeof inline.mimeType === "string") {
      fileCount += 1;
      if (fileCount > 1) throw new Error("Only one file can be uploaded per request.");
      const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
      if (!allowed.includes(inline.mimeType)) throw new Error("Unsupported file type.");
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(inline.data)) throw new Error("Invalid file data.");
      const estimatedBytes = Math.floor(inline.data.length * 3 / 4);
      if (estimatedBytes > MAX_FILE_BYTES) throw new Error("Files must be smaller than 3 MB.");
      return { inlineData: { mimeType: inline.mimeType, data: inline.data } };
    }
    throw new Error("Invalid prompt content.");
  });
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return send(res, 503, { error: "MARCOS is not configured yet. The site owner needs to add the Gemini key to the server environment." });
  }

  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > 4_200_000) {
    return send(res, 413, { error: "Request too large. Please use a file smaller than 3 MB." });
  }

  const forwardedFor = req.headers["x-forwarded-for"];
  const ip = (typeof forwardedFor === "string" ? forwardedFor.split(",")[0].trim() : "") || "unknown";
  if (!consumeRateLimit(ip)) {
    return send(res, 429, { error: "MARCOS is busy. Please wait a minute before trying again." });
  }

  try {
    const body = req.body || {};
    const parts = cleanParts(body.parts);
    const history = cleanHistory(body.history);
    const temperature = Number(body.temperature);
    const safeTemperature = Number.isFinite(temperature) ? Math.min(2, Math.max(0, temperature)) : 1;

    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [...history, { role: "user", parts }],
          generationConfig: {
            temperature: safeTemperature,
            maxOutputTokens: 1024
          }
        }),
        signal: AbortSignal.timeout(45_000)
      }
    );

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      if (upstream.status === 429) {
        return send(res, 429, { error: "Free AI usage is temporarily at its limit. Please try again later." });
      }
      if (upstream.status === 403) {
        return send(res, 503, { error: "The Gemini project does not currently have free-tier API access. The site owner must check Google AI Studio eligibility." });
      }
      console.error("Gemini request failed:", upstream.status, result?.error?.status || "unknown");
      return send(res, 502, { error: "The AI service could not complete this request. Please try again later." });
    }

    const text = result.candidates?.[0]?.content?.parts
      ?.map((part) => typeof part.text === "string" ? part.text : "")
      .join("") || "";
    if (!text) return send(res, 502, { error: "The AI service returned an empty response. Please try again." });
    return send(res, 200, { text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request.";
    if (message.includes("timed out") || message.includes("Timeout")) {
      return send(res, 504, { error: "The AI service took too long to respond. Please try again." });
    }
    return send(res, 400, { error: message });
  }
};
