function uniqueUrls(value) {
  const seen = new Set();
  const out = [];
  const re = /https?:\/\/[^\s<>"'`)\\\]]+/gi;
  let match;
  const raw = typeof value === "string" ? value : JSON.stringify(value || "");
  while ((match = re.exec(raw))) {
    const url = match[0].replace(/[.,;:]+$/, "");
    if (/groq\.com|googleapis\.com|generativelanguage/i.test(url)) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    out.push(url);
    if (out.length >= 6) break;
  }
  return out;
}

function appendSources(answer, urls) {
  const text = String(answer || "");
  const fresh = (urls || []).filter(url => text.indexOf(url) === -1);
  if (!fresh.length) return text;
  return text + "\n\n**المصادر**\n" + fresh.map((url, index) => (index + 1) + ". " + url).join("\n");
}

function geminiSources(candidate) {
  const chunks = candidate && candidate.groundingMetadata && candidate.groundingMetadata.groundingChunks;
  const lines = [];
  const seen = new Set();
  if (Array.isArray(chunks)) {
    for (const chunk of chunks) {
      const web = chunk && chunk.web;
      if (!web || typeof web.uri !== "string" || !/^https?:\/\//i.test(web.uri) || seen.has(web.uri)) continue;
      seen.add(web.uri);
      const title = String(web.title || web.uri).replace(/[\[\]\r\n]/g, " ").trim();
      lines.push((lines.length + 1) + ". [" + title + "](" + web.uri + ")");
    }
  }
  const queries = candidate && candidate.groundingMetadata && candidate.groundingMetadata.webSearchQueries;
  return { lines, queries: Array.isArray(queries) ? queries.slice(0, 3) : [] };
}

module.exports = { uniqueUrls, appendSources, geminiSources };
