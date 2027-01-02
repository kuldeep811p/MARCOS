# MARCOS AI capabilities and architecture

## What powers MARCOS

MARCOS is an AI application, not a newly trained foundation model. It calls hosted models through private server-side API keys. The browser never receives those keys.

- Gemini is the default provider. The default model ID is `gemini-3.5-flash-lite`, configurable with the server-side `GEMINI_MODEL` environment variable.
- OpenAI is an optional provider. The default model ID is `gpt-6.3-astra`, configurable with the server-side `OPENAI_MODEL` environment variable. OpenAI use requires `OPENAI_API_KEY`.

The model IDs are deployment defaults, not a promise that every account has access to every provider model. Check the provider project’s model availability and quotas.

Training a competitive general-purpose model from scratch would require a large curated dataset, substantial GPU compute, evaluation, safety work, and ongoing infrastructure. This repository does not claim to do that. Fine-tuning or a private knowledge base can be considered later if there is a clear dataset and budget.

## Available capabilities

- General chat, reasoning, writing, learning support, and coding help through the selected hosted model.
- Image and PDF input.
- Optional provider web-search grounding.
- Grounding source links when the provider returns source metadata.
- Browser-based code execution for supported languages and packages, including Python `input()` through a standard-input field (one line per call).
- Local conversation history, search, export, and deletion.

## Public access and cost

The server keeps provider keys out of browser code. Visitors do not need to supply their own key. The project owner remains responsible for provider quotas, usage, and any applicable charges. Public access does not mean unlimited or necessarily free use.

The API validates request structure, supported attachment types, body size, and conversation length; it also applies a short per-IP in-memory rate limit and a provider request timeout. The in-memory limiter is best-effort and per serverless instance. It is not a durable global quota or a spending cap. Before promoting the app widely, configure provider-side budgets/quotas and add a shared persistent rate limiter.

## Current limitations

- MARCOS cannot perform every task that ChatGPT can. It only has the model capabilities and tools implemented in this project.
- Web search covers public web content; it does not grant access to private websites or personal accounts.
- Conversation history is stored locally in the visitor's browser and does not sync between devices.
- Browser code execution is sandboxed and limited to browser-compatible packages; it is not a full desktop or server environment.
- No user accounts, cross-device memory, private document library, email/calendar integrations, voice conversation, or autonomous background agent are currently implemented.
- Provider availability, supported model IDs, quotas, latency, and pricing can change.

## Sensible next development stages

1. Add persistent usage controls and an owner-configurable daily budget before public promotion.
2. Add URL reading and source-aware citations with safe URL validation.
3. Add user-controlled document collections and retrieval-augmented generation (RAG), keeping each user's files private.
4. Add optional accounts and encrypted cross-device conversation storage.
5. Add carefully permissioned integrations (for example, calendar or email) only after authentication and explicit user consent.
6. Add voice input/output and more advanced multimodal tools if hosting and provider support allow them.
7. Evaluate the model on a repeatable test set before considering fine-tuning. Fine-tuning should improve a defined task, not be presented as making the system capable of everything.

## Deployment configuration

Set `GEMINI_API_KEY` in the Vercel project's server-side environment variables and redeploy. Optionally set `OPENAI_API_KEY` to enable OpenAI. Optional model overrides are `GEMINI_MODEL` and `OPENAI_MODEL`. Never put API keys in `index.html`, committed files, or public environment variables.
