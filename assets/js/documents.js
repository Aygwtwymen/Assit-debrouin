/* Lightweight document extraction and retrieval for Hiwar. */
(function (root) {
  "use strict";
  function chunkText(name, text) {
    var clean = String(text || "").replace(/\s+\n/g, "\n").trim();
    var chunks = [], size = 1200, overlap = 150;
    for (var i = 0; i < clean.length; i += size - overlap) chunks.push({ name: name, text: clean.slice(i, i + size) });
    return chunks.slice(0, 400);
  }
  function retrieve(chunks, query) {
    if (!Array.isArray(chunks) || !chunks.length) return "";
    var words = String(query || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length > 2; });
    var scored = chunks.map(function (c, i) {
      var t = c.text.toLowerCase(), score = 0;
      words.forEach(function (w) { if (t.indexOf(w) !== -1) score += 2; });
      return { c: c, score: score - i * 0.001 };
    }).sort(function (a, b) { return b.score - a.score; });
    var top = scored.filter(function (x) { return x.score > 0; }).slice(0, 6);
    if (!top.length) top = scored.slice(0, 3);
    return top.map(function (x, i) { return "[" + (i + 1) + "] (" + x.c.name + ")\n" + x.c.text; }).join("\n\n").slice(0, 11000);
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  async function extractFile(file) {
    var name = file.name, ext = name.split(".").pop().toLowerCase();
    if (["txt", "md", "csv", "json"].includes(ext)) return await file.text();
    if (ext === "pdf") {
      if (!window.pdfjsLib) {
        await loadScript("https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js");
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
      }
      var pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      var out = [];
      for (var p = 1; p <= Math.min(pdf.numPages, 80); p++) {
        var page = await pdf.getPage(p), tc = await page.getTextContent();
        out.push(tc.items.map(function (i) { return i.str; }).join(" "));
      }
      return out.join("\n");
    }
    if (ext === "docx") {
      if (!window.mammoth) await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js");
      return (await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
    }
    if (["xlsx", "xls"].includes(ext)) {
      if (!window.XLSX) await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
      var wb = window.XLSX.read(await file.arrayBuffer());
      return wb.SheetNames.map(function (n) { return "## " + n + "\n" + window.XLSX.utils.sheet_to_csv(wb.Sheets[n]); }).join("\n");
    }
    throw new Error("unsupported");
  }
  var api = { chunkText: chunkText, retrieve: retrieve, extractFile: extractFile };
  root.HiwarDocuments = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : global);
