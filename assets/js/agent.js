/* Hiwar scheduled agent tasks UI. */
(function(){
 "use strict";
 var KNOWN_KEY="hiwar.agent.known.v1";
 function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
 function token(){try{var s=JSON.parse(localStorage.getItem("hiwar.auth.v1")||"null");return s&&typeof s.access_token==="string"?s.access_token:"";}catch(e){return "";}}
 function readKnown(){try{return JSON.parse(localStorage.getItem(KNOWN_KEY)||"{}")||{};}catch(e){return {};}}
 function writeKnown(v){try{localStorage.setItem(KNOWN_KEY,JSON.stringify(v));}catch(e){}}
 function api(method,data){return fetch("/api/agent-tasks",{method:method,headers:{"Content-Type":"application/json","Authorization":"Bearer "+token()},body:method==="GET"?undefined:JSON.stringify(data||{}),cache:"no-store"}).then(function(r){return r.json().then(function(b){if(!r.ok)throw new Error(b.error||"تعذر تنفيذ الطلب.");return b;});});}
 function status(s){return ({pending:"بانتظار الموعد",running:"قيد التنفيذ",completed:"مكتملة",failed:"تعذّر إكمالها",cancelled:"ملغاة"})[s]||s;}
 function init(){
  var head=document.querySelector(".history-head");if(!head||document.getElementById("hiwarAgentButton"))return;
  var open=document.createElement("button");open.type="button";open.id="hiwarAgentButton";open.className="new-chat agent-open";open.textContent="مهامي";head.insertBefore(open,head.querySelector(".new-chat"));
  var overlay=document.createElement("div");overlay.className="agent-overlay";overlay.hidden=true;
  overlay.innerHTML='<section class="agent-panel" role="dialog" aria-modal="true" aria-labelledby="agentTitle"><header class="agent-head"><div><span class="agent-kicker">HIWAR AGENT</span><h2 id="agentTitle">المهام المستمرة</h2></div><button type="button" class="agent-close" aria-label="إغلاق">×</button></header><p class="agent-intro">حدّد مهمة وموعداً، وسيشغّلها حوار تلقائياً عندما يحين الموعد. ستجد النتيجة هنا عند عودتك.</p><form class="agent-form"><label>عنوان المهمة<input name="title" maxlength="100" required placeholder="مثلاً: راجع آخر مستجدات مشروعي"></label><label>ماذا تريد من حوار أن يفعل؟<textarea name="instruction" rows="3" maxlength="2500" required placeholder="اكتب المطلوب بوضوح..."></textarea></label><label>موعد التنفيذ<input name="due_at" type="datetime-local" required></label><button class="agent-submit" type="submit">جدولة المهمة</button><p class="agent-message" aria-live="polite"></p></form><div class="agent-list-head"><h3>سجل المهام</h3><div class="agent-list-actions"><button type="button" class="agent-notify">تفعيل الإشعارات</button><button type="button" class="agent-refresh">تحديث</button></div></div><div class="agent-list"></div></section>';
  document.body.appendChild(overlay);
  var form=overlay.querySelector(".agent-form"),list=overlay.querySelector(".agent-list"),message=overlay.querySelector(".agent-message"),notifyButton=overlay.querySelector(".agent-notify");
  var known=readKnown(),timer=null;
  function say(t,err){message.textContent=t||"";message.classList.toggle("is-error",!!err);}
  function notify(title,body){
   if(!("Notification" in window)||Notification.permission!=="granted")return;
   try{var n=new Notification(title,{body:body,tag:"hiwar-agent-"+title});n.onclick=function(){window.focus();show();n.close();};}catch(e){}
  }
  function record(tasks,allowNotify){
   tasks.forEach(function(t){
    var previous=known[t.id];
    if(allowNotify&&previous&&(previous==="pending"||previous==="running")&&(t.status==="completed"||t.status==="failed")){
     var excerpt=String(t.result||"").replace(/\s+/g," ").slice(0,150);
     notify(t.status==="completed"?"اكتملت مهمة حوار: "+t.title:"تعذّر إكمال مهمة حوار: "+t.title,excerpt||status(t.status));
    }
    known[t.id]=t.status;
   });
   writeKnown(known);
  }
  function render(tasks){
   list.innerHTML=tasks.length?tasks.map(function(t){return '<article class="agent-task"><div class="agent-task-top"><strong>'+esc(t.title)+'</strong><span class="agent-state state-'+esc(t.status)+'">'+esc(status(t.status))+'</span></div><p class="agent-due">'+esc(new Date(t.due_at).toLocaleString())+'</p>'+(t.result?'<div class="agent-result">'+esc(t.result)+'</div>':'')+((t.status==="pending")?'<button type="button" class="agent-cancel" data-id="'+esc(t.id)+'">إلغاء المهمة</button>':"")+'</article>';}).join(""):'<p class="agent-empty">لا توجد مهام بعد. أنشئ أول مهمة مجدولة.</p>';
  }
  function refresh(silent,allowNotify){
   if(!token()){list.innerHTML='<p class="agent-empty">سجّل الدخول لاستخدام المهام المستمرة.</p>';return Promise.resolve();}
   if(!silent)say("جارٍ تحميل المهام…");
   return api("GET").then(function(d){var tasks=d.tasks||[];record(tasks,!!allowNotify);render(tasks);if(!silent)say("");}).catch(function(e){if(!silent)say(e.message,true);});
  }
  function show(){overlay.hidden=false;document.body.classList.add("agent-open-state");refresh(false,false);}
  function hide(){overlay.hidden=true;document.body.classList.remove("agent-open-state");}
  function updateNotifyLabel(){notifyButton.textContent=("Notification" in window&&Notification.permission==="granted")?"الإشعارات مفعّلة":("Notification" in window&&Notification.permission==="denied")?"الإشعارات محظورة من المتصفح":"تفعيل الإشعارات";}
  open.addEventListener("click",show);overlay.querySelector(".agent-close").addEventListener("click",hide);overlay.addEventListener("click",function(e){if(e.target===overlay)hide();});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!overlay.hidden)hide();});
  overlay.querySelector(".agent-refresh").addEventListener("click",function(){refresh(false,true);});
  notifyButton.addEventListener("click",function(){if(!("Notification" in window)){say("هذا المتصفح لا يدعم إشعارات سطح المكتب.",true);return;}Notification.requestPermission().then(function(){updateNotifyLabel();say(Notification.permission==="granted"?"تم تفعيل إشعارات نتائج المهام.":"لم يتم تفعيل الإشعارات.");});});
  updateNotifyLabel();
  form.addEventListener("submit",function(e){e.preventDefault();var raw=form.elements.due_at.value;if(!raw){say("حدد موعد التنفيذ أولاً.",true);return;}var d={title:form.elements.title.value.trim(),instruction:form.elements.instruction.value.trim(),due_at:new Date(raw).toISOString()};say("جارٍ جدولة المهمة…");api("POST",d).then(function(){form.reset();say("تمت جدولة المهمة.");return refresh(true,false);}).catch(function(err){say(err.message,true);});});
  list.addEventListener("click",function(e){var b=e.target.closest("button[data-id]");if(!b)return;if(!window.confirm("إلغاء هذه المهمة؟"))return;api("PATCH",{id:b.dataset.id}).then(function(){return refresh(true,false);}).catch(function(err){say(err.message,true);});});
  window.addEventListener("hiwar:auth-state",function(){refresh(true,false);});
  timer=window.setInterval(function(){if(token())refresh(true,true);},60000);
  window.addEventListener("beforeunload",function(){if(timer)window.clearInterval(timer);});
  if(token())refresh(true,false);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();