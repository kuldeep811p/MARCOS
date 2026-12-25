# MARCOS — Multimodal AI Research & Creative OS

**MARCOS** is a browser-based AI workspace powered by Google Gemini. Visitors can chat, continue conversations saved in their own browser, and upload supported images, PDFs, and text files without entering an API key.

[Launch the live demo](https://marcos-aub9ibee7-kuldeep-parmar-s-projects.vercel.app/)

## Features

- Public chat experience: visitors do not need their own Gemini API key.
- Gemini 3.5 Flash-Lite responses through a server-side Vercel Function.
- Text prompts and supported image, PDF, and text-file inputs.
- Conversation history stored locally in each visitor's browser.
- Temperature control and formatted responses with code-block tools.
- API credentials stay in the server environment and are never sent to the browser.

## How the public AI connection works

The browser sends prompts to `/api/chat`. The Vercel Function reads `GEMINI_API_KEY` from the server environment and calls Gemini. The secret is not embedded in `index.html` or returned to visitors.

The public endpoint includes basic in-memory fair-use throttling, request validation, a 3 MB file limit, and a capped response length. The in-memory throttle is best-effort only: serverless instances can restart or scale independently, so it is not a durable global quota system.

## Deployment setup

1. Create or use a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. In the Vercel project, open **Settings → Environment Variables**.
3. Add `GEMINI_API_KEY` with the key as a **Secret** for the Production environment (and Preview if needed).
4. Redeploy the project so the Function receives the new environment variable.
5. Open the public site and test a prompt.

Do not paste the key into GitHub, `index.html`, or a public chat. If the key is missing, the site displays a configuration message rather than asking visitors for their own key.

## Cost and availability

MARCOS is designed to use Gemini's eligible no-cost API tier and Vercel Hobby's included limits. This does **not** guarantee unlimited free use:
- Gemini free-tier access and quotas depend on Google's current model, project, and account eligibility.
- Google may return rate-limit or access errors when quotas are exhausted or free-tier access is unavailable.
- Vercel Hobby includes usage allowances and can pause service when limits are reached.
- The current in-memory request throttle is only a basic abuse deterrent, not a production-grade global quota. For a larger public launch, add a persistent rate-limit store and stronger abuse protection.

No paid billing should be enabled unless the project owner deliberately chooses it.

## Run locally

1. Clone the repository:
   ```bash
   git clone https://github.com/kuldeep811p/MARCOS.git
   cd MARCOS
   ```
2. Add your own key to a local `.env` file as `GEMINI_API_KEY=your_key_here` (never commit it).
3. Run the project with the Vercel CLI so the `/api/chat` Function is available:
   ```bash
   vercel dev
   ```

Opening `index.html` directly will display the interface, but AI requests require the server endpoint.
