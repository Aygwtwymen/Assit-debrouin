/* Hiwar project workspace: authenticated, user-owned project memory. */
(function () {
  "use strict";
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function token() {
    try {
      var s = JSON.parse(localStorage.getItem("hiwar.auth.v1") || "null");
      return s && typeof s.access_token === "string" ? s.access_token : "";
    } catch (e) { return ""; }
  }
  function api(method, data) {
    var payload = Object.assign({}, data || {}, { accessToken: token() });
    return fetch("/api/projects", {
      method: method,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token() },
      body: method === "GET" ? undefined : JSON.stringify(payload),
      cache: "no-store"
    }).then(function (r) {
      return r.json().then(function (body) {
        if (!r.ok) throw new Error(body.error || "تعذر تنفيذ الطلب.");
        return body;
      });
    });
  }
  function init() {
    var head = document.querySelector(".history-head");
    if (!head || document.getElementById("hiwarProjectsButton")) return;
    var open = document.createElement("button");
    open.type = "button";
    open.id = "hiwarProjectsButton";
    open.className = "new-chat project-open";
    open.textContent = "مشاريعي";
    head.insertBefore(open, head.querySelector(".new-chat"));

    var overlay = document.createElement("div");
    overlay.className = "project-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<section class="project-panel" role="dialog" aria-modal="true" aria-labelledby="projectTitle">' +
        '<header class="project-panel-head"><div><span class="project-kicker">HIWAR WORKSPACE</span><h2 id="projectTitle">ذاكرة المشاريع</h2></div><button type="button" class="project-close" aria-label="إغلاق">×</button></header>' +
        '<p class="project-intro">احفظ هدف كل مشروع وتقدمه وخطوته التالية. سيستخدم حوار هذه المعلومات كسياق عندما تكون مرتبطة بمحادثتك.</p>' +
        '<div class="project-layout"><nav class="project-list" aria-label="قائمة المشاريع"></nav>' +
        '<form class="project-form">' +
          '<label>اسم المشروع<input name="title" maxlength="120" required placeholder="مثلاً: تطوير Hiwar"></label>' +
          '<label>الهدف<textarea name="goal" rows="2" maxlength="700" placeholder="ما النتيجة التي تريد الوصول إليها؟"></textarea></label>' +
          '<label>ملخص التقدم<textarea name="summary" rows="3" maxlength="3000" placeholder="ما الذي أنجزته حتى الآن؟"></textarea></label>' +
          '<label>الخطوة التالية<textarea name="next_step" rows="2" maxlength="700" placeholder="ما الخطوة العملية القادمة؟"></textarea></label>' +
          '<label>الحالة<select name="status"><option value="active">نشط</option><option value="paused">متوقف مؤقتاً</option><option value="completed">مكتمل</option></select></label>' +
          '<p class="project-message" aria-live="polite"></p>' +
          '<div class="project-actions"><button class="project-save" type="submit">حفظ المشروع</button><button class="project-new" type="button">مشروع جديد</button><button class="project-delete" type="button" hidden>حذف</button></div>' +
        '</form></div>' +
      '</section>';
    document.body.appendChild(overlay);
    var list = overlay.querySelector(".project-list");
    var form = overlay.querySelector(".project-form");
    var message = overlay.querySelector(".project-message");
    var selected = null;
    var projects = [];

    function say(text, error) { message.textContent = text || ""; message.classList.toggle("is-error", !!error); }
    function setForm(p) {
      selected = p || null;
      ["title", "goal", "summary", "next_step", "status"].forEach(function (key) {
        form.elements[key].value = p ? (p[key] || (key === "status" ? "active" : "")) : (key === "status" ? "active" : "");
      });
      form.querySelector(".project-delete").hidden = !p;
      form.querySelector(".project-save").textContent = p ? "حفظ التغييرات" : "إنشاء المشروع";
      Array.prototype.forEach.call(list.querySelectorAll("button"), function (b) {
        b.classList.toggle("is-selected", !!p && b.dataset.id === p.id);
      });
      say("");
    }
    function renderList() {
      list.innerHTML = projects.length ? projects.map(function (p) {
        return '<button type="button" data-id="' + esc(p.id) + '" class="project-item' +
          (selected && selected.id === p.id ? " is-selected" : "") + '">' +
          '<strong>' + esc(p.title) + '</strong><span>' + esc(p.status === "completed" ? "مكتمل" : p.status === "paused" ? "متوقف" : "نشط") + '</span>' +
          '<small>' + esc(p.next_step || p.goal || "لا توجد خطوة تالية بعد") + '</small></button>';
      }).join("") : '<p class="project-empty">لا توجد مشاريع محفوظة بعد. أنشئ أول مشروع.</p>';
    }
    function refresh() {
      if (!token()) { say("سجّل الدخول أولاً لحفظ المشاريع ومزامنتها مع حسابك.", true); list.innerHTML = ""; return Promise.resolve(); }
      say("جارٍ تحميل المشاريع…");
      return api("GET").then(function (data) {
        projects = data.projects || [];
        renderList();
        if (selected) setForm(projects.filter(function (p) { return p.id === selected.id; })[0] || null);
        else setForm(projects[0] || null);
      }).catch(function (e) { say(e.message, true); });
    }
    function show() {
      overlay.hidden = false;
      document.body.classList.add("project-open-state");
      refresh();
    }
    function hide() { overlay.hidden = true; document.body.classList.remove("project-open-state"); }
    open.addEventListener("click", show);
    overlay.querySelector(".project-close").addEventListener("click", hide);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) hide(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !overlay.hidden) hide(); });
    list.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-id]");
      if (!b) return;
      setForm(projects.filter(function (p) { return p.id === b.dataset.id; })[0] || null);
    });
    form.querySelector(".project-new").addEventListener("click", function () { setForm(null); form.elements.title.focus(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = {};
      ["title", "goal", "summary", "next_step", "status"].forEach(function (key) { data[key] = form.elements[key].value.trim(); });
      var method = selected ? "PATCH" : "POST";
      if (selected) data.id = selected.id;
      say("جارٍ الحفظ…");
      api(method, data).then(function (result) {
        say("تم حفظ المشروع.");
        return refresh().then(function () {
          if (result.project) setForm(projects.filter(function (p) { return p.id === result.project.id; })[0] || result.project);
        });
      }).catch(function (err) { say(err.message, true); });
    });
    form.querySelector(".project-delete").addEventListener("click", function () {
      if (!selected || !window.confirm("حذف هذا المشروع؟")) return;
      say("جارٍ الحذف…");
      api("DELETE", { id: selected.id }).then(function () {
        selected = null;
        return refresh();
      }).catch(function (e) { say(e.message, true); });
    });
    window.addEventListener("hiwar:cloud-sync", function () { if (!overlay.hidden) refresh(); });
    window.addEventListener("hiwar:auth-state", function () { if (!overlay.hidden) refresh(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
