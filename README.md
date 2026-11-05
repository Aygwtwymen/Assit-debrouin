# Hiwar (حوار)

AI chat app in the style of ChatGPT and Claude. Plain HTML, CSS and JavaScript, with an optional Java server.

## Files

| File | What it does |
|---|---|
| `index.html` | Page layout |
| `style.css` | Design: light, dark, Arabic right-to-left, mobile |
| `script.js` | Chat logic, Markdown, English/Arabic. **The API key goes at the top of this file** |
| `Server.java` | Optional local Java server (not used on GitHub Pages) |
| `README.md` | This guide |

## Prototype on GitHub Pages

1. Get a free key at https://console.groq.com/keys
2. Open `script.js` and replace `PASTE_YOUR_GROQ_KEY_HERE` on line 4 with your key.
3. Upload the files to a GitHub repo (they must be in the repo root, not in a sub-folder).
4. In the repo: Settings > Pages > Deploy from a branch > `main` / `/ (root)` > Save.
5. After a minute, open `https://YOUR-USERNAME.github.io/YOUR-REPO/`

GitHub Pages only hosts static files and cannot run Java, so with a key in `script.js` the browser
talks to Groq directly. Anyone can read the key in the page source, so use a throwaway key and
delete it from the Groq console when the test is finished.

## Run locally with Java (optional)

Leave the key in `script.js` unchanged, run `java Server.java`, open http://localhost:3000 and paste
the key in the setup box. It is then saved in a `.env` file that you should never upload.
