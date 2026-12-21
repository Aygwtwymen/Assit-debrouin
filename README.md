# Hiwar — Public AI Chat

Hiwar is an Arabic/English (incl. Algerian dialect) AI chat website by Aymen.
Visitors do not need their own API key; keys live only in server environment variables.

## Deploy on Vercel (recommended)
Settings → Environment Variables, then redeploy:
- `GEMINI_API_KEY` (vision + search grounding) and/or `GROQ_API_KEY` (fast text + browser search)
- Optional: `GEMINI_MODEL` (default `gemini-2.5-flash`), `GROQ_MODEL`, `GROQ_SEARCH_MODEL`
- Optional Supabase overrides: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (publishable key; RLS in `supabase/schema.sql` protects data)

Features: guest mode (10 messages), accounts with cloud sync + user-chosen memory,
image understanding, web search with sources, weather via Open-Meteo, voice input.

## Run locally (optional Java/Groq backend)
Requires JDK 17+. Set `GROQ_API_KEY`, then `java Server.java`, open http://localhost:3000.
Note: the Java backend is text-only (no image messages) and has no Supabase memory injection.

## Security
- Never commit API keys. Revoke any shared key.
- `/api/chat` has in-memory per-IP rate limiting (20/min) and request-size limits;
  for large public traffic add a durable limiter / Turnstile in front.
- Profile names are sanitized and treated as data, not instructions.

## Tests
`npm test` (node:test) + syntax checks; CI in `.github/workflows/ci.yml`.

## Project files
- `index.html`, `style.css`, `script.js` — chat interface
- `account.js` — Supabase auth, cloud sync, memory, guest mode
- `api/chat.js` — Vercel Gemini/Groq proxy; `api/status.js` — provider readiness
- `Server.java` — optional local/Render Groq backend
- `supabase/schema.sql` — schema + owner-only RLS policies


## Extra features (features.js / api/image.js)
- Modes: general, teacher, writer, programmer, translator, study, Algerian dialect, OCR.
- Files: PDF/Word/Excel/text parsed in the browser (lazy-loaded parsers), chunked, keyword-retrieved excerpts sent as untrusted document context (simple RAG).
- Multiple images (up to 4, compressed) for comparison/Arabic OCR via the vision model.
- Share conversation by link (encoded in URL hash), export TXT or PDF (print), Canvas workspace.
- Local dashboard: chats, requests, estimated tokens, 👍/👎 feedback, failed questions; free/pro plan limits are local UI logic only — no real payment.
- Onboarding (3 steps), response cache (10 min), one retry on 5xx/network, read-aloud.
- Image generation: optional, needs `GEMINI_API_KEY` + image-capable `IMAGE_MODEL` in Vercel; otherwise `/api/image` returns 501 and the UI says so.
- Sentry/monitoring and real billing are integration points only: add a Sentry DSN / payment provider account to enable them; not configured here.
- Streaming: replies use the existing progressive reveal; true token streaming is not implemented.
