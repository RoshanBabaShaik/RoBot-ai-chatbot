# Ro-Bot: A Full-Stack Generative AI Chatbot

This is a full-stack, AI-powered chat application built from scratch. It features a Node.js/Express backend that connects to the Google Gemini API and a responsive vanilla JavaScript frontend.

---

## Features
* **Persistent Memory:** Chat history is saved and reloaded, allowing for continuous conversations.
* **Rich Content:** The bot's responses are rendered as Markdown, with support for code blocks (using `highlight.js`) and math formulas (using `KaTeX`).
* **Multimodal:** Users can upload images, PDFs, and text files for the AI to analyze.
* **Full CRUD:** Users can create, read, and delete past conversations from the sidebar.
* **Secure:** API keys and sensitive files are kept private using `.env` and `.gitignore`.

---

## Tech Stack
* **Backend:** Node.js, Express.js
* **Frontend:** Vanilla JavaScript (ES6+), HTML5, CSS3
* **AI:** Google Gemini API (`@google/generative-ai`)
* **Utils:** `uuid` for unique IDs

---

## How to Run This Project Locally

1.  **Clone the repository:**
    ```bash
    git clone [https://github.com/RoshanBabaShaik/RoBot-ai-chatbot.git](https://github.com/RoshanBabaShaik/RoBot-ai-chatbot.git)
    cd RoBot-ai-chatbot
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Create your environment file:**
    * Create a file named `.env` in the main folder.
    * Add your Google Gemini API key to it:
    ```
    GEMINI_API_KEY=YOUR_API_KEY_HERE
    ```

4.  **Start the server:**
    ```bash
    node server.js
    ```

5.  Open your browser and go to `http://localhost:3000`.