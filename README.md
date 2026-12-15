# MARCOS — Multimodal AI Research & Creative OS

**marcos** is an intelligent, context-aware AI assistant and research operating system powered by the **Google Gemini API**. It provides a centralized, friction-free workspace where users can ask complex questions, analyze multi-format data, extract insights from documents, and run generated Python code structures seamlessly.

🚀 **Live Demo:** [Try MARCOS](https://marcos-aub9ibee7-kuldeep-parmar-s-projects.vercel.app/)

---

## 🚀 Features

* **Multimodal Inputs:** Seamlessly process complex text prompts, files, images, and structured documents side-by-side.
* **Model Flexibility:** Easily switch between cutting-edge models depending on your task:
    * `gemini-2.5-flash` (High speed & multimodal efficiency)
    * `gemini-2.0-flash`
    * `gemini-1.5-pro` (Deep reasoning & complex data parsing)
* **Creative Precision Slider:** Real-time temperature controls ranging from precise/deterministic outputs to highly creative generations.
* **Code-Generation Hub:** Tailored to generate highly readable, accurate code blocks (such as interactive Python games and automation scripts) with structured step-by-step explanations.
* **Clean Workspace UI:** A streamlined dark-mode interface built to eliminate cognitive strain and optimize daily research and developer workflows.

---

## 🛠️ Tech Stack

* **Core AI Engine:** Google Gemini API
* **Frontend:** HTML5, CSS3 (Modern Dark-Mode UI Theme), and Vanilla JavaScript
* **Backend Support:** Python

---

## ⚙️ Installation & Setup

To run **marcos** locally, follow these simple steps:

1. **Clone the Repository:**
   ```bash
   git clone https://github.com/kuldeep811p/MARCOS.git
   ```

> **API key safety:** MARCOS sends the Gemini API key in the `x-goog-api-key` request header rather than the URL. Because this is a browser-only app, the key is still accessible to the person using the browser and may be visible in developer tools. Do not deploy this version as a shared public service with a private key; use a server-side proxy with authentication and rate limits for public deployments.
