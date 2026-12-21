/* Hiwar account, cloud conversations, and user-controlled memory.
   Uses only the Supabase publishable key in the browser; RLS protects all user data. */
(function () {
  "use strict";

  var SUPABASE_URL = "https://uvugbolmnevjkmfcjiyo.supabase.co";
  var SUPABASE_KEY = "sb_publishable_ts7TWcza7HXvfvBPWxtvdA_XPUTGwZo";
  var supabaseReady = !!(window.supabase && window.supabase.createClient);
  var authClient = supabaseReady ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" }
  }) : null;
  var AUTH_STORE = "hiwar.auth.v1";
  var MAP_STORE = "hiwar.cloud.map.v1";
  var session = null;
  var syncTimer = null;
  var syncing = false;
  var queued = false;
  var internalWrite = false;
  var profile = null;
  var OWNER_STORE = "hiwar.account.owner.v1";

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") || fallback; }
    catch (e) { return fallback; }
  }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function saveChatStore(value) {
    internalWrite = true;
    try { write("hiwar.v1", value); } finally { internalWrite = false; }
  }
  function authHeaders(token) {
    return { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + (token || SUPABASE_KEY), "Content-Type": "application/json" };
  }
  async function sb(path, options, token) {
    options = options || {};
    options.headers = Object.assign({}, authHeaders(token || (session && session.access_token)), options.headers || {});
    if (!options.signal && window.AbortSignal && AbortSignal.timeout) options.signal = AbortSignal.timeout(15000);
    var response = await fetch(SUPABASE_URL + path, options);
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var message = data.msg || data.message || data.error_description || data.error || "Request failed.";
      throw new Error(typeof message === "string" ? message : "Request failed.");
    }
    return data;
  }
  function currentLanguage() { return document.documentElement.lang === "ar" || document.documentElement.dir === "rtl"; }
  function label(ar, en) { return currentLanguage() ? ar : en; }
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : (r & 3 | 8)).toString(16);
    });
  }

  var backdrop = document.createElement("div");
  backdrop.className = "account-backdrop";
  backdrop.id = "accountBackdrop";
  backdrop.innerHTML =
    '<section class="account-panel" role="dialog" aria-modal="true" aria-labelledby="accountTitle">' +
      '<div class="account-head"><h2 id="accountTitle">Hiwar account</h2><button class="account-close" id="accountClose" type="button" aria-label="Close">×</button></div>' +
      '<div id="accountContent"></div>' +
    '</section>';
  document.body.appendChild(backdrop);
  var content = document.getElementById("accountContent");
  var accountButton = document.getElementById("accountBtn");

  var lastFocus = null;
  function openPanel() { lastFocus = document.activeElement; renderAccount(); backdrop.classList.add("open"); var f = backdrop.querySelector("button,input,textarea,select"); if (f) f.focus(); }
  function closePanel() { backdrop.classList.remove("open"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  backdrop.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var items = Array.from(backdrop.querySelectorAll("button,input,textarea,select,a[href]")).filter(function (n) { return !n.disabled && n.offsetParent !== null; });
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  accountButton.addEventListener("click", openPanel);
  document.getElementById("accountClose").addEventListener("click", closePanel);
  backdrop.addEventListener("click", function (e) { if (e.target === backdrop) closePanel(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePanel(); });

  function setMessage(message, isError) {
    var node = document.getElementById("accountMessage");
    if (!node) return;
    node.textContent = message || "";
    node.style.color = isError ? "var(--danger)" : "var(--muted)";
  }

  function renderAccount() {
    accountButton.textContent = session && session.user ? ((profile && profile.display_name) || session.user.email || label("حسابي", "Account")) : label("دخول", "Sign in");
    if (!session || !session.user) {
      document.body.classList.remove("hiwar-authenticated");
      content.innerHTML =
        '<p class="account-muted">' + label("سجّل الدخول لحفظ محادثاتك وذكرياتك على حسابك والوصول إليها من أجهزة مختلفة.", "Sign in to keep your conversations and memories with your account, across devices.") + '</p>' +
        '<form class="account-form" id="authForm">' +
          '<input id="authEmail" type="email" autocomplete="email" required maxlength="254" placeholder="' + label("البريد الإلكتروني", "Email address") + '">' +
          '<input id="authPassword" type="password" autocomplete="current-password" required minlength="8" maxlength="128" placeholder="' + label("كلمة المرور (8 أحرف على الأقل)", "Password (at least 8 characters)") + '">' +
          '<button class="account-primary" id="authSubmit" type="submit">' + label("تسجيل الدخول", "Sign in") + '</button>' +
        '</form>' +
        '<div class="account-switch"><button class="account-secondary" id="showSignup" type="button">' + label("إنشاء حساب جديد", "Create account") + '</button><button class="account-secondary" id="showSignin" type="button">' + label("لدي حساب", "I have an account") + '</button></div>' +
        '<p class="account-message" id="accountMessage" aria-live="polite"></p>';
      bindAuthForm(false);
      return;
    }

    document.body.classList.add("hiwar-authenticated");
    content.innerHTML =
      '<div class="account-user"><strong id="accountDisplayName">' + escapeHtml(profile && profile.display_name || session.user.email || "") + '</strong><button class="account-secondary" id="signOut" type="button">' + label("تسجيل الخروج", "Sign out") + '</button></div>' +
      '<div class="profile-summary"><span>' + label("اسم المساعد:", "Assistant name:") + '</span> <strong>' + escapeHtml(profile && profile.assistant_name || "حوار") + '</strong> <button class="account-secondary" id="editProfile" type="button">' + label("تعديل", "Edit") + '</button></div>' +
      '<p class="account-muted">' + label("محادثاتك المتزامنة تُحفظ في حسابك. الذكريات هنا لا تُضاف تلقائياً؛ أنت من يختار ما تحفظه ويمكنك حذفه في أي وقت.", "Your chats sync to your account. Memories are not added automatically: you choose what to save and can delete them at any time.") + '</p>' +
      '<div class="memory-section"><h3>' + label("ذاكرة حوار", "Hiwar memory") + '</h3>' +
        '<form class="memory-form" id="memoryForm">' +
          '<textarea id="memoryText" maxlength="4000" required placeholder="' + label("اكتب معلومة تريد من حوار تذكّرها...", "Add something you want Hiwar to remember...") + '"></textarea>' +
          '<select id="memoryCategory"><option value="general">' + label("عام", "General") + '</option><option value="preference">' + label("تفضيل", "Preference") + '</option><option value="interest">' + label("اهتمام", "Interest") + '</option><option value="goal">' + label("هدف", "Goal") + '</option><option value="project">' + label("مشروع", "Project") + '</option><option value="context">' + label("سياق", "Context") + '</option></select>' +
          '<button class="account-primary" type="submit">' + label("حفظ في الذاكرة", "Save memory") + '</button>' +
        '</form><div class="memory-list" id="memoryList"></div></div>' +
      '<p class="account-message" id="accountMessage" aria-live="polite"></p>';
    document.getElementById("signOut").addEventListener("click", signOut);
    document.getElementById("editProfile").addEventListener("click", function () { showOnboarding(true); });
    document.getElementById("memoryForm").addEventListener("submit", saveMemory);
    loadMemories();
  }

  function bindAuthForm(signup) {
    var form = document.getElementById("authForm");
    var submit = document.getElementById("authSubmit");
    document.getElementById("showSignup").addEventListener("click", function () {
      signup = true; submit.textContent = label("إنشاء الحساب", "Create account");
      document.getElementById("authPassword").autocomplete = "new-password";
    });
    document.getElementById("showSignin").addEventListener("click", function () {
      signup = false; submit.textContent = label("تسجيل الدخول", "Sign in");
      document.getElementById("authPassword").autocomplete = "current-password";
    });
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var email = document.getElementById("authEmail").value.trim();
      var password = document.getElementById("authPassword").value;
      submit.disabled = true; setMessage(label("جارٍ الاتصال...", "Connecting..."));
      try {
        var result = signup
          ? await authClient.auth.signUp({ email: email, password: password })
          : await authClient.auth.signInWithPassword({ email: email, password: password });
        if (result.error) throw result.error;
        if (signup && !result.data.session) {
          setMessage(label("تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيده، ثم سجّل الدخول.", "Account created. Check your email to confirm it, then sign in."));
          return;
        }
        session = result.data.session; write(AUTH_STORE, session);
        await loadProfile(); renderAccount();
        if (profile && !profile.onboarding_completed) showOnboarding(false);
        await syncCloudChats(true); closePanel();
      } catch (err) {
        setMessage(err.message || label("تعذر إكمال العملية.", "Could not complete the request."), true);
      } finally { submit.disabled = false; }
    });
  }

  async function signOut() {
    try { if (authClient) await authClient.auth.signOut(); } catch (e) {}
    session = null; profile = null;
    localStorage.removeItem(AUTH_STORE); localStorage.removeItem(MAP_STORE); localStorage.removeItem(OWNER_STORE);
    saveChatStore({ chats: [], activeId: null });
    document.body.classList.remove("hiwar-authenticated", "hiwar-guest");
    var landingNode = document.getElementById("landingScreen");
    if (landingNode) landingNode.style.display = "";
    closePanel(); renderAccount(); showLandingHome();
    window.dispatchEvent(new CustomEvent("hiwar:cloud-sync", { detail: { chats: 0 } }));
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }


  async function loadProfile() {
    if (!session || !session.user) { profile = null; return; }
    var rows = await sb("/rest/v1/profiles?select=user_id,display_name,assistant_name,onboarding_completed&user_id=eq." + encodeURIComponent(session.user.id) + "&limit=1");
    if (rows.length) { profile = rows[0]; return; }
    var created = await sb("/rest/v1/profiles?on_conflict=user_id", {
      method: "POST", headers: { "Prefer": "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ user_id: session.user.id, display_name: "", assistant_name: "حوار", onboarding_completed: false })
    });
    profile = created[0] || { user_id: session.user.id, display_name: "", assistant_name: "حوار", onboarding_completed: false };
  }

  function showOnboarding(editing) {
    if (!session || !session.user) return;
    var old = document.getElementById("hiwarOnboarding");
    if (old) old.remove();
    var overlay = document.createElement("div");
    overlay.id = "hiwarOnboarding";
    overlay.className = "hiwar-onboarding-backdrop";
    overlay.innerHTML = '<section class="hiwar-onboarding" role="dialog" aria-modal="true" aria-labelledby="hiwarOnboardingTitle">' + '<button class="account-close" id="hiwarOnboardingClose" type="button" aria-label="Close" style="float:inline-end">×</button>' +
      '<h2 id="hiwarOnboardingTitle"></h2>' +
      '<p class="account-muted">' + label("قبل أن نبدأ، أخبرني كيف تحب أن أناديك، وما الاسم الذي تفضّل أن تناديني به.", "Before we begin, tell me what you would like me to call you, and what you would like to call me.") + '</p>' +
      '<form id="hiwarOnboardingForm">' +
      '<label for="hiwarDisplayName">' + label("كيف تحب أن أناديك؟", "What should I call you?") + '</label>' +
      '<input id="hiwarDisplayName" maxlength="60" required autocomplete="nickname" placeholder="' + label("اسمك أو لقبك المفضّل", "Your preferred name or nickname") + '">' +
      '<label for="hiwarAssistantName">' + label("كيف تحب أن تناديني؟", "What would you like to call me?") + '</label>' +
      '<input id="hiwarAssistantName" maxlength="40" placeholder="' + label("حوار", "Hiwar") + '">' +
      '<p class="account-muted">' + label("يمكنك تغيير هذه الأسماء لاحقًا.", "You can change these names later.") + '</p>' +
      '<button class="account-primary" id="hiwarOnboardingSave" type="submit">' + label("حفظ والمتابعة", "Save and continue") + '</button>' +
      '</form><p class="account-message" id="hiwarOnboardingMessage" aria-live="polite"></p></section>';
    document.body.appendChild(overlay);
    overlay.querySelector("#hiwarOnboardingClose").addEventListener("click", function () { overlay.remove(); });
    overlay.addEventListener("keydown", function (e) { if (e.key === "Escape") overlay.remove(); });
    setTimeout(function () { var n = document.getElementById("hiwarDisplayName"); if (n) n.focus(); }, 0);
    document.getElementById("hiwarOnboardingTitle").textContent = editing ? label("تفضيلاتك مع حوار", "Your Hiwar preferences") : label("أهلًا بك في حوار 👋", "Welcome to Hiwar 👋");
    document.getElementById("hiwarDisplayName").value = profile && profile.display_name || "";
    document.getElementById("hiwarAssistantName").value = profile && profile.assistant_name || "حوار";
    overlay.querySelector("#hiwarOnboardingForm").addEventListener("submit", async function (event) {
      event.preventDefault();
      var button = document.getElementById("hiwarOnboardingSave");
      var message = document.getElementById("hiwarOnboardingMessage");
      var displayName = document.getElementById("hiwarDisplayName").value.trim();
      var assistantName = document.getElementById("hiwarAssistantName").value.trim() || "حوار";
      if (!displayName) return;
      button.disabled = true;
      message.textContent = label("جارٍ حفظ تفضيلاتك...", "Saving your preferences...");
      try {
        var rows = await sb("/rest/v1/profiles?on_conflict=user_id", {
          method: "POST", headers: { "Prefer": "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify({ user_id: session.user.id, display_name: displayName, assistant_name: assistantName, onboarding_completed: true, updated_at: new Date().toISOString() })
        });
        profile = rows[0] || { user_id: session.user.id, display_name: displayName, assistant_name: assistantName, onboarding_completed: true };
        overlay.remove();
        renderAccount();
        window.dispatchEvent(new CustomEvent("hiwar:profile-updated", { detail: { displayName: displayName, assistantName: assistantName } }));
      } catch (err) {
        message.textContent = err.message || label("تعذر الحفظ. حاول مجددًا.", "Could not save. Please try again.");
        message.style.color = "var(--danger)";
        button.disabled = false;
      }
    });
  }

  async function loadMemories() {
    if (!session) return;
    try {
      var rows = await sb("/rest/v1/memories?select=id,content,category,updated_at&order=updated_at.desc&limit=100");
      var list = document.getElementById("memoryList");
      if (!list) return;
      list.innerHTML = "";
      if (!rows.length) {
        list.innerHTML = '<p class="account-muted">' + label("لا توجد ذكريات محفوظة بعد.", "No saved memories yet.") + '</p>';
        return;
      }
      rows.forEach(function (memory) {
        var item = document.createElement("div");
        item.className = "memory-item";
        var text = document.createElement("p");
        var category = document.createElement("small");
        category.textContent = memory.category;
        text.appendChild(category);
        text.appendChild(document.createTextNode(memory.content));
        var remove = document.createElement("button");
        remove.className = "memory-delete";
        remove.type = "button";
        remove.textContent = "×";
        remove.setAttribute("aria-label", label("حذف الذكرى", "Delete memory"));
        remove.addEventListener("click", async function () {
          if (!window.confirm(label("حذف هذه الذكرى؟", "Delete this memory?"))) return;
          try {
            await sb("/rest/v1/memories?id=eq." + encodeURIComponent(memory.id), { method: "DELETE" });
            loadMemories();
          } catch (err) { setMessage(err.message, true); }
        });
        item.appendChild(text);
        item.appendChild(remove);
        list.appendChild(item);
      });
    } catch (err) { setMessage(err.message, true); }
  }

  async function saveMemory(e) {
    e.preventDefault();
    var text = document.getElementById("memoryText").value.trim();
    var category = document.getElementById("memoryCategory").value;
    if (!text) return;
    try {
      await sb("/rest/v1/memories", {
        method: "POST",
        headers: { "Prefer": "return=minimal" },
        body: JSON.stringify({ user_id: session.user.id, content: text, category: category })
      });
      document.getElementById("memoryText").value = "";
      setMessage(label("حُفظت الذكرى.", "Memory saved."));
      loadMemories();
    } catch (err) { setMessage(err.message, true); }
  }

  async function restoreSession() {
    if (!authClient) { renderAccount(); showLandingMessage("تعذر تحميل خدمة الحسابات. يمكنك المتابعة كضيف. / Account service failed to load; continue as guest.", true); return; }
    try {
      var result = await authClient.auth.getSession();
      if (result.error) throw result.error;
      session = result.data.session;
      if (session) {
        write(AUTH_STORE, session);
        await loadProfile();
        renderAccount();
        if (profile && !profile.onboarding_completed) showOnboarding(false);
        var landingNode = document.getElementById("landingScreen");
        if (landingNode) landingNode.style.display = "none";
        await syncCloudChats(true);
      } else {
        localStorage.removeItem(AUTH_STORE);
        renderAccount();
      }
    } catch (err) {
      console.warn("Hiwar auth restore:", err.message);
      session = null;
      localStorage.removeItem(AUTH_STORE);
      renderAccount();
      showLandingAuth();
      showLandingMessage(err.message || "Could not restore your sign-in. Please try again.", true);
    }
  }

  async function syncCloudChats(refreshUI) {
    if (!session || !session.user || syncing) { queued = true; return; }
    syncing = true;
    try {
      var previousOwner = localStorage.getItem(OWNER_STORE);
      if (previousOwner && previousOwner !== session.user.id) {
        saveChatStore({ chats: [], activeId: null });
        localStorage.removeItem(MAP_STORE);
      }
      localStorage.setItem(OWNER_STORE, session.user.id);
      var saved = read("hiwar.v1", {});
      var chats = Array.isArray(saved.chats) ? saved.chats : [];
      var map = read(MAP_STORE, {});
      // A locally deleted chat is also deleted from the cloud for this account.
      var localIds = new Set(chats.map(function (chat) { return chat.id; }));
      for (var localId of Object.keys(map)) {
        if (!localIds.has(localId) && map[localId] && map[localId].cloudId) {
          await sb("/rest/v1/conversations?id=eq." + encodeURIComponent(map[localId].cloudId), { method: "DELETE" });
          delete map[localId];
        }
      }
      write(MAP_STORE, map);
      // Pull cloud history first and merge without discarding local-only conversations.
      var remote = await sb("/rest/v1/conversations?select=id,title,created_at,updated_at&order=updated_at.desc&limit=100");
      for (var i = 0; i < remote.length; i++) {
        var row = remote[i];
        var existing = chats.find(function (c) { return c.cloudId === row.id || c.id === row.id; });
        if (!existing) {
          var msgs = await sb("/rest/v1/messages?select=id,role,content,created_at&conversation_id=eq." + encodeURIComponent(row.id) + "&order=created_at.asc&limit=500");
          existing = { id: row.id, cloudId: row.id, title: row.title, updated: Date.parse(row.updated_at) || Date.now(), messages: msgs.map(function (m) { return { role: m.role, content: m.content, cloudId: m.id }; }) };
          chats.push(existing);
          map[existing.id] = { cloudId: row.id, synced: msgs.length };
        } else {
          existing.cloudId = row.id;
          var remoteMessages = await sb("/rest/v1/messages?select=id,role,content,created_at&conversation_id=eq." + encodeURIComponent(row.id) + "&order=created_at.asc&limit=500");
          var knownMessageIds = new Set((existing.messages || []).map(function (m) { return m.cloudId; }).filter(Boolean));
          remoteMessages.forEach(function (m) {
            if (!knownMessageIds.has(m.id)) existing.messages.push({ role: m.role, content: m.content, cloudId: m.id });
          });
          map[existing.id] = map[existing.id] || { cloudId: row.id, synced: (existing.messages || []).length };
        }
      }
      saved.chats = chats;
      saveChatStore(saved);
      write(MAP_STORE, map);
      // Push local conversations and only messages not yet synchronized.
      for (var j = 0; j < chats.length; j++) {
        var chat = chats[j];
        if (!chat.messages || !chat.messages.length) continue;
        var mapping = map[chat.id] || {};
        if (!mapping.cloudId) {
          mapping.cloudId = chat.cloudId || uuid();
          mapping.synced = 0;
          map[chat.id] = mapping;
          chat.cloudId = mapping.cloudId;
          write(MAP_STORE, map);
          saveChatStore(saved);
        }
        await sb("/rest/v1/conversations?on_conflict=id", {
          method: "POST",
          headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ id: mapping.cloudId, user_id: session.user.id, title: chat.title || "New chat", updated_at: new Date(chat.updated || Date.now()).toISOString() })
        });
        var start = Math.min(mapping.synced || 0, chat.messages.length);
        // Messages already carrying cloudId need no re-push; push only unsynced ones.
        var pending = chat.messages.filter(function (m) { return !m.cloudId; });
        for (var k = 0; k < pending.length; k++) {
          var message = pending[k];
          if (!message.cloudId) {
            message.cloudId = uuid();
            saveChatStore(saved);
          }
          await sb("/rest/v1/messages?on_conflict=id", {
            method: "POST",
            headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({ id: message.cloudId, conversation_id: mapping.cloudId, user_id: session.user.id, role: message.role, content: message.content })
          });
          mapping.synced = chat.messages.filter(function (m) { return m.cloudId; }).length;
          write(MAP_STORE, map);
        }
      }
      var newest = read("hiwar.v1", {});
      if (Array.isArray(newest.chats)) {
        newest.chats.forEach(function (nc) {
          var ec = chats.find(function (c) { return c.id === nc.id; });
          if (!ec) chats.push(nc);
          else (nc.messages || []).forEach(function (nm) {
            var exists = (ec.messages || []).some(function (em) { return (nm.cloudId && em.cloudId === nm.cloudId) || (em.role === nm.role && em.content === nm.content); });
            if (!exists) ec.messages.push(nm);
          });
        });
        saved.chats = chats;
        if (newest.activeId) saved.activeId = newest.activeId;
      }
      saveChatStore(saved);
      if (refreshUI) {
        window.dispatchEvent(new CustomEvent("hiwar:cloud-sync", { detail: { chats: chats.length } }));
      }
    } catch (err) {
      console.warn("Hiwar cloud sync:", err.message);
    } finally {
      syncing = false;
      if (queued) { queued = false; scheduleSync(); }
    }
  }

  function scheduleSync() {
    if (!session) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncCloudChats, 700);
  }

  // Keep the existing local history as a resilient cache while syncing changes to the cloud.
  var originalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    originalSetItem.call(this, key, value);
    if (key === "hiwar.v1" && !internalWrite) scheduleSync();
  };

  // Attach the signed-in access token to the existing chat request. Guest chat remains unchanged.
  var nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    init = init || {};
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (session && session.access_token && url.indexOf("/api/chat") !== -1 && typeof init.body === "string") {
      try {
        var payload = JSON.parse(init.body);
        if (Array.isArray(payload)) {
          var wrappedPayload = { messages: payload, accessToken: session.access_token };
          if (profile && profile.onboarding_completed) {
            wrappedPayload.userProfile = {
              displayName: String(profile.display_name || "").slice(0, 60),
              assistantName: String(profile.assistant_name || "حوار").slice(0, 40)
            };
          }
          init.body = JSON.stringify(wrappedPayload);
        }
        else if (payload && typeof payload === "object") {
          payload.accessToken = session.access_token;
          if (profile && profile.onboarding_completed) {
            payload.userProfile = {
              displayName: String(profile.display_name || "").slice(0, 60),
              assistantName: String(profile.assistant_name || "حوار").slice(0, 40)
            };
          }
          init.body = JSON.stringify(payload);
        }
      } catch (e) { /* preserve original request if it is not JSON */ }
    }
    return nativeFetch(input, init);
  };


  var landing = document.getElementById("landingScreen");
  var landingAuth = document.getElementById("landingAuth");
  var landingCenter = document.querySelector(".landing-center");
  var authSignup = false;
  function showLandingAuth() {
    if (landingCenter) landingCenter.hidden = true;
    if (landingAuth) landingAuth.hidden = false;
  }
  function showLandingHome() {
    if (landingAuth) landingAuth.hidden = true;
    if (landingCenter) landingCenter.hidden = false;
  }
  function showLandingMessage(message, isError) {
    var node = document.getElementById("landingMessage");
    if (!node) return;
    node.textContent = message || "";
    node.classList.toggle("error", !!isError);
  }
  document.getElementById("landingStart").addEventListener("click", showLandingAuth);
  document.getElementById("landingLearn").addEventListener("click", function () {
    var box = document.getElementById("landingAbout");
    if (box) { box.hidden = !box.hidden; this.setAttribute("aria-expanded", String(!box.hidden)); }
  });
  document.getElementById("landingBack").addEventListener("click", showLandingHome);
  document.getElementById("googleSignIn").addEventListener("click", async function () {
    var button = this; button.disabled = true; showLandingMessage("Connecting to Google...");
    try {
      var result = await authClient.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: "https://aymenchatbot.vercel.app", queryParams: { prompt: "select_account" } }
      });
      if (result.error) throw result.error;
    } catch (err) {
      showLandingMessage(err.message || "Google sign-in could not be started.", true); button.disabled = false;
    }
  });
  document.getElementById("landingToggleAuth").addEventListener("click", function () {
    authSignup = !authSignup;
    document.getElementById("landingAuthSubmit").textContent = authSignup ? "Create account" : "Sign in";
    document.getElementById("landingPassword").autocomplete = authSignup ? "new-password" : "current-password";
    document.getElementById("landingAuthHint").textContent = authSignup ? "Already have an account?" : "New to Hiwar?";
    this.textContent = authSignup ? "Sign in" : "Create an account";
  });
  document.getElementById("landingAuthForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    var button = document.getElementById("landingAuthSubmit");
    var email = document.getElementById("landingEmail").value.trim();
    var password = document.getElementById("landingPassword").value;
    button.disabled = true; showLandingMessage("Connecting...");
    try {
      var result = authSignup
        ? await authClient.auth.signUp({ email: email, password: password })
        : await authClient.auth.signInWithPassword({ email: email, password: password });
      if (result.error) throw result.error;
      if (authSignup && !result.data.session) {
        showLandingMessage("Account created. Check your email to confirm it, then sign in."); return;
      }
      session = result.data.session; write(AUTH_STORE, session);
      await loadProfile(); renderAccount();
      if (profile && !profile.onboarding_completed) showOnboarding(false);
      await syncCloudChats(true); if (landing) landing.style.display = "none";
    } catch (error) {
      showLandingMessage(error.message || "Could not complete sign in.", true);
    } finally { button.disabled = false; }
  });

  if (authClient && authClient.auth.onAuthStateChange) {
    authClient.auth.onAuthStateChange(function (event, newSession) {
      session = newSession || null;
      if (session) { write(AUTH_STORE, session); loadProfile().then(renderAccount).catch(function () {}); }
      else { profile = null; localStorage.removeItem(AUTH_STORE); renderAccount(); }
    });
  }
  var guestBtn = document.getElementById("landingGuest");
  if (guestBtn) guestBtn.addEventListener("click", function () {
    document.body.classList.add("hiwar-guest");
    if (landing) landing.style.display = "none";
  });
  restoreSession();
})();
