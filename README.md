# Hiwar (حوار)

A lightweight Arabic/English AI chat app built with HTML, CSS, JavaScript, and an optional Java server.

## Features

- Arabic RTL and English LTR interface
- Light/dark themes
- Saved conversations in the browser
- Markdown rendering and code-copy buttons
- Groq-powered AI responses

## Run locally (recommended)

**Requirements:** JDK 17 or newer.

1. Clone or download this repository.
2. In the project folder, run:
   ```bash
   java Server.java
   ```
3. Open http://localhost:3000.
4. Enter your own Groq API key in the setup panel. The Java server saves it to a local `.env` file, not to the browser or Git repository.

You can also set `GROQ_API_KEY` as an environment variable before starting the server. Optional settings: `GROQ_MODEL`, `API_URL`, `SYSTEM_PROMPT`, and `PORT`.

## GitHub Pages (static demo)

GitHub Pages cannot run Java. The static version therefore calls Groq directly from the visitor's browser:

1. Open **Settings → Pages**.
2. Choose **Deploy from a branch**, select `main` and `/(root)`, then save.
3. Open the published Pages URL.
4. Enter your own Groq API key in the setup panel.

**Important security note:** a key used by the static Pages version is stored in that browser's local storage and is visible to that browser's owner/developer tools. Use only your own key on a trusted device; never put a real key in `script.js`, commit it, or share a public Pages demo with a key embedded in its source. For a public multi-user bot, deploy the Java backend on a server and keep the key in its environment variables instead.

## Model

The default model is `openai/gpt-oss-120b`. Groq model availability and account limits can change; check the provider's current model list if requests start returning model errors.

## Files

- `index.html` — page structure
- `style.css` — responsive design
- `script.js` — chat interface and API client
- `Server.java` — local backend and secure key handling
