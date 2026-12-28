# MARCOS AI capabilities and architecture

## Overview

MARCOS is an AI-powered application, not a foundation model trained from scratch in this repository. The application provides a browser interface and a server-side API route that forwards requests to hosted AI providers.

The frontend currently offers Gemini and OpenAI provider choices. The backend selects the provider from the request and reads its API key from a server-side environment variable:

- Gemini: `GEMINI_API_KEY`
- OpenAI: `OPENAI_API_KEY`

The model identifiers are configured in `api/chat.js`. Provider access and successful requests depend on those identifiers being valid and enabled for the owner's account. A model label in the UI is not proof that the provider account has access to that model.

## Implemented capabilities

The current codebase includes the following application features:

- **AI chat:** sends text prompts and conversation history to the selected configured provider.
- **Provider selection:** routes requests to Gemini or OpenAI, depending on the user's selection.
- **Optional web search:** can request the selected provider's supported search tool. Grounding metadata and source links are rendered when the provider returns them.
- **File input:** supports image and PDF attachments as provider input. Other uploaded files are decoded and passed as text where possible.
- **Conversation history:** stores chats locally in the browser, with search, reopening, export, and deletion controls.
- **Formatted responses:** renders common Markdown-style response content in the browser.
- **Code workspace:** provides editable code and browser-based execution for supported runtimes and packages.
- **Responsive layout:** adapts the workspace for different screen sizes.

These are application-level features. The actual quality of answers, supported file formats, search behavior, and multimodal capabilities depend on the selected provider and its current API.

## Request flow

1. The browser collects the prompt, conversation history, selected provider, optional search setting, and any supported attachment.
2. The frontend sends a JSON request to `POST /api/chat`.
3. The Vercel serverless function validates the request and checks the selected provider's server-side API key.
4. The function forwards the request to the configured provider endpoint.
5. The function returns the response text and any supported grounding metadata to the browser.

Provider secrets must remain in server-side environment variables. They must never be placed in frontend JavaScript, committed to Git, or exposed through public client-side environment variables.

## Public access and cost

Visitors do not need to provide their own provider API key when using a deployment whose owner has configured the service. The owner is still responsible for provider usage, quotas, and any hosting charges. Public access is not a promise of unlimited or free requests.

The API currently applies request-size and conversation-length checks and a best-effort in-memory rate limit of 8 requests per observed IP per minute. Because serverless instances may not share in-memory state, this is not a reliable global quota or a hard spending cap. Add durable rate limiting, abuse monitoring, and provider-side budget controls before promoting a deployment widely.

## Data and privacy behavior

- Conversation history and selected interface preferences are stored in the visitor's browser using local storage.
- The current implementation does not provide user accounts, server-side chat synchronization, or cross-device memory.
- Prompts and attachments submitted for an AI response are sent to the selected provider.
- Users should avoid uploading sensitive or confidential information unless they have reviewed the provider's data handling terms and are authorized to share it.
- Optional web search depends on provider support and account access. It does not provide access to private websites or private accounts.

## Current limitations

- MARCOS does not implement every capability available in ChatGPT or other general-purpose assistants. It can only perform tasks supported by its own code and configured provider APIs.
- The repository does not train a general-purpose model from scratch.
- Model availability and behavior depend on valid provider model IDs, API credentials, quotas, and provider-side policies.
- Browser-local history does not sync between devices and can be cleared by the visitor.
- Browser code execution is constrained by the browser runtime and supported packages; it is not a full desktop or server environment.
- The current project does not implement user accounts, cross-device memory, a private cloud document library, email/calendar integrations, voice conversation, or an autonomous background agent.
- Rate limiting is best-effort and does not guarantee a maximum daily spend.

## Recommended development priorities

1. Add durable rate limiting, abuse monitoring, and owner-configurable usage budgets.
2. Add automated tests for provider routing, missing credentials, provider errors, upload validation, and request limits.
3. Verify the configured provider model identifiers against the owner's actual API accounts and document supported models.
4. Improve code-runner input handling and test execution cancellation and error reporting.
5. Add URL reading and source-aware citations with strict URL validation.
6. If document retrieval is added, make collections user-controlled and keep each user's files isolated.
7. Consider optional accounts and encrypted cross-device storage only with a clear privacy model and explicit user consent.
8. Add voice or other advanced multimodal tools only when provider support, accessibility, and hosting costs are understood.

Fine-tuning should only be considered for a clearly defined task with suitable data and an evaluation plan. It should not be presented as a shortcut to making the assistant capable of everything.

## Deployment configuration

For a Vercel deployment, set the environment variables for the providers you intend to enable:

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`

Keep both values server-side. After changing environment variables, redeploy the project. Confirm that the model constants in `api/chat.js` match models available to your provider accounts.
