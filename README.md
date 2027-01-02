# MARCOS — Multimodal AI Research & Creative OS

**MARCOS** is a browser-based AI workspace powered by hosted AI models. Visitors can use the public deployment without supplying their own API key; provider keys stay on the server.

[Launch the live demo](https://marcos-mocha.vercel.app/)

## Features

- Chat with Gemini 3.5 Flash-Lite by default, without entering a personal API key.
- Optional OpenAI provider when the owner configures an OpenAI API key.
- Optional web-search grounding for current information, with source links when available.
- Text prompts and supported image/PDF uploads.
- Local conversation history with search, export, and per-chat deletion.
- Formatted responses, editable code blocks, and browser-based code execution with Python standard input (`input()`).
- Server-side API-key handling so provider keys are not exposed to browser JavaScript.

## Important usage notes

- Web search is optional. Visitors turn it on with the **Web search** switch; it is off by default.
- The project owner supplies provider API keys and is responsible for usage, quotas, and any applicable charges. Public access does not mean unlimited or necessarily free use.
- MARCOS uses hosted AI models; it is not a foundation model trained from scratch by this repository.
- Conversations are stored in each visitor's browser, not in a shared account or cloud memory.

## Deployment

This project uses Vercel's built-in Node.js Functions. The `api/chat.js` function proxies requests to the selected provider.

1. Import or connect this repository to Vercel.
2. In **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` — required for the default Gemini provider.
   - `OPENAI_API_KEY` — optional; enables the OpenAI provider.
   - `GEMINI_MODEL` — optional model override (default: `gemini-3.5-flash-lite`).
   - `OPENAI_MODEL` — optional model override (default: `gpt-6.3-astra`).
3. Apply variables to the environments you intend to use and redeploy.

API keys must never be added to `index.html`, committed to Git, or exposed as public environment variables. Visitors do not need to create or enter their own key.

## Usage limits and cost

The endpoint validates request structure, supported attachment types, request size, and conversation length. It applies a short per-IP in-memory rate limit and a provider request timeout. The in-memory limiter is best-effort per serverless instance, not a durable global quota or spending cap. Before promoting the app widely, configure provider-side budgets/quotas and add a shared persistent rate limiter.

The owner remains responsible for provider usage and any hosting charges. Availability and free usage depend on provider account eligibility, quotas, and current policies; this project cannot promise unlimited free requests.

## Run locally

Because the AI endpoint is a Vercel Function, use the Vercel CLI rather than opening `index.html` directly:

```bash
npm install --global vercel
vercel dev
```

Set API keys in a local `.env` file (do not commit it) or through the Vercel CLI's environment-variable workflow.

## Tech stack

- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Vercel Node.js Function
- AI: Google Gemini API and optional OpenAI Responses API
