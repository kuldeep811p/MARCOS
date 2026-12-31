# MARCOS — Multimodal AI Research & Creative OS

**MARCOS** is a browser-based AI workspace powered by Google Gemini. Visitors can use the public deployment without supplying their own API key; the Gemini key stays on the server.

[Launch the live demo](https://marcos-mocha.vercel.app/)

## Features

- Chat with Gemini 3.5 Flash-Lite without entering a personal API key.
- Optional Google Search grounding for current information, with Google-provided search suggestions and source links.
- Text prompts and supported image/PDF uploads.
- Local conversation history with search, export, and per-chat deletion.
- Formatted responses, editable code blocks, and browser-based code execution with Python standard input (`input()`).
- Server-side API-key handling so the provider key is not exposed to browser JavaScript.

## Important usage notes

- Web search is optional. Visitors turn it on with the **Web search** switch; it is off by default.
- The project owner supplies the Gemini API key and is responsible for provider usage, quotas, and any applicable charges. Public access does not mean unlimited free usage.
- MARCOS uses a hosted Gemini model; it is not a foundation model trained from scratch by this repository. Model quality and capabilities depend on the configured provider model and its available tools.
- Conversations are stored in each visitor's browser, not in a shared account or cloud memory.

## Deployment

This project uses Vercel's built-in Node.js Functions. The `api/chat.js` function proxies requests to Gemini.

1. Import or connect this repository to Vercel.
2. In **Project Settings → Environment Variables**, add:
   - Name: `GEMINI_API_KEY`
   - Value: your Google AI Studio Gemini API key
   - Apply it to the Production and Preview environments you intend to use.
3. Redeploy the project after adding the variable.

The API key must never be added to `index.html`, committed to Git, or exposed as a `NEXT_PUBLIC_*` variable. Visitors do not need to create or enter their own key.

## Free-tier and abuse limits

MARCOS is designed so visitors do not pay or provide an API key. The project owner remains responsible for Gemini usage and any hosting charges. Availability and free usage depend on Google's current API free-tier eligibility, quotas, and policies; this project cannot promise unlimited free requests.

The endpoint currently allows up to 8 requests per minute per observed IP in a best-effort in-memory limiter, limits request size, restricts the model to Gemini 3.5 Flash-Lite, and caps output length. Serverless in-memory limits are not a durable global quota. Before promoting the app widely, add persistent rate limiting and a hard spend/quota cap through an appropriate service or provider controls.

## Run locally

Because the AI endpoint is a Vercel Function, use the Vercel CLI rather than opening `index.html` directly:

```bash
npm install --global vercel
vercel dev
```

Set `GEMINI_API_KEY` in a local `.env` file (do not commit it) or through the Vercel CLI's environment-variable workflow.

## Tech stack

- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Vercel Node.js Function
- AI: Google Gemini API
