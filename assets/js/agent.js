/* Hiwar scheduled agent tasks UI. */
(function(){
 "use strict";
 function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
 function token(){try{var s=JSON.parse(localStorage.getItem("hiwar.auth.v1")||"null");return s&&typeof s.access_token==="string"?s.access_token:"";}catch(e){return "";}}
 function api(method,data){return fetch("/api/agent-tasks",{method:method,headers:{"Content-Type":"application/json","Authorization":"Bearer "+token()},body:method==="GET"?undefined:JSON.stringify(data||{}),cache:"no-store"}).then(function(r){return r.json().then(function(b){if(!r.ok)throw new Error(b.error||"تعذر تنفيذ الطلب.");return b;});});}
 function status(s){return ({pending:"بانتظار الموعد",running:"قيد التنفيذ",completed:"مكتملة",failed:"تعذّر إكمالها",cancelled:"ملغاة"})[s]||s;}
 function init(){
  var head=document.querySelector(".history-head");if(!head||document.getElementById("hiwarAgentButton"))return;
  var open=document.createElement("button");open.type="button";open.id="hiwarAgentButton";open.className="new-chat agent-open";open.textContent="مهامي";head.insertBefore(open,head.querySelector(".new-chat"));
  var overlay=document.createElement("div");overlay.className="agent-overlay";overlay.hidden=true;
  overlay.innerHTML='<section class="agent-panel" role="dialog" aria-modal="true" aria-labelledby="agentTitle"><header class="agent-head"><div><span class="agent-kicker">HIWAR AGENT</span><h2 id="agentTitle">المهام المستمرة</h2></div><button type="button" class="agent-close" aria-label="إغلاق">×</button></header><p class="agent-intro">حدّد مهمة وموعداً، وسيشغّلها حوار تلقائياً عندما يحين الموعد. ستجد النتيجة هنا عند عودتك.</p><form class="agent-form"><label>عنوان المهمة<input name="title" maxlength="100" required placeholder="مثلاً: راجع آخر مستجدات مشروعي"></label><label>ماذا تريد من حوار أن يفعل؟<textarea name="instruction" rows="3" maxlength="2500" required placeholder="اكتب المطلوب بوضوح..."></textarea></label><label>موعد التنفيذ<input name="due_at" type="datetime-local" required></label><button class="agent-submit" type="submit">جدولة المهمة</button><p class="agent-message" aria-live="polite"></p></form><div class="agent-list-head"><h3>سجل المهام</h3><button type="button" class="agent-refresh">تحديث</button></div><div class="agent-list"></div></section>';
  document.body.appendChild(overlay);
  var form=overlay.querySelector(".agent-form"),list=overlay.querySelector(".agent-list"),message=overlay.querySelector(".agent-message");
  function say(t,err){message.textContent=t||"";message.classList.toggle("is-error",!!err);}
  function render(tasks){
   list.innerHTML=tasks.length?tasks.map(function(t){return '<article class="agent-task"><div class="agent-task-top"><strong>'+esc(t.title)+'</strong><span class="agent-state state-'+esc(t.status)+'">'+esc(status(t.status))+'</span></div><p class="agent-due">'+esc(new Date(t.due_at).toLocaleString())+'</p>'+(t.result?'<div class="agent-result">'+esc(t.result)+'</div>':'')+((t.status==="pending")?'<button type="button" class="agent-cancel" data-id="'+esc(t.id)+'">إلغاء المهمة</button>':"")+'</article>';}).join(""):'<p class="agent-empty">لا توجد مهام بعد. أنشئ أول مهمة مجدولة.</p>';
  }
  function refresh(){if(!token()){list.innerHTML='<p class="agent-empty">سجّل الدخول لاستخدام المهام المستمرة.</p>';return Promise.resolve();}say("جارٍ تحميل المهام…");return api("GET").then(function(d){render(d.tasks||[]);say("");}).catch(function(e){say(e.message,true);});}
  function show(){overlay.hidden=false;document.body.classList.add("agent-open-state");refresh();}
  function hide(){overlay.hidden=true;document.body.classList.remove("agent-open-state");}
  open.addEventListener("click",show);overlay.querySelector(".agent-close").addEventListener("click",hide);overlay.addEventListener("click",function(e){if(e.target===overlay)hide();});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!overlay.hidden)hide();});
  overlay.querySelector(".agent-refresh").addEventListener("click",refresh);
  form.addEventListener("submit",function(e){e.preventDefault();var d={title:form.elements.title.value.trim(),instruction:form.elements.instruction.value.trim(),due_at:new Date(form.elements.due_at.value).toISOString()};say("جارٍ جدولة المهمة…");api("POST",d).then(function(){form.reset();say("تمت جدولة المهمة.");return refresh();}).catch(function(err){say(err.message,true);});});
  list.addEventListener("click",function(e){var b=e.target.closest("button[data-id]");if(!b)return;if(!window.confirm("إلغاء هذه المهمة؟"))return;api("PATCH",{id:b.dataset.id}).then(refresh).catch(function(err){say(err.message,true);});});
  window.addEventListener("hiwar:auth-state",function(){if(!overlay.hidden)refresh();});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();