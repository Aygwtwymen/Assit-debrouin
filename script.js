/* Hiwar: Markdown renderer + chat app in one file. */

/* ===== AI CONNECTION =====
   All visitors use the server proxy. The provider key exists only in the
   backend environment and is never sent to the browser.
*/
var LOGO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='18' fill='%23081710'/%3E%3Cpath d='M18 22a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H31l-9 8v-8a6 6 0 0 1-4-5.6z' fill='%2359ed9b'/%3E%3Ccircle cx='26' cy='28' r='2.3' fill='%23081710'/%3E%3Ccircle cx='32' cy='28' r='2.3' fill='%23081710'/%3E%3Ccircle cx='38' cy='28' r='2.3' fill='%23081710'/%3E%3C/svg%3E";
document.querySelectorAll(".logo").forEach(function (i) { i.src = LOGO; });

/* ---------- Markdown (HTML is escaped first, so output is safe) ---------- */
/* Tiny, safe Markdown renderer. HTML is escaped first, so model output can't inject markup. */
(function () {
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

  window.renderMarkdown = function (text, copyLabel) {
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
})();

/* ---------- Chat app ---------- */
(function () {
  "use strict";

  var STORE = "hiwar.v1";

  var I18N = {
    en: {
      newChat: "New chat", theme: "Theme", greeting: "Where would you like to begin?",
      eyebrow: "A SPACE TO THINK, CREATE & EXPLORE", heroSub: "A thoughtful conversation starts with a question.",
      historyLabel: "YOUR SPACE", history: "History", recent: "Recent conversations",
      privateNote: "Your conversations stay in this browser.", composerHint: "Ask anything. Explore freely.", toSend: "to send",
      placeholder: "Message Hiwar...", disclaimer: "Hiwar can make mistakes. Check important information.",
      copy: "Copy", copied: "Copied", regenerate: "Try again", untitled: "New chat",
      voiceInput: "Voice input", stopVoice: "Stop listening", speak: "Read aloud", stopSpeaking: "Stop speaking", voiceModeStart: "Start voice conversation", voiceModeStop: "End voice conversation", voiceUnsupported: "Voice input is not supported in this browser. Try Chrome or Edge.", voiceDenied: "Microphone access was blocked. Allow microphone access in your browser.",
      del: "Delete chat", menu: "Menu", close: "Close", send: "Send", stop: "Stop",
      errGeneric: "Something went wrong. Please try again.",
      errNetwork: "Can't reach the server. Check that it is running.",
      confirmDel: "Delete this chat?",
      suggestions: [
        "Explain how the internet works in simple words",
        "Write a short email asking for a deadline extension",
        "Give me 5 ideas for a small online business",
        "Help me learn JavaScript step by step"
      ]
    },
    ar: {
      newChat: "محادثة جديدة", theme: "المظهر", greeting: "من أين نبدأ حديثنا؟",
      eyebrow: "مساحة للتفكير والإبداع والاستكشاف", heroSub: "كل حوار جميل يبدأ بسؤال.",
      historyLabel: "مساحتك", history: "المحادثات", recent: "المحادثات الأخيرة",
      privateNote: "محادثاتك محفوظة في هذا المتصفح.", composerHint: "اسأل عمّا تريد، واستكشف بحرية.", toSend: "للإرسال",
      placeholder: "اكتب إلى حوار...", disclaimer: "قد يخطئ حوار. تحقق من المعلومات المهمة.",
      copy: "نسخ", copied: "تم النسخ", regenerate: "حاول مجددًا", untitled: "محادثة جديدة",
      voiceInput: "إدخال صوتي", stopVoice: "إيقاف الاستماع", speak: "استمع إلى الإجابة", stopSpeaking: "إيقاف القراءة", voiceModeStart: "بدء المحادثة الصوتية", voiceModeStop: "إنهاء المحادثة الصوتية", voiceUnsupported: "الإدخال الصوتي غير مدعوم في هذا المتصفح. جرّب Chrome أو Edge.", voiceDenied: "تم منع الوصول إلى الميكروفون. اسمح باستخدامه من إعدادات المتصفح.",
      del: "حذف المحادثة", menu: "القائمة", close: "إغلاق", send: "إرسال", stop: "إيقاف",
      errGeneric: "حدث خطأ ما. حاول مرة أخرى.",
      errNetwork: "تعذر الوصول إلى الخادم. تأكد أنه يعمل.",
      confirmDel: "حذف هذه المحادثة؟",
      suggestions: [
        "اشرح لي كيف يعمل الإنترنت بكلمات بسيطة",
        "اكتب رسالة قصيرة أطلب فيها تمديد الموعد النهائي",
        "أعطني 5 أفكار لمشروع تجاري صغير على الإنترنت",
        "ساعدني في تعلم جافاسكريبت خطوة بخطوة"
      ]
    }
  };

  var ICON_SEND = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  var ICON_STOP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  var ICON_COPY = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
  var ICON_REDO = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>';
  var ICON_TRASH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';

  var $ = function (id) { return document.getElementById(id); };
  var el = {
    thread: $("thread"), stream: $("stream"), chips: $("chips"), list: $("chatList"),
    input: $("input"), send: $("send"), error: $("error"), title: $("chatTitle"),
    imageInput: $("imageInput"), imageButton: $("imageButton"), imagePreview: $("imagePreview"),
    voiceModeButton: $("voiceModeButton"),
    newChat: $("newChat"), themeBtn: $("themeBtn"), langBtn: $("langBtn"),
    openSide: $("openSide"), closeSide: $("closeSide"), scrim: $("scrim")
  };

  var state = {
    chats: [],
    activeId: null,
    lang: (navigator.language || "en").toLowerCase().indexOf("ar") === 0 ? "ar" : "en",
    theme: "auto"
  };
  var phase = "idle"; // idle | waiting | revealing
  var controller = null;
  var finishReveal = null;

  // ---------- storage ----------
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE) || "{}");
      if (s && typeof s === "object") {
        if (Array.isArray(s.chats)) state.chats = s.chats;
        if (s.activeId) state.activeId = s.activeId;
        if (s.lang === "ar" || s.lang === "en") state.lang = s.lang;
        if (s.theme) state.theme = s.theme;
      }
    } catch (e) { /* ignore */ }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function t(key) { return I18N[state.lang][key]; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function active() {
    for (var i = 0; i < state.chats.length; i++) if (state.chats[i].id === state.activeId) return state.chats[i];
    return null;
  }

  // ---------- language & theme ----------
  function applyLang() {
    var html = document.documentElement;
    html.lang = state.lang;
    html.dir = state.lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (n) { n.placeholder = t(n.getAttribute("data-i18n-ph")); });
    document.querySelectorAll("[data-i18n-title]").forEach(function (n) {
      var v = t(n.getAttribute("data-i18n-title"));
      n.title = v; n.setAttribute("aria-label", v);
    });
    el.langBtn.textContent = state.lang === "ar" ? "English" : "العربية";
    el.send.setAttribute("aria-label", t(phase === "idle" ? "send" : "stop"));
    if (el.voiceButton) { el.voiceButton.title = t(isListening ? "stopVoice" : "voiceInput"); el.voiceButton.setAttribute("aria-label", el.voiceButton.title); }
    renderChips();
    renderSidebar();
    renderThread();
  }

  function applyTheme() {
    if (state.theme === "light" || state.theme === "dark") document.documentElement.dataset.theme = state.theme;
    else delete document.documentElement.dataset.theme;
  }
  function toggleTheme() {
    var dark = document.documentElement.dataset.theme === "dark" ||
      (!document.documentElement.dataset.theme && window.matchMedia("(prefers-color-scheme: dark)").matches);
    state.theme = dark ? "light" : "dark";
    applyTheme(); save();
  }

  // ---------- rendering ----------
  function renderChips() {
    el.chips.innerHTML = "";
    t("suggestions").forEach(function (s) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = s;
      b.addEventListener("click", function () { send(s); });
      el.chips.appendChild(b);
    });
  }

  function renderSidebar() {
    el.list.innerHTML = "";
    var chats = state.chats.slice().sort(function (a, b) { return b.updated - a.updated; });
    chats.forEach(function (c) {
      if (!c.messages.length && c.id !== state.activeId) return;
      var row = document.createElement("div");
      row.className = "chat-item" + (c.id === state.activeId ? " active" : "");
      var open = document.createElement("button");
      open.type = "button"; open.className = "chat-open";
      var mark = document.createElement("span");
      mark.className = "chat-mark"; mark.textContent = "◌";
      var title = document.createElement("span");
      title.className = "chat-title-text";
      title.textContent = c.title || t("untitled");
      open.appendChild(mark); open.appendChild(title);
      open.addEventListener("click", function () { openChat(c.id); });
      var del = document.createElement("button");
      del.type = "button"; del.className = "chat-del"; del.innerHTML = ICON_TRASH;
      del.title = t("del"); del.setAttribute("aria-label", t("del"));
      del.addEventListener("click", function () { removeChat(c.id); });
      row.appendChild(open); row.appendChild(del);
      el.list.appendChild(row);
    });
  }

  function makeAvatar() {
    var img = document.createElement("img");
    img.src = LOGO; img.alt = ""; img.width = 28; img.height = 28; img.className = "avatar";
    return img;
  }

  function addMessage(role, content, image) {
    var wrap = document.createElement("div");
    wrap.className = "msg " + role;
    var body = document.createElement("div");
    body.className = "body"; body.dir = "auto";
    if (role === "assistant") {
      var col = document.createElement("div");
      col.className = "col";
      col.appendChild(body);
      wrap.appendChild(makeAvatar());
      wrap.appendChild(col);
      body.innerHTML = window.renderMarkdown(content || "", t("copy"));
    } else {
      body.textContent = content || "";
      if (image && image.dataUrl) {
        var imageEl = document.createElement("img");
        imageEl.className = "message-image"; imageEl.src = image.dataUrl; imageEl.alt = "User attached image";
        imageEl.loading = "lazy"; body.appendChild(imageEl);
      }
      wrap.appendChild(body);
    }
    el.stream.appendChild(wrap);
    return { wrap: wrap, body: body, col: role === "assistant" ? wrap.querySelector(".col") : null };
  }

  function addActions(msgObj, content, canRegen) {
    var bar = document.createElement("div");
    bar.className = "actions";
    var copy = document.createElement("button");
    copy.type = "button"; copy.className = "act"; copy.innerHTML = ICON_COPY;
    copy.title = t("copy"); copy.setAttribute("aria-label", t("copy"));
    copy.addEventListener("click", function () {
      copyText(content, function () {
        copy.innerHTML = ICON_COPY + "<span>" + t("copied") + "</span>";
        setTimeout(function () { copy.innerHTML = ICON_COPY; }, 1500);
      });
    });
    bar.appendChild(copy);
    var speak = document.createElement("button");
    speak.type = "button"; speak.className = "act"; speak.textContent = "🔊";
    speak.title = t("speak"); speak.setAttribute("aria-label", t("speak"));
    speak.addEventListener("click", function () {
      if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
        showError(state.lang === "ar" ? "هذا المتصفح لا يدعم قراءة الردود صوتياً." : "This browser does not support read-aloud.");
        return;
      }
      var synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
        speak.title = t("speak"); speak.setAttribute("aria-label", t("speak"));
        return;
      }
      var utterance = new SpeechSynthesisUtterance(content);
      var language = state.lang === "ar" ? "ar" : "en";
      var voices = synth.getVoices ? synth.getVoices() : [];
      var voice = voices.find(function (item) {
        return (item.lang || "").toLowerCase().replace("_", "-").indexOf(language) === 0;
      });
      if (voice) utterance.voice = voice;
      utterance.lang = voice ? voice.lang : (state.lang === "ar" ? "ar" : "en-US");
      utterance.rate = 0.96;
      utterance.onend = function () { speak.title = t("speak"); speak.setAttribute("aria-label", t("speak")); };
      utterance.onerror = function (event) {
        console.warn("Hiwar read-aloud error:", event && event.error);
        showError(state.lang === "ar" ? "المتصفح لم يتمكن من تشغيل القراءة الصوتية. تحقق من إعدادات الصوت والأصوات المثبتة في Windows." : "The browser could not play speech. Check Windows audio settings and installed voices.");
        speak.title = t("speak"); speak.setAttribute("aria-label", t("speak"));
      };
      synth.cancel();
      synth.resume();
      speak.title = t("stopSpeaking"); speak.setAttribute("aria-label", t("stopSpeaking"));
      setTimeout(function () {
        try { synth.resume(); synth.speak(utterance); }
        catch (err) {
          console.warn("Hiwar read-aloud failed:", err);
          showError(state.lang === "ar" ? "تعذر تشغيل القراءة الصوتية." : "Read-aloud could not start.");
          speak.title = t("speak"); speak.setAttribute("aria-label", t("speak"));
        }
      }, 120);
    });
    bar.appendChild(speak);
    if (canRegen) {
      var re = document.createElement("button");
      re.type = "button"; re.className = "act"; re.innerHTML = ICON_REDO;
      re.title = t("regenerate"); re.setAttribute("aria-label", t("regenerate"));
      re.addEventListener("click", regenerate);
      bar.appendChild(re);
    }
    msgObj.col.appendChild(bar);
  }

  function renderThread() {
    var chat = active();
    el.stream.innerHTML = "";
    var msgs = chat ? chat.messages : [];
    el.thread.classList.toggle("is-empty", msgs.length === 0);
    el.thread.classList.toggle("has-messages", msgs.length > 0);
    el.title.textContent = chat && chat.title ? chat.title : "";
    msgs.forEach(function (m, i) {
      var o = addMessage(m.role, m.content, m.image);
      if (m.role === "assistant") addActions(o, m.content, i === msgs.length - 1);
    });
    scrollDown(true);
  }

  function scrollDown(instant) {
    if (instant) el.thread.style.scrollBehavior = "auto";
    el.thread.scrollTop = el.thread.scrollHeight;
    if (instant) el.thread.style.scrollBehavior = "";
  }

  function setPhase(p) {
    phase = p;
    el.send.innerHTML = p === "idle" ? ICON_SEND : ICON_STOP;
    el.send.setAttribute("aria-label", t(p === "idle" ? "send" : "stop"));
    el.send.disabled = p === "idle" && !el.input.value.trim() && !pendingImage;
  }

  function showError(msg) {
    el.error.textContent = msg || "";
    el.error.hidden = !msg;
  }

  function copyText(text, done) {
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
      ta.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  // ---------- chats ----------
  function newChat() {
    var cur = active();
    if (cur && cur.messages.length === 0) { closeSide(); el.input.focus(); return; }
    var c = { id: uid(), title: "", messages: [], updated: Date.now() };
    state.chats.push(c);
    state.activeId = c.id;
    save(); renderSidebar(); renderThread(); closeSide(); el.input.focus();
  }

  function openChat(id) {
    if (phase !== "idle") stop();
    state.activeId = id; save();
    showError(""); renderSidebar(); renderThread(); closeSide();
  }

  function removeChat(id) {
    if (!window.confirm(t("confirmDel"))) return;
    if (phase !== "idle" && id === state.activeId) stop();
    state.chats = state.chats.filter(function (c) { return c.id !== id; });
    if (state.activeId === id) {
      state.activeId = null;
      if (state.chats.length) state.activeId = state.chats.slice().sort(function (a, b) { return b.updated - a.updated; })[0].id;
    }
    if (!state.activeId) { newChat(); return; }
    save(); renderSidebar(); renderThread();
  }

  // ---------- sending ----------
  function reveal(body, text) {
    return new Promise(function (resolve) {
      var i = 0, timer = null, done = false;
      var total = text.length;
      function finish() {
        if (done) return;
        done = true; clearTimeout(timer);
        body.innerHTML = window.renderMarkdown(text, t("copy"));
        finishReveal = null; resolve();
      }
      function step() {
        i = Math.min(total, i + Math.max(2, Math.ceil(total / 200)));
        body.innerHTML = window.renderMarkdown(text.slice(0, i), t("copy"));
        el.thread.scrollTop = el.thread.scrollHeight;
        if (i >= total) finish(); else timer = setTimeout(step, 16);
      }
      finishReveal = finish;
      step();
    });
  }

  function typingEl() {
    var o = addMessage("assistant", "");
    o.body.innerHTML = '<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>';
    scrollDown(false);
    return o.wrap;
  }

  function stop() {
    if (phase === "waiting" && controller) controller.abort();
    else if (phase === "revealing" && finishReveal) finishReveal();
  }

  function regenerate() {
    var chat = active();
    if (!chat || phase !== "idle" || !chat.messages.length) return;
    if (chat.messages[chat.messages.length - 1].role === "assistant") chat.messages.pop();
    save();
    renderThread();
    request(chat);
  }

  var pendingImage = null;
  function updateImagePreview() {
    if (!el.imagePreview) return;
    el.imagePreview.innerHTML = "";
    if (!pendingImage) { el.imagePreview.hidden = true; return; }
    el.imagePreview.hidden = false;
    var img = document.createElement("img"); img.src = pendingImage.dataUrl; img.alt = "Selected image";
    var remove = document.createElement("button"); remove.type = "button"; remove.className = "remove-image"; remove.textContent = "×"; remove.setAttribute("aria-label", "Remove image");
    remove.addEventListener("click", function () { pendingImage = null; if (el.imageInput) el.imageInput.value = ""; updateImagePreview(); });
    el.imagePreview.appendChild(img); el.imagePreview.appendChild(remove);
    if (phase === "idle" && el.send) el.send.disabled = false;
  }

  function send(text) {
    text = (text || "").trim();
    if ((!text && !pendingImage) || phase !== "idle") return;
    var chat = active();
    if (!chat) { newChat(); chat = active(); }
    showError("");
    var imageForMessage = pendingImage;
    chat.messages.push({ role: "user", content: text, ...(imageForMessage ? { image: imageForMessage } : {}) });
    pendingImage = null; updateImagePreview();
    if (!chat.title) chat.title = (text || "Image").length > 40 ? text.slice(0, 40) + "…" : (text || "Image");
    chat.updated = Date.now();
    save();
    el.input.value = ""; autosize();
    renderSidebar(); renderThread();
    request(chat, text);
  }

  function request(chat, restoreText) {
    setPhase("waiting");
    var typing = typingEl();
    controller = new AbortController();
    var payload = chat.messages.slice(-30).map(function (m) { return { role: m.role, content: m.content || "", ...(m.image ? { image: { mimeType: m.image.mimeType, data: m.image.data } } : {}) }; });

    // All visitors use the protected server endpoint; provider credentials never enter the browser.
    var url = "/api/chat";
    var headers = { "Content-Type": "application/json" };
    var body = JSON.stringify(payload);

    fetch(url, { method: "POST", headers: headers, body: body, signal: controller.signal }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) { return { res: res, data: data }; });
    }).then(function (r) {
      if (!r.res.ok) {
        var msg = r.data && r.data.error && (r.data.error.message || r.data.error);
        throw new Error(typeof msg === "string" ? msg : t("errGeneric"));
      }
      var reply = r.data.choices && r.data.choices[0] && r.data.choices[0].message && r.data.choices[0].message.content;
      if (!reply) throw new Error(t("errGeneric"));
      typing.remove();
      var o = addMessage("assistant", "");
      setPhase("revealing");
      return reveal(o.body, reply).then(function () {
        chat.messages.push({ role: "assistant", content: reply });
        chat.updated = Date.now();
        save();
        renderThread();
        pendingVoiceReply = reply;
      });
    }).catch(function (err) {
      typing.remove();
      if (err.name === "AbortError") return;
      var msg = err instanceof TypeError ? t("errNetwork") : err.message;
      showError(msg);
      if (restoreText && chat.messages.length && chat.messages[chat.messages.length - 1].role === "user") {
        chat.messages.pop();
        if (!chat.messages.length) chat.title = "";
        save(); renderSidebar(); renderThread();
        el.input.value = restoreText; autosize();
      }
    }).then(function () {
      controller = null;
      setPhase("idle");
      if (voiceMode && pendingVoiceReply) {
        var spokenReply = pendingVoiceReply;
        pendingVoiceReply = "";
        speakVoiceReply(spokenReply);
      } else if (voiceMode) {
        voiceRestartTimer = setTimeout(startVoiceRecognition, 500);
      }
      el.input.focus();
    });
  }

  // ---------- sidebar (mobile) ----------
  function openSide() { document.body.classList.add("side-open"); }
  function closeSide() { document.body.classList.remove("side-open"); }

  // ---------- composer ----------
  function autosize() {
    el.input.style.height = "auto";
    el.input.style.height = Math.min(el.input.scrollHeight, 200) + "px";
    if (phase === "idle") el.send.disabled = !el.input.value.trim() && !pendingImage;
  }

  var recognition = null;
  var isListening = false;
  var voiceMode = false;
  var pendingVoiceReply = "";
  var voiceRestartTimer = null;
  function setListening(value) {
    isListening = value;
    if (el.voiceModeButton) {
      el.voiceModeButton.classList.toggle("is-listening", value);
      el.voiceModeButton.textContent = value ? "●" : (voiceMode ? "◉" : "◯");
      el.voiceModeButton.title = t(value ? "stopVoice" : (voiceMode ? "voiceModeStop" : "voiceModeStart"));
      el.voiceModeButton.setAttribute("aria-label", el.voiceModeButton.title);
    }
  }
  function setVoiceMode(value) {
    voiceMode = value;
    if (!value) {
      if (voiceRestartTimer) clearTimeout(voiceRestartTimer);
      voiceRestartTimer = null;
      if (recognition) { try { recognition.stop(); } catch (e) {} }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
    if (el.voiceModeButton) {
      el.voiceModeButton.classList.toggle("is-active", value);
      el.voiceModeButton.textContent = value ? "◉" : "◯";
      el.voiceModeButton.title = t(value ? "voiceModeStop" : "voiceModeStart");
      el.voiceModeButton.setAttribute("aria-label", el.voiceModeButton.title);
    }
    if (value) startVoiceRecognition();
    else setListening(false);
  }
  function startVoiceRecognition() {
    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!voiceMode || phase !== "idle" || isListening || (window.speechSynthesis && window.speechSynthesis.speaking)) return;
    if (!SpeechRecognition) { setVoiceMode(false); showError(t("voiceUnsupported")); return; }
    if (voiceRestartTimer) clearTimeout(voiceRestartTimer);
    recognition = new SpeechRecognition();
    recognition.lang = state.lang === "ar" ? "ar-DZ" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    var finalTranscript = "";
    recognition.onstart = function () { setListening(true); };
    recognition.onresult = function (event) {
      var interim = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript + " ";
        else interim += event.results[i][0].transcript;
      }
      if (finalTranscript || interim) {
        el.input.value = (finalTranscript + interim).trim();
        autosize();
      }
      if (finalTranscript.trim()) {
        var message = finalTranscript.trim();
        try { recognition.stop(); } catch (e) {}
        el.input.value = "";
        autosize();
        send(message);
      }
    };
    recognition.onerror = function (event) {
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceMode(false);
        showError(t("voiceDenied"));
      } else if (event.error !== "no-speech" && event.error !== "aborted") showError(t("errGeneric"));
    };
    recognition.onend = function () {
      setListening(false);
      recognition = null;
      if (voiceMode && phase === "idle" && !(window.speechSynthesis && window.speechSynthesis.speaking)) {
        voiceRestartTimer = setTimeout(startVoiceRecognition, 450);
      }
    };
    try { recognition.start(); }
    catch (err) {
      setListening(false);
      if (voiceMode) voiceRestartTimer = setTimeout(startVoiceRecognition, 900);
    }
  }
  function speakVoiceReply(text) {
    if (!voiceMode) return;
    if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
      showError(state.lang === "ar" ? "متصفحك لا يدعم إخراج الصوت. جرّب Chrome أو Edge." : "Your browser does not support speech output. Try Chrome or Edge.");
      if (voiceMode) voiceRestartTimer = setTimeout(startVoiceRecognition, 900);
      return;
    }

    var synth = window.speechSynthesis;
    synth.cancel();
    synth.resume();

    var utterance = new SpeechSynthesisUtterance(text);
    var wantedLang = state.lang === "ar" ? "ar" : "en";
    var voices = synth.getVoices ? synth.getVoices() : [];
    var selectedVoice = voices.find(function (voice) {
      return (voice.lang || "").toLowerCase().replace("_", "-").indexOf(wantedLang) === 0;
    });
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.lang = selectedVoice ? selectedVoice.lang : (state.lang === "ar" ? "ar" : "en-US");
    utterance.rate = 0.96;
    utterance.pitch = 1;
    var finished = false;
    function resumeListening(delay) {
      if (finished) return;
      finished = true;
      if (voiceMode) voiceRestartTimer = setTimeout(startVoiceRecognition, delay);
    }
    utterance.onend = function () { resumeListening(350); };
    utterance.onerror = function (event) {
      console.warn("Hiwar speech output error:", event && event.error);
      showError(state.lang === "ar" ? "تعذر تشغيل الرد الصوتي. تحقق من صوت المتصفح ثم أعد المحاولة." : "Could not play the voice reply. Check your browser audio settings and try again.");
      resumeListening(900);
    };
    utterance.onstart = function () {
      if (voiceRestartTimer) clearTimeout(voiceRestartTimer);
      voiceRestartTimer = null;
    };

    // Some Chromium builds need a short pause after cancel() before a new utterance.
    setTimeout(function () {
      if (!voiceMode) return;
      try {
        synth.resume();
        synth.speak(utterance);
      } catch (err) {
        console.warn("Hiwar speech output failed:", err);
        showError(state.lang === "ar" ? "تعذر تشغيل الرد الصوتي في هذا المتصفح." : "Voice playback failed in this browser.");
        resumeListening(900);
      }
    }, 120);
  }

  function bind() {
    if (el.voiceModeButton) el.voiceModeButton.addEventListener("click", function () {
      showError("");
      setVoiceMode(!voiceMode);
    });
    if (el.imageButton && el.imageInput) {
      el.imageButton.addEventListener("click", function () { el.imageInput.click(); });
      el.imageInput.addEventListener("change", function () {
        var file = el.imageInput.files && el.imageInput.files[0];
        if (!file) return;
        if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type) || file.size > 2 * 1024 * 1024) {
          showError("اختر صورة PNG أو JPG أو WEBP أو GIF بحجم لا يتجاوز 2MB."); el.imageInput.value = ""; return;
        }
        var reader = new FileReader();
        reader.onload = function () { pendingImage = { mimeType: file.type, dataUrl: String(reader.result), data: String(reader.result).split(",")[1] || "" }; showError(""); updateImagePreview(); };
        reader.onerror = function () { showError("تعذرت قراءة الصورة. حاول مجدداً."); };
        reader.readAsDataURL(file);
      });
    }
    el.send.addEventListener("click", function () {
      if (phase === "idle") send(el.input.value); else stop();
    });
    el.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (phase === "idle") send(el.input.value);
      }
    });
    el.input.addEventListener("input", autosize);
    el.newChat.addEventListener("click", newChat);
    el.themeBtn.addEventListener("click", toggleTheme);
    el.langBtn.addEventListener("click", function () {
      state.lang = state.lang === "ar" ? "en" : "ar";
      save(); applyLang();
    });
    el.openSide.addEventListener("click", openSide);
    el.closeSide.addEventListener("click", closeSide);
    el.scrim.addEventListener("click", closeSide);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSide(); });
    el.stream.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest(".copy-code");
      if (!btn) return;
      var code = btn.closest(".code").querySelector("code").textContent;
      copyText(code, function () {
        var old = btn.textContent;
        btn.textContent = t("copied");
        setTimeout(function () { btn.textContent = old; }, 1500);
      });
    });
  }

  // ---------- first-run key setup ----------
  // Public website: visitors never enter provider API keys.
  // The site owner's Gemini key is configured only in Vercel Environment Variables.
  var setupForm = $("setup");
  if (setupForm) setupForm.hidden = true;

  // ---------- init ----------
  load();
  applyTheme();
  if (!active()) {
    state.chats = state.chats.filter(function (c) { return c.messages && c.messages.length; });
    var c = { id: uid(), title: "", messages: [], updated: Date.now() };
    state.chats.push(c);
    state.activeId = c.id;
  }
  bind();
  setPhase("idle");
  applyLang();
  save();
})();
