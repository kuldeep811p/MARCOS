# MARCOS AI capabilities and architecture

## Product direction

MARCOS is an AI app builder with an assistant-backed build workflow:

1. Describe a product idea in natural language.
2. Review a generated summary and implementation plan.
3. Generate a multi-file web project.
4. Inspect and edit individual source files.
5. Preview the project in an isolated browser iframe.
6. Request iterative changes using the existing project files as context.
7. Run basic project checks and export a portable source bundle.

The interface is designed around building and improving projects, not only chatting with an AI.

## Runtime and supported output

The current builder generates static client-side web projects using HTML, CSS, JavaScript and supporting text/configuration files. The preview sandbox runs the generated HTML/CSS/JS. It does not execute arbitrary Node.js servers, install npm packages, provision databases, or deploy apps automatically.

Projects needing authentication, payments, persistent shared data, private APIs, or third-party integrations require a separately designed and secured backend. Local browser storage is suitable only for demos or personal single-browser data, not production multi-user storage.

## Model and provider

The builder calls the Gemini API through `api/build.js`. The default model ID is `gemini-3.8-flash`, configurable through the server-side `GEMINI_MODEL` variable. The general assistant endpoint `api/chat.js` can also use an optional OpenAI provider, configured with `OPENAI_API_KEY` and `OPENAI_MODEL`.

MARCOS is not a newly trained foundation model. It orchestrates hosted models with application code and a browser-based project workspace.

## Data and public access

- Provider keys remain server-side and are not sent to the browser.
- Visitors do not need to enter their own provider key.
- Project files and project history are stored locally in each visitor's browser; they do not sync between devices.
- The project owner is responsible for provider usage, quotas, and applicable charges. Public access is not unlimited or necessarily free.
- Export downloads a standard ZIP archive containing the source files. It is not a deployment or hosting action.

## Validation and security

The Vercel function configuration allows up to 60 seconds for the AI build and chat endpoints so provider calls have room to finish before the function deadline.

The builder validates prompt size, request payload size, project file count, file size, allowed extensions, and file paths. It applies an upstream timeout and avoids returning raw provider errors. Generated projects run in a sandboxed iframe.

The chat endpoint validates its conversation structure and attachments and uses a best-effort per-instance rate limit. That limiter is not a durable global quota or spending cap. Configure provider-side budgets/quotas and a shared persistent limiter before promoting the app widely.

## Current limitations

- Generated code is not guaranteed correct or secure; review and test it before production use.
- Preview support is limited to static browser-side projects.
- No built-in user accounts, cloud project sync, database provisioning, automatic deployment, or arbitrary package installation.
- The app builder can only perform actions implemented in this repository and should not claim otherwise.
