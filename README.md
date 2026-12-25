# MARCOS — Multimodal AI Research & Creative OS

**MARCOS** is a browser-based AI workspace powered by Google Gemini. Visitors can use the public deployment without supplying their own API key; the Gemini key stays on the server.

[Launch the live demo](https://marcos-aub9ibee7-kuldeep-parmar-s-projects.vercel.app/)

## Features

- Chat with Gemini 2.5 Flash without entering a personal API key.
- Text prompts and supported image/PDF uploads.
- Local conversation history in the visitor's browser.
- Temperature control and formatted responses with code blocks.
- Server-side API-key handling so the provider key is not exposed to browser JavaScript.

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

The endpoint currently allows up to 8 requests per minute per observed IP in a best-effort in-memory limiter, limits request size, restricts the model to Gemini 2.5 Flash, and caps output length. Serverless in-memory limits are not a durable global quota. Before promoting the app widely, add persistent rate limiting and a hard spend/quota cap through an appropriate service or provider controls.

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
