/* Hiwar extra features: modes, files+RAG, share/export, canvas, dashboard,
   onboarding, plans, feedback, usage log, cache/retry, image generation UI.
   Loaded after account.js so its fetch wrapper is the outermost one. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(msg) {
    var e = $("error"); if (e) { e.textContent = msg; e.hidden = !msg; if (msg) setTimeout(function () { e.hidden = true; }, 5000); }
  }
  function currentChat() {
    var s = lsGet("hiwar.v1", {}); var chats = s.chats || [];
    return chats.filter(function (c) { return c.id === s.activeId; })[0] || chats[chats.length - 1] || null;
  }
  function chatText(c) {
    return (c && c.messages || []).map(function (m) { return (m.role === "user" ? "أنت" : "حوار") + ":\n" + (m.content || ""); }).join("\n\n");
  }

  /* ---------- modes ---------- */
  var MODES = [["general", "عام"], ["teacher", "مدرّس"], ["writer", "كاتب"], ["programmer", "مبرمج"],
    ["translator", "مترجم"], ["study", "مساعد دراسة"], ["algerian", "جزائري 🇩🇿"], ["ocr", "OCR/صور"]];
  var mode = localStorage.getItem("hiwar.mode") || "general";

  /* ---------- document RAG (browser-side, lazy parsers) ---------- */
  var docChunks = lsGet("hiwar.doc.chunks", []); // [{name,text}]
  var docName = localStorage.getItem("hiwar.doc.name") || "";
  function chunkText(name, text) {
    var clean = String(text || "").replace(/\s+\n/g, "\n").trim();
    var chunks = [], size = 1200, overlap = 150;
    for (var i = 0; i < clean.length; i += size - overlap) chunks.push({ name: name, text: clean.slice(i, i + size) });
    return chunks.slice(0, 400);
  }
  function retrieve(query) {
    if (!docChunks.length) return "";
    var words = String(query || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(function (w) { return w.length > 2; });
    var scored = docChunks.map(function (c, i) {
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

  /* ---------- multiple images (compare / OCR) ---------- */
  var pendingImages = [];
  function compressImage(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () {
        var img = new Image();
        img.onload = function () {
          var scale = Math.min(1, 1280 / Math.max(img.width, img.height));
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          var url = c.toDataURL("image/jpeg", 0.82);
          res({ mimeType: "image/jpeg", data: url.split(",")[1] || "" });
        };
        img.onerror = rej; img.src = String(r.result);
      };
      r.onerror = rej; r.readAsDataURL(file);
    });
  }

  /* ---------- usage / feedback / failures (local) ---------- */
  function logUsage(entry) {
    var log = lsGet("hiwar.usage", []); log.push(entry); lsSet("hiwar.usage", log.slice(-500));
  }

  /* ---------- fetch wrapper: mode+docs+images, cache, retry, plan limit ---------- */
  var innerFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (url.indexOf("/api/chat") === -1 || !init || typeof init.body !== "string") return innerFetch(input, init);
    var body;
    try { body = JSON.parse(init.body); } catch (e) { return innerFetch(input, init); }
    var messages = Array.isArray(body) ? body : body.messages;
    if (!Array.isArray(messages)) return innerFetch(input, init);
    // plan limit (local logic only; no real payment)
    var plan = localStorage.getItem("hiwar.plan") || "free";
    var today = new Date().toISOString().slice(0, 10);
    var usage = lsGet("hiwar.usage", []).filter(function (u) { return u.day === today; });
    var limit = plan === "pro" ? 500 : 50;
    if (usage.length >= limit) {
      return new Response(JSON.stringify({ error: { message: "وصلت إلى حد الخطة " + (plan === "pro" ? "المدفوعة" : "المجانية") + " اليوم (" + limit + ")." } }),
        { status: 429, headers: { "Content-Type": "application/json" } });
    }
    var lastUser = messages.filter(function (m) { return m.role === "user"; }).pop();
    if (pendingImages.length && lastUser) { lastUser.images = pendingImages.slice(0, 4); pendingImages = []; updateAttachLabel(); }
    var payload = Array.isArray(body) ? { messages: messages } : body;
    payload.mode = mode;
    var ctx = retrieve(lastUser ? lastUser.content : "");
    if (ctx) payload.documentContext = ctx;
    var bodyStr = JSON.stringify(payload);
    // cache identical requests for 10 minutes
    var cacheKey = "hiwar.cache." + bodyStr.length + "." + bodyStr.split("").reduce(function (a, c) { return ((a << 5) - a + c.charCodeAt(0)) | 0; }, 0);
    var cached = lsGet(cacheKey, null);
    if (cached && Date.now() - cached.at < 600000 && !lastUser.images) {
      logUsage({ day: today, at: Date.now(), cached: true, chars: cached.text.length });
      return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: cached.text } }] }),
        { status: 200, headers: { "Content-Type": "application/json" } });
    }
    var started = Date.now(), res, attempt = 0;
    while (true) {
      try {
        res = await innerFetch(input, Object.assign({}, init, { body: bodyStr }));
        if (res.status < 500 || attempt >= 1) break;
      } catch (e) {
        if (attempt >= 1 || (init.signal && init.signal.aborted)) throw e;
      }
      attempt++; await new Promise(function (r) { setTimeout(r, 800); });
    }
    var clone = res.clone();
    clone.json().then(function (data) {
      var text = data && data.choices && data.choices[0] && data.choices[0].message.content || "";
      if (res.ok && text) {
        lsSet(cacheKey, { at: Date.now(), text: text });
        logUsage({ day: today, at: Date.now(), ms: Date.now() - started, chars: text.length, mode: mode, estTokens: Math.ceil((bodyStr.length + text.length) / 4) });
      } else if (!res.ok) {
        var fails = lsGet("hiwar.failures", []);
        fails.push({ at: Date.now(), q: lastUser ? String(lastUser.content).slice(0, 300) : "", status: res.status });
        lsSet("hiwar.failures", fails.slice(-100));
      }
    }).catch(function () {});
    return res;
  };

  /* ---------- UI ---------- */
  function btn(label, title, fn) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "round-btn feat-btn"; b.textContent = label; b.title = title || label;
    b.addEventListener("click", fn); return b;
  }
  var attachLabel;
  function updateAttachLabel() { if (attachLabel) attachLabel.textContent = pendingImages.length ? "🖼×" + pendingImages.length : "🖼+"; }

  function modal(title, html) {
    var back = document.createElement("div"); back.className = "feat-modal-back";
    back.innerHTML = '<div class="feat-modal" role="dialog" aria-modal="true"><div class="feat-modal-head"><strong>' + esc(title) +
      '</strong><button type="button" class="round-btn" aria-label="Close">×</button></div><div class="feat-modal-body">' + html + "</div></div>";
    back.querySelector("button").addEventListener("click", function () { back.remove(); });
    back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
    document.body.appendChild(back);
    return back;
  }
  function download(name, content, type) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: type || "text/plain;charset=utf-8" }));
    a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function buildUI() {
    var top = document.querySelector(".top-actions");
    var tools = document.querySelector(".composer-tools");
    if (!top || !tools) return;

    var sel = document.createElement("select");
    sel.className = "round-btn feat-mode"; sel.title = "الوضع / Mode"; sel.setAttribute("aria-label", "Mode");
    MODES.forEach(function (m) { var o = document.createElement("option"); o.value = m[0]; o.textContent = m[1]; sel.appendChild(o); });
    sel.value = mode;
    sel.addEventListener("change", function () { mode = sel.value; localStorage.setItem("hiwar.mode", mode); toast("الوضع: " + sel.options[sel.selectedIndex].textContent); });
    top.insertBefore(sel, top.firstChild);

    // file attach (PDF/Word/Excel/text) + multi-image
    var fileInput = document.createElement("input");
    fileInput.type = "file"; fileInput.hidden = true;
    fileInput.accept = ".pdf,.docx,.xlsx,.xls,.txt,.md,.csv,.json";
    document.body.appendChild(fileInput);
    var docBtn = btn(docName ? "📄✓" : "📄", "إرفاق ملف PDF/Word/Excel", function () { fileInput.click(); });
    fileInput.addEventListener("change", async function () {
      var f = fileInput.files && fileInput.files[0]; if (!f) return;
      if (f.size > 15 * 1024 * 1024) { toast("الملف أكبر من 15MB."); return; }
      toast("جارٍ قراءة الملف…");
      try {
        var text = await extractFile(f);
        if (!text.trim()) throw new Error("empty");
        docChunks = chunkText(f.name, text); docName = f.name;
        lsSet("hiwar.doc.chunks", docChunks); localStorage.setItem("hiwar.doc.name", docName);
        docBtn.textContent = "📄✓";
        toast("تمت قراءة «" + f.name + "» (" + docChunks.length + " مقطع). اسأل عنه الآن.");
      } catch (e) { toast("تعذرت قراءة الملف. الصيغ المدعومة: PDF وWord وExcel ونص."); }
      fileInput.value = "";
    });
    tools.insertBefore(docBtn, tools.firstChild);

    var imgInput = document.createElement("input");
    imgInput.type = "file"; imgInput.hidden = true; imgInput.multiple = true;
    imgInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    document.body.appendChild(imgInput);
    attachLabel = btn("🖼+", "صور متعددة للمقارنة/OCR", function () { imgInput.click(); });
    imgInput.addEventListener("change", async function () {
      var files = Array.prototype.slice.call(imgInput.files || []).slice(0, 4);
      pendingImages = [];
      for (var i = 0; i < files.length; i++) {
        if (files[i].size > 4 * 1024 * 1024) { toast("صورة أكبر من 4MB تم تخطيها."); continue; }
        try { pendingImages.push(await compressImage(files[i])); } catch (e) {}
      }
      updateAttachLabel();
      if (pendingImages.length) toast(pendingImages.length + " صورة جاهزة. اكتب سؤالك (مقارنة/OCR) وأرسل.");
      imgInput.value = "";
    });
    tools.insertBefore(attachLabel, tools.firstChild);

    // image generation (optional; needs server key/model)
    tools.insertBefore(btn("🎨", "توليد صورة", async function () {
      var prompt = window.prompt("وصف الصورة:");
      if (!prompt) return;
      toast("جارٍ توليد الصورة…");
      try {
        var r = await innerFetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: prompt }) });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok || !d.image) throw new Error(d.error && d.error.message || "unavailable");
        var m = modal("الصورة المولّدة", '<img alt="" style="max-width:100%;border-radius:12px" src="data:' + esc(d.mimeType || "image/png") + ";base64," + d.image + '">');
        void m;
      } catch (e) { toast("توليد الصور غير مفعّل: يحتاج مفتاح/نموذج صور في الخادم (IMAGE_MODEL)."); }
    }), tools.firstChild);

    // share / export / canvas / dashboard in sidebar foot
    var foot = document.querySelector(".history-foot");
    if (foot) {
      var row = document.createElement("div"); row.className = "feat-row";
      row.appendChild(btn("🔗 مشاركة", "نسخ رابط المحادثة", function () {
        var c = currentChat(); if (!c || !c.messages.length) { toast("لا محادثة للمشاركة."); return; }
        var data = btoa(unescape(encodeURIComponent(JSON.stringify({ title: c.title, messages: c.messages.map(function (m) { return { role: m.role, content: m.content }; }) }))));
        if (data.length > 60000) { toast("المحادثة طويلة جداً لرابط؛ صدّرها نصاً بدل ذلك."); return; }
        var link = location.origin + location.pathname + "#share=" + data;
        (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(
          function () { toast("تم نسخ رابط المشاركة."); }, function () { window.prompt("رابط المشاركة:", link); });
      }));
      row.appendChild(btn("⬇ تصدير", "تصدير نص/PDF", function () {
        var c = currentChat(); if (!c) return;
        var m = modal("تصدير المحادثة", '<div class="feat-row"><button class="round-btn" id="expTxt">نص .txt</button><button class="round-btn" id="expPdf">PDF (طباعة)</button></div>');
        m.querySelector("#expTxt").addEventListener("click", function () { download("hiwar-chat.txt", chatText(c)); });
        m.querySelector("#expPdf").addEventListener("click", function () {
          var w = window.open("", "_blank");
          w.document.write('<html dir="rtl"><head><meta charset="utf-8"><title>حوار</title><style>body{font-family:sans-serif;line-height:1.8;padding:32px;white-space:pre-wrap}</style></head><body>' + esc(chatText(c)) + "</body></html>");
          w.document.close(); w.focus(); w.print();
        });
      }));
      row.appendChild(btn("📝 Canvas", "مساحة عمل", function () {
        var m = modal("Canvas — مساحة عمل", '<textarea id="canvasText" rows="14" dir="auto" style="width:100%"></textarea><div class="feat-row"><button class="round-btn" id="canvasDl">تنزيل</button><button class="round-btn" id="canvasSend">إرسال لحوار</button></div>');
        var ta = m.querySelector("#canvasText");
        ta.value = localStorage.getItem("hiwar.canvas") || "";
        ta.addEventListener("input", function () { localStorage.setItem("hiwar.canvas", ta.value); });
        m.querySelector("#canvasDl").addEventListener("click", function () { download("canvas.txt", ta.value); });
        m.querySelector("#canvasSend").addEventListener("click", function () {
          var input = $("input"); input.value = ta.value; input.dispatchEvent(new Event("input")); m.remove(); input.focus();
        });
      }));
      row.appendChild(btn("📊 لوحة", "إحصاءات محلية", function () {
        var s = lsGet("hiwar.v1", {}), usage = lsGet("hiwar.usage", []), fb = lsGet("hiwar.feedback", []), fails = lsGet("hiwar.failures", []);
        var up = fb.filter(function (f) { return f.v > 0; }).length, down = fb.filter(function (f) { return f.v < 0; }).length;
        var tokens = usage.reduce(function (a, u) { return a + (u.estTokens || 0); }, 0);
        var plan = localStorage.getItem("hiwar.plan") || "free";
        var m = modal("لوحة التحكم (محلية)", "<p>المحادثات: " + (s.chats || []).length + "<br>طلبات مسجلة: " + usage.length +
          "<br>رموز تقديرية: " + tokens + "<br>تقييمات: 👍 " + up + " / 👎 " + down +
          "<br>أسئلة فاشلة: " + fails.length + "<br>الخطة الحالية: " + (plan === "pro" ? "مدفوعة (تجريبية محلياً)" : "مجانية") + "</p>" +
          '<div class="feat-row"><button class="round-btn" id="planToggle">تبديل الخطة (دون دفع حقيقي)</button></div>' +
          (fails.length ? "<p>آخر فشل: " + esc(fails[fails.length - 1].q) + "</p>" : ""));
        m.querySelector("#planToggle").addEventListener("click", function () {
          localStorage.setItem("hiwar.plan", plan === "pro" ? "free" : "pro"); m.remove(); toast("تم تبديل الخطة محلياً.");
        });
      }));
      foot.appendChild(row);
    }

    // feedback + read-aloud on assistant messages
    var stream = $("stream");
    if (stream) {
      var obs = new MutationObserver(function () {
        stream.querySelectorAll(".msg.assistant .actions").forEach(function (bar) {
          if (bar.dataset.feat) return; bar.dataset.feat = "1";
          var body = bar.closest(".col").querySelector(".body");
          [["👍", 1], ["👎", -1]].forEach(function (pair) {
            var b = document.createElement("button"); b.type = "button"; b.className = "act"; b.textContent = pair[0];
            b.addEventListener("click", function () {
              var fb = lsGet("hiwar.feedback", []);
              fb.push({ at: Date.now(), v: pair[1], text: body.textContent.slice(0, 300) });
              lsSet("hiwar.feedback", fb.slice(-500)); toast("شكراً على التقييم.");
            });
            bar.appendChild(b);
          });
          var speak = document.createElement("button"); speak.type = "button"; speak.className = "act"; speak.textContent = "🔊";
          speak.title = "قراءة الرد";
          speak.addEventListener("click", function () {
            if (!window.speechSynthesis) { toast("القراءة الصوتية غير مدعومة هنا."); return; }
            speechSynthesis.cancel();
            var u = new SpeechSynthesisUtterance(body.textContent.slice(0, 1200));
            u.lang = /[\u0600-\u06FF]/.test(body.textContent) ? "ar-DZ" : "en-US";
            speechSynthesis.speak(u);
          });
          bar.appendChild(speak);
        });
      });
      obs.observe(stream, { childList: true, subtree: true });
    }

    // shared conversation import
    if (location.hash.indexOf("#share=") === 0) {
      try {
        var shared = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(7)))));
        var s2 = lsGet("hiwar.v1", { chats: [] });
        var c2 = { id: Date.now().toString(36), title: shared.title || "محادثة مشتركة", messages: shared.messages || [], updated: Date.now() };
        s2.chats = s2.chats || []; s2.chats.push(c2); s2.activeId = c2.id; lsSet("hiwar.v1", s2);
        history.replaceState(null, "", location.pathname);
        toast("تم استيراد المحادثة المشتركة.");
        setTimeout(function () { location.reload(); }, 600);
      } catch (e) {}
    }

    // onboarding (3 steps, once)
    if (!localStorage.getItem("hiwar.onboarded")) {
      var steps = [
        ["مرحباً بك في حوار", "مساعد عربي يفهم الدارجة، يبحث بمصادر، ويتذكر تفضيلاتك في حسابك."],
        ["ملفات وصور", "أرفق PDF أو Word أو Excel واسأل عنه، أو صوراً متعددة للمقارنة واستخراج النص العربي."],
        ["أوضاع ومساحة عمل", "اختر وضعاً (مدرّس، مبرمج، جزائري…)، وشارك أو صدّر محادثاتك، وحرّر في Canvas."]
      ];
      var i = 0;
      var m = modal(steps[0][0], "<p id='obText'>" + esc(steps[0][1]) + '</p><div class="feat-row"><button class="round-btn" id="obNext">التالي</button></div>');
      m.querySelector("#obNext").addEventListener("click", function () {
        i++;
        if (i >= steps.length) { localStorage.setItem("hiwar.onboarded", "1"); m.remove(); return; }
        m.querySelector("strong").textContent = steps[i][0];
        m.querySelector("#obText").textContent = steps[i][1];
        if (i === steps.length - 1) this.textContent = "ابدأ";
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buildUI);
  else buildUI();
})();
