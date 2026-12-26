/* ---------- Markdown (HTML is escaped first, so output is safe) ---------- */
/* Tiny, safe Markdown renderer. HTML is escaped first, so model output can't inject markup. */
(function (root) {
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function inline(raw) {
    const codes = [];
    let s = esc(raw);
    s = s.replace(/`([^`\n]+)`/g, function (_, c) {
      codes.push(c);
      return "\u0000" + (codes.length - 1) + "\u0000";
    });
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*\w])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\u0000(\d+)\u0000/g, function (_, i) { return "<code>" + codes[i] + "</code>"; });
    return s;
  }

  const reUl = /^\s*[-*+]\s+/;
  const reOl = /^\s*\d+[.)]\s+/;
  const reHead = /^(#{1,4})\s+(.*)$/;
  const reHr = /^\s*([-*_])\1{2,}\s*$/;
  const reTableSep = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

  function isBlockStart(l) {
    return reHead.test(l) || reUl.test(l) || reOl.test(l) || /^\s*>/.test(l) || reHr.test(l);
  }

  function blocks(text) {
    const lines = text.split("\n");
    let out = "";
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }

      let m = l.match(reHead);
      if (m) {
        const lvl = Math.min(m[1].length + 1, 5);
        out += "<h" + lvl + ">" + inline(m[2]) + "</h" + lvl + ">";
        i++; continue;
      }
      if (reHr.test(l)) { out += "<hr>"; i++; continue; }

      if (l.indexOf("|") !== -1 && i + 1 < lines.length && reTableSep.test(lines[i + 1])) {
        const cells = function (r) { return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }); };
        const head = cells(l);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf("|") !== -1) { rows.push(cells(lines[i])); i++; }
        out += '<div class="table-wrap"><table><thead><tr>' +
          head.map(function (c) { return "<th>" + inline(c) + "</th>"; }).join("") +
          "</tr></thead><tbody>" +
          rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + inline(c) + "</td>"; }).join("") + "</tr>"; }).join("") +
          "</tbody></table></div>";
        continue;
      }

      if (/^\s*>/.test(l)) {
        const q = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) { q.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
        out += "<blockquote>" + inline(q.join("\n")).replace(/\n/g, "<br>") + "</blockquote>";
        continue;
      }

      if (reUl.test(l) || reOl.test(l)) {
        const ordered = reOl.test(l);
        const re = ordered ? reOl : reUl;
        const items = [];
        while (i < lines.length && re.test(lines[i])) { items.push(lines[i].replace(re, "")); i++; }
        const tag = ordered ? "ol" : "ul";
        out += "<" + tag + ">" + items.map(function (it) { return "<li>" + inline(it) + "</li>"; }).join("") + "</" + tag + ">";
        continue;
      }

      const para = [l];
      i++;
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) { para.push(lines[i]); i++; }
      out += "<p>" + inline(para.join("\n")).replace(/\n/g, "<br>") + "</p>";
    }
    return out;
  }

  function codeBlock(lang, code, copyLabel) {
    return '<div class="code"><div class="code-head"><span>' + esc(lang || "code") +
      '</span><button type="button" class="copy-code">' + esc(copyLabel || "Copy") + "</button></div>" +
      '<pre dir="ltr"><code>' + esc(code.replace(/\n$/, "")) + "</code></pre></div>";
  }

  root.renderMarkdown = function (text, copyLabel) {
    let out = "";
    let last = 0;
    const re = /```([\w+-]*)[^\S\n]*\n?([\s\S]*?)(?:```|$)/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      out += blocks(text.slice(last, m.index));
      out += codeBlock(m[1], m[2], copyLabel);
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    out += blocks(text.slice(last));
    return out;
  };
  if (typeof module !== "undefined" && module.exports) module.exports = { renderMarkdown: root.renderMarkdown };
})(typeof window !== "undefined" ? window : global);