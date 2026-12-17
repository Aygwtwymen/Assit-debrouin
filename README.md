# Hiwar — Public AI Chat

Hiwar is a lightweight Arabic/English AI chat website. Visitors do **not** need their own API key. The provider key is configured once by the site owner on the backend host and never sent to visitors' browsers.

## Deploy as a public website (Render)

This repository includes a Dockerfile and Render Blueprint.

1. Create an account at https://render.com and connect your GitHub account.
2. Create a new **Blueprint** and select this repository.
3. In the service's Environment settings, add:
   - `GROQ_API_KEY` = your private Groq API key
   - Optional `GROQ_MODEL` = `openai/gpt-oss-120b`
4. Deploy. Render builds the Java backend and serves the website and `/api/chat` from the same origin.
5. Open the generated Render URL. Visitors can chat immediately; no visitor API-key setup is shown.

Keep the API key only in Render's private Environment settings. Never paste it into `script.js`, `index.html`, GitHub files, screenshots, or public messages.

## Run locally

Requires JDK 17 or newer.

```bash
# Set the key in your shell, then:
java Server.java
```

Windows PowerShell:
```powershell
$env:GROQ_API_KEY="your_private_key"
java Server.java
```

Open http://localhost:3000.

## Important

- GitHub Pages alone cannot run the Java backend. Deploy the whole service to Render (or another Java-capable host); do not publish the static files alone and expect the AI endpoint to work.
- The backend keeps the provider key server-side and applies a basic per-IP request limit. Before a large public launch, add persistent abuse controls, usage monitoring, and provider spending limits.
- Model availability, quotas, and pricing are controlled by the provider and can change.
