# Hiwar (حوار)

AI chat app in the style of ChatGPT and Claude. Plain HTML, CSS, JavaScript and a small Java server.
Your API key stays on the server. Works with a free Groq key.

## Files

| File | What it does |
|---|---|
| `Server.java` | Java server: serves the page and forwards chat to the AI (no libraries needed) |
| `index.html` | Page layout |
| `style.css` | Design: light, dark, Arabic right-to-left, mobile |
| `script.js` | Chat logic, history, Markdown, English/Arabic |
| `README.md` | This guide |

## Run it

1. Install a JDK 11 or newer: https://adoptium.net
2. Get a free key: https://console.groq.com/keys
3. In this folder, create a file named `.env` with one line:

   ```
   GROQ_API_KEY=your_key_here
   ```

4. Start the server:

   ```
   java Server.java
   ```

5. Open http://localhost:3000

Optional lines for `.env`: `PORT=3000`, `GROQ_MODEL=llama-3.3-70b-versatile`, `SYSTEM_PROMPT=...`

## GitHub

Upload these 5 files. **Never upload `.env`** (it holds your key). If you use Git, create a
`.gitignore` file containing the line `.env`.

GitHub Pages can't run Java. To put it online, use a host that runs Java (Render, Railway, Fly.io)
and set `GROQ_API_KEY` in the host's environment variables.
