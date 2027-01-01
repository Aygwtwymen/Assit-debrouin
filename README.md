# Hiwar — Public AI Chat

Hiwar is an Arabic/English (including Algerian dialect) AI chat by Aymen.
Visitors do not need their own API key; keys live only in server environment variables.

## Deploy on Vercel (recommended)

Settings → Environment Variables, then redeploy:

- `GEMINI_API_KEY` (vision + search grounding) and/or `GROQ_API_KEY` (fast text + browser search)
- Optional: `GEMINI_MODEL` (default `gemini-2.5-flash` or Flash-Lite for short turns), `GROQ_MODEL`, `GROQ_SEARCH_MODEL`
- Optional: `HIWAR_DAILY_LIMIT` (signed-in cap, default 200) after you run `supabase/schema.sql`
- Optional durable per-minute limit: `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
- Optional extra browser origins: `ALLOWED_ORIGINS` (comma-separated). `localhost`, `aymenchatbot.vercel.app`, and this project's Vercel previews are already allowed
- Optional Supabase overrides: `SUPABASE_URL`, `SUPABASE_ANON_KEY`\n- Scheduled agent tasks use GitHub Actions secrets: `SUPABASE_SERVICE_ROLE_KEY` plus `GROQ_API_KEY` and/or `GEMINI_API_KEY`. Never expose these values in the browser.

Features: guest mode (10 messages in the browser), accounts with cloud sync and user-chosen memory,
image understanding, web search with sources, live weather via Open-Meteo passed to the model, voice input.

## Run locally (optional Java/Groq backend)

Requires JDK 17+. Set `GROQ_API_KEY`, then `java Server.java`, open http://localhost:3000.
`java Server.java --self-check` validates message parsing without starting the server.

The Java backend is text-only (no images, no Supabase memory). It serves `features.js` as well as the main UI.
Its default model is `llama-3.3-70b-versatile` unless `GROQ_MODEL` is set (`render.yaml` sets one explicitly).

## Security

- Never commit provider API keys. The Supabase publishable key is public by design; RLS is what protects rows.
- `/api/chat` rate-limits per IP (12/min without a session token, 30/min with one) in memory, and in Upstash when configured.
- Signed-in daily usage is counted in `api_usage` once that table exists. If it does not, chat keeps working.
- Browser `Origin` must be this site. Requests with no `Origin` (same-server tools) are still accepted.
- Profile names are sanitized. Memories and document excerpts are sent as untrusted data, not as system instructions.
- The Java backend drops client `system` roles and does not return raw provider errors.

Apply `supabase/schema.sql` in the Supabase SQL editor so the daily cap and the stricter message policy are active. To enable the new Projects workspace, also apply `supabase/project_workspace.sql` in the Supabase SQL editor. It creates an owner-only `projects` table with explicit authenticated grants and RLS; project memory is available only to signed-in users.

## Tests

`npm test` runs node:test plus syntax checks. CI is `.github/workflows/ci.yml`.

## Project layout

- `index.html` — chat interface entry point
- `assets/css/` — main and feature stylesheets
- `assets/js/` — chat, account, document parsing, cloud sync, and feature interactions
- `api/` — Vercel serverless endpoints
- `lib/` — shared backend modules
- `api/chat.js` — Vercel handler (Groq, then Gemini)
- `api/status.js` — provider readiness, no secrets
- `lib/` — prompt, history, weather, search, quota, providers
- `Server.java` — optional local/Render Groq backend
- `supabase/schema.sql` — core schema, indexes, owner-only RLS
- `supabase/project_workspace.sql` — structured project memory schema and RLS
- `api/projects.js` — authenticated project workspace API
- `assets/js/workspace.js` — project workspace UI
- `assets/js/markdown.js` — safe Markdown rendering
- `assets/js/documents.js` — lazy document extraction and retrieval
- `assets/js/cloud-sync.js` — deterministic cloud message merge helpers

## Product notes

- Usage limits are enforced by the server; the browser does not simulate paid plans or impose a separate local quota.
- Streaming is still the progressive reveal in the browser, not token streaming.
- Image generation is not enabled.


## Scheduled Agent Tasks

The signed-in **مهامي** panel lets users save one-time tasks with a future execution time. A GitHub Actions workflow runs `node scripts/agent-runner.js` every 15 minutes; due tasks are processed by the configured Groq or Gemini model and the result is saved to the user's task history.

Setup:
1. Apply `supabase/agent_tasks.sql` in the Supabase SQL editor.
2. In GitHub repository Settings → Secrets and variables → Actions, add `SUPABASE_SERVICE_ROLE_KEY` and at least one provider key: `GROQ_API_KEY` or `GEMINI_API_KEY`. Optionally add `SUPABASE_URL` if using a different Supabase project.
3. Optionally add repository variables `GROQ_MODEL`, `GROQ_SEARCH_MODEL`, and `GEMINI_MODEL` to override model defaults. Research-like tasks automatically enable provider web search.
4. Open Actions → **Hiwar Agent Runner** → Run workflow once to verify configuration. The worker runs directly in GitHub Actions, avoiding serverless execution time limits.

The runner processes up to five due tasks per run and recovers tasks left in a running state for over 15 minutes. Results appear in the **مهامي** panel. While the site is open, it checks for completed tasks every minute; users can opt in to browser notifications from the panel. Notifications do not arrive after the browser is closed. This first version performs model-based task work and stores the result; it does not yet operate arbitrary websites or send messages. GitHub scheduled workflows can be delayed, so the 15-minute interval is approximate.
