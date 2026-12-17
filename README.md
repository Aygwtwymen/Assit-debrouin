# Hiwar — Public AI Chat

Hiwar is an Arabic/English AI chat website. Visitors do **not** need their own API key. The site owner configures one Gemini key privately in Vercel; the browser never receives it.

## Deploy on Vercel (recommended for the current site)

1. Open the Vercel project currently serving your Hiwar website.
2. Go to **Settings → Environment Variables**.
3. Add `GEMINI_API_KEY` with a newly created private Gemini API key.
4. Optionally add `GEMINI_MODEL` = `gemini-2.5-flash`.
5. Save, then redeploy the latest deployment so the new environment variables are applied.
6. Open the website and send a test message. Visitors should not be asked for a key.

Vercel automatically deploys the `api/chat.js` and `api/status.js` serverless functions from this repository.

## Run locally (optional Java/Groq backend)

Requires JDK 17 or newer. Set `GROQ_API_KEY` in your environment, then run `java Server.java`.

Windows PowerShell:
```powershell
$env:GROQ_API_KEY="your_private_groq_key"
java Server.java
```

Open http://localhost:3000.

## Security

- Never commit API keys to GitHub or place them in frontend files.
- If a key has been shared in a chat, screenshot, public issue, or source file, revoke it and create a replacement.
- The Vercel function reads the key only from server-side Environment Variables.
- Before a public launch, add rate limiting/abuse protection and monitor provider usage and quotas.
- Model availability, quotas, and pricing are controlled by the provider and may change.

## Project files

- `index.html` — page structure
- `style.css` — styling
- `script.js` — chat interface
- `api/chat.js` — secure Vercel Gemini API proxy
- `api/status.js` — backend readiness endpoint
- `Server.java` — optional local/Render Groq backend
