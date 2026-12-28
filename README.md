# MARCOS — Multimodal AI Research & Creative OS

MARCOS is a browser-based AI assistant that connects to hosted AI providers through a server-side API. It offers a chat workspace, optional web search, supported file uploads, local conversation history, and a browser-based code workspace.

**Live demo:** https://marcos-mocha.vercel.app/

> **Project status:** This is an actively developed project. Provider availability, model access, and individual features depend on the server configuration and the services available to the project owner.

## Features

- **Provider selection:** The interface offers Gemini and OpenAI options. The server routes each request to the selected provider.
- **No visitor API key field:** visitors do not need to paste their own provider key. The project owner must configure the relevant server-side environment variable.
- **Optional web search:** a web-search toggle can request provider-supported search grounding. Returned source links or grounding information are displayed when available.
- **Multimodal input:** prompts can include supported image and PDF attachments. Text files and other readable text uploads are passed as text.
- **Conversation workspace:** local chat history supports searching, reopening, exporting, and deleting conversations.
- **Code workspace:** the browser interface includes editable code and an execution area for supported browser-compatible runtimes.
- **Responsive interface:** the workspace is designed to adapt to desktop and smaller screens.

## How the architecture works

```text
Browser UI (index.html)
       |
       | POST /api/chat
       v
Vercel serverless function (api/chat.js)
       |
       +---- Gemini API   (GEMINI_API_KEY)
       |
       +---- OpenAI API   (OPENAI_API_KEY)
```

The browser sends the selected provider and conversation content to `/api/chat`. The server reads the corresponding secret from its environment and calls the provider. API keys should never be placed in browser code or committed to this repository.

The configured provider model identifiers live in `api/chat.js`. A model being listed in the interface does not guarantee that a provider account has access to it; the configured model ID and account permissions must be valid.

## Try the live app

Open the [MARCOS live demo](https://marcos-mocha.vercel.app/), choose an available provider, and send a prompt. You can optionally enable web search or attach a supported file.

The public demo depends on the project owner's deployment and provider configuration. If a provider is not configured or is unavailable, the app may return an error.

## Deploy your own instance

MARCOS uses a Vercel serverless function for its AI endpoint.

1. Fork or clone this repository and import it into Vercel.
2. Add the provider keys you intend to use under **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY` for Gemini.
   - `OPENAI_API_KEY` for OpenAI.
3. Confirm that the model identifiers configured in `api/chat.js` are supported by your provider account.
4. Deploy or redeploy the Vercel project.

You only need to configure the provider(s) you want to enable. If a key is missing, that provider returns a configuration error. Keep keys server-side: never add them to `index.html`, commit them, or expose them through public client-side environment variables.

### Run locally

The API route uses Vercel's serverless-function environment. Install the Vercel CLI and run the project with:

```bash
npm install --global vercel
vercel dev
```

Add the relevant environment variables through a local `.env` file or Vercel's environment workflow. Do not commit secrets or a populated `.env` file.

## Usage, privacy, and security notes

- **Provider and hosting costs:** visitors do not enter their own API key, but this does not make usage cost-free. The instance owner is responsible for provider usage, quotas, and hosting charges. Check the current terms and pricing of each provider before making an instance public.
- **Rate limiting:** the API currently has a best-effort in-memory limit of 8 requests per observed IP per minute, plus request-size and conversation limits. Serverless in-memory state is not a durable global quota and is not a hard spending cap.
- **Conversation storage:** chat history is stored in the visitor's browser. It is not a cloud account, shared database, or cross-device sync feature.
- **Uploaded content:** prompts and supported attachments are sent to the selected AI provider to generate a response. Do not upload sensitive information unless you understand the provider's data handling terms.
- **Search:** web search is optional and depends on the selected provider's supported search tool and account access.
- **Code execution:** the code workspace runs in the browser and is limited by its runtime and supported packages. It is not a full desktop or server environment.

Before inviting a large public audience, consider adding durable rate limiting, abuse monitoring, a hard usage budget, and tests for provider errors and upload handling.

## Tech stack

- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Node.js serverless function on Vercel
- AI providers: Google Gemini API and OpenAI API
- Browser storage: local storage for conversation history and interface preferences
- Code execution: browser-based runtime

## Contributing

Contributions are welcome. Before opening a pull request, please:

1. Check existing issues and pull requests.
2. Describe the problem or feature you want to work on.
3. Keep changes focused and include tests or reproducible verification steps where practical.
4. Never include API keys, personal data, or other secrets in commits.

If you find a bug, open an issue with the steps to reproduce it, expected behavior, and actual behavior. Avoid posting secrets or private conversation content.

## Roadmap

Potential next steps include durable usage controls, automated API tests, stronger upload validation, URL reading with source-aware citations, improved code-runner input support, and optional user-controlled document retrieval. These are plans, not claims that the features are already implemented.
