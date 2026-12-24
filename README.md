# MARCOS — Multimodal AI Research & Creative OS

**MARCOS** is a browser-based AI workspace powered by the Google Gemini API. It brings prompt experimentation, supported file inputs, model selection, and structured AI responses into one interface, with an emphasis on research and code-generation workflows.

[Launch the live demo](https://marcos-aub9ibee7-kuldeep-parmar-s-projects.vercel.app/)

> **Project note:** This repository currently contains a browser-side implementation. Do not use a private API key in a shared public deployment; see the API-key safety note below.

---
## What it offers

- Prompt-based interaction with Gemini models.
- Supported file and image inputs.
- Model selection and a temperature control.
- Structured responses for research and code-generation tasks.

## Features

* **Multimodal Inputs:** Seamlessly process complex text prompts, files, images, and structured documents side-by-side.
* **Model Flexibility:** Easily switch between cutting-edge models depending on your task:
    * `gemini-2.5-flash` (High speed & multimodal efficiency)
    * `gemini-2.0-flash`
    * `gemini-1.5-pro` (Deep reasoning & complex data parsing)
* **Creative Precision Slider:** Real-time temperature controls ranging from precise/deterministic outputs to highly creative generations.
* **Code-Generation Hub:** Tailored to generate highly readable, accurate code blocks (such as interactive Python games and automation scripts) with structured step-by-step explanations.
* **Clean Workspace UI:** A streamlined dark-mode interface built to eliminate cognitive strain and optimize daily research and developer workflows.

---

## Tech stack

* **Core AI Engine:** Google Gemini API
* **Frontend:** HTML5, CSS3 (Modern Dark-Mode UI Theme), and Vanilla JavaScript
* **Backend Support:** Python

---

## Run locally

To run **marcos** locally, follow these simple steps:

1. **Clone the Repository:**
   ```bash
   git clone https://github.com/kuldeep811p/MARCOS.git
   cd MARCOS
   ```

2. Open `index.html` in a browser, or use the VS Code Live Server extension.

> **API key safety:** MARCOS sends the Gemini API key in the `x-goog-api-key` request header rather than the URL. Because this is a browser-only app, the key is still accessible to the person using the browser and may be visible in developer tools. Do not deploy this version as a shared public service with a private key; use a server-side proxy with authentication and rate limits for public deployments.
