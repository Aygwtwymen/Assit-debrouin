const NAMED = new Set(["aymenchatbot.vercel.app", "assit-debrouin.vercel.app", "localhost", "127.0.0.1"]);

function allowOrigin(req) {
  const headers = (req && req.headers) || {};
  const origin = headers.origin || headers.Origin || "";
  if (!origin) return true;
  let url;
  try { url = new URL(String(origin)); } catch (e) { return false; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (NAMED.has(url.hostname)) return true;
  if (url.hostname.endsWith("-aygwtwymen.vercel.app")) return true;
  const extra = String(process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  return extra.indexOf(url.origin) !== -1;
}

module.exports = { allowOrigin };
