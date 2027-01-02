# MARCOS — AI App Builder

**MARCOS** turns a plain-language product idea into a real, multi-file web project. Describe what you want, review the build plan, generate the source, inspect and edit files, run a sandboxed preview, check JavaScript syntax, and export your project.

MARCOS is inspired by modern AI app-builder workflows. It uses its own interface and implementation; it does not copy another product's branding or source code.

[Launch the live demo](https://marcos-mocha.vercel.app/)

## What works in this version

- **Describe and plan:** give MARCOS a product brief and receive a build summary and feature plan.
- **Generate a project:** create a set of HTML, CSS, JavaScript and supporting text/config files, not just a single chat response.
- **Improve an existing project:** send a follow-up request in Improve app mode. MARCOS receives the current source and returns changed/added files.
- **Code workspace:** browse files, inspect source and make direct edits.
- **Live preview:** run generated static HTML/CSS/JavaScript in a sandboxed iframe.
- **Build checks:** validate the project entry file and parse JavaScript syntax before testing the preview.
- **Export:** download a standard ZIP archive containing the project files.
- **Local projects:** project history is saved in the current browser's local storage.

## Supported project runtime

This release is a static web-app builder. The preview supports HTML, CSS and browser JavaScript. It does **not** run arbitrary Node.js servers, install npm packages, provide a database, or deploy projects automatically. Apps that require server APIs, payments, real authentication, private data, or third-party integrations need a separately built and secured backend. MARCOS should not claim demo/local-storage functionality is production infrastructure.

## AI and public access

MARCOS runs its default coding model locally in the visitor's browser using WebLLM. No Gemini/OpenAI API key or paid inference account is required. The first build downloads the model (roughly gigabyte-scale; exact size depends on the model build) and requires a recent Chrome/Edge browser with WebGPU and sufficient device memory (about 1.0 GB VRAM for the default 0.5B model or 1.8 GB for the larger fallback, according to the model configurations). Inference runs on the visitor's device. Performance and compatibility vary by hardware. The app does not send prompts to a hosted AI provider in local mode.

The builder endpoint is `api/build.js`; the general assistant endpoint is `api/chat.js`. The browser never receives provider API keys.

## Development and tests

Run the automated API and frontend syntax tests with `npm test` (Node.js 20 or newer).

## Deployment

This repository uses Vercel's built-in Node.js Functions. `vercel.json` gives the AI endpoints up to 60 seconds per request.

1. Import/connect this repository to Vercel.
2. Add `GEMINI_API_KEY` in **Project Settings → Environment Variables**.
3. Optionally set `GEMINI_MODEL` to a model enabled for your Google AI Studio project. The current default is `gemini-3.8-flash`.
4. Redeploy after changing environment variables.

Optional chat provider:
- `OPENAI_API_KEY` enables the OpenAI provider for the assistant endpoint.
- `OPENAI_MODEL` overrides its model (default: `gpt-6.3-astra`).

Never put provider keys in browser code or commit them to Git.

## Security and limits

The build endpoint validates prompt length, project payload size, allowed file extensions, file paths, file count, and per-file size. It uses a provider timeout and returns sanitized provider errors. The chat endpoint also validates request structure and applies a best-effort per-instance in-memory rate limit. That limiter is not a global quota or a spend cap. Configure provider-side budgets/quotas and add a shared persistent limiter before broad public promotion.

## Known limitations

- Projects are stored in the visitor's browser and do not sync between devices.
- The local model is smaller than hosted frontier models; complex prompts may need retries or a more capable device.\n- The preview supports static browser apps; it does not provide a server runtime or one-click deployment.
- The preview sandbox is intended for static client-side projects. External integrations and backend features need separate configuration and security review.
- Generated source must be reviewed and tested before production use.
