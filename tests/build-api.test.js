const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const handler = require("../api/build.js");

async function invoke(body, method = "POST", headers = {}) {
  let status = 200;
  let payload = null;
  const res = {
    status(code) { status = code; return this; },
    setHeader() {},
    end(value) { payload = value ? JSON.parse(value) : null; }
  };
  await handler({ method, headers, body }, res);
  return { status, payload };
}

test("rejects non-POST requests", async () => {
  const result = await invoke({}, "GET");
  assert.equal(result.status, 405);
});

test("validates missing and oversized prompts", async () => {
  assert.equal((await invoke({ prompt: "" })).status, 400);
  assert.equal((await invoke({ prompt: "x".repeat(12001) })).status, 400);
});

test("rejects unsafe project paths before calling the provider", async () => {
  const result = await invoke({
    prompt: "Improve this project",
    mode: "edit",
    files: [{ path: "../secrets.txt", content: "no" }]
  });
  assert.equal(result.status, 400);
  assert.match(result.payload.error, /files/i);
});

test("reports missing server-side provider configuration", async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const result = await invoke({ prompt: "Build a simple todo app" });
    assert.equal(result.status, 503);
    assert.match(result.payload.error, /GEMINI_API_KEY/);
  } finally {
    if (previous !== undefined) process.env.GEMINI_API_KEY = previous;
  }
});

test("returns validated multi-file projects from the Gemini response", async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousFetch = global.fetch;
  process.env.GEMINI_API_KEY = "test-only-key";
  let requestedUrl = "";
  global.fetch = async (url, options) => {
    requestedUrl = String(url);
    assert.equal(options.method, "POST");
    const request = JSON.parse(options.body);
    assert.equal(request.generationConfig.responseMimeType, "application/json");
    return {
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                name: "Test todo",
                summary: "A small test app",
                plan: ["Create the UI", "Add interactions"],
                files: [
                  { path: "index.html", content: "<!doctype html><title>Todo</title>" },
                  { path: "app.js", content: "console.log('ready')" },
                  { path: "../bad.js", content: "ignored" }
                ],
                checks: ["Open the preview"]
              })
            }]
          }
        }]
      })
    };
  };
  try {
    const result = await invoke({ prompt: "Build a small todo app" }, "POST", { "x-forwarded-for": "test-suite" });
    assert.equal(result.status, 200);
    assert.match(requestedUrl, /gemini-3\\.8-flash:generateContent/);
    assert.equal(result.payload.files.length, 2);
    assert.equal(result.payload.files[0].path, "index.html");
  } finally {
    global.fetch = previousFetch;
    if (previousKey !== undefined) process.env.GEMINI_API_KEY = previousKey;
    else delete process.env.GEMINI_API_KEY;
  }
});

test("browser application script parses without syntax errors", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const start = html.indexOf("<script>");
  const end = html.lastIndexOf("</script>");
  assert.ok(start >= 0 && end > start, "expected inline application script");
  assert.doesNotThrow(() => new Function(html.slice(start + 8, end)));
});
