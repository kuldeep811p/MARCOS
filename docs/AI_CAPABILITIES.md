# MARCOS AI capabilities and architecture

## What powers MARCOS

MARCOS is an AI application, not a newly trained foundation model. It sends requests to the hosted Gemini 3.5 Flash-Lite model through the private server-side `GEMINI_API_KEY` environment variable. Visitors do not need to create or enter their own key.

Training a competitive general-purpose model from scratch would require a large curated dataset, substantial GPU compute, evaluation, safety work, and ongoing infrastructure. This repository does not claim to do that. Fine-tuning or a private knowledge base can be considered later if there is a clear dataset and budget.

## Available capabilities

- General chat, reasoning, writing, learning support, and coding help through Gemini.
- Image and PDF input.
- Optional Google Search grounding for questions that need current public information.
- Source links and Google's required Search Suggestions display when grounding metadata is returned.
- Browser-based code execution for supported languages and packages, including Python `input()` through a standard-input field (one line per call).
- Local conversation history, search, export, and deletion.

## Public access and cost

The server keeps the Gemini key out of browser code. Anyone who can reach the deployed app can use the configured service without supplying a personal key. The owner remains responsible for provider quotas, usage, and any applicable charges. Rate limits are best-effort safeguards, not a guarantee of unlimited use or a hard spending cap. Search grounding may have separate quota or billing treatment; check the active Google AI account's current terms before promoting the app widely.

## Current limitations

- MARCOS cannot perform every task that ChatGPT can. It only has the model capabilities and tools implemented in this project.
- Search covers publicly available web content; it does not grant access to private websites or personal accounts.
- Conversation history is stored locally in the visitor's browser and does not sync between devices.
- Browser code execution is sandboxed and limited to browser-compatible packages; it is not a full desktop or server environment.
- No user accounts, cross-device memory, private document library, email/calendar integrations, voice conversation, or autonomous background agent are currently implemented.

## Sensible next development stages

1. Add persistent usage controls and an owner-configurable daily budget before public promotion.
2. Add URL reading and source-aware citations with safe URL validation.
3. Add user-controlled document collections and retrieval-augmented generation (RAG), keeping each user's files private.
4. Add optional accounts and encrypted cross-device conversation storage.
5. Add carefully permissioned integrations (for example, calendar or email) only after authentication and explicit user consent.
6. Add voice input/output and more advanced multimodal tools if hosting and provider support allow them.
7. Evaluate the model on a repeatable test set before considering fine-tuning. Fine-tuning should improve a defined task, not be presented as making the system capable of everything.

## Deployment configuration

Set `GEMINI_API_KEY` in the Vercel project's server-side environment variables and redeploy. Never put the key in `index.html`, a public environment variable, or a committed file.
