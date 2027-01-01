const { allowOrigin } = require("../lib/origin");
const { resolveUser } = require("../lib/accountContext");
const { rateLimited } = require("../lib/rateLimit");
const { fetchT } = require("../lib/http");
const { cleanProject } = require("../lib/projects");

function reply(res, status, data) { return res.status(status).json(data); }
function validId(v) { return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v); }
async function rest(user, path, options) {
  const response = await fetchT(user.url + "/rest/v1/" + path, Object.assign({
    headers: { apikey: user.key, Authorization: "Bearer " + user.accessToken, "Content-Type": "application/json", Prefer: "return=representation" }
  }, options || {}), 10000);
  const body = await response.json().catch(() => []);
  if (!response.ok) { const error = new Error("Task storage request failed."); error.status = response.status; throw error; }
  return body;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method)) { res.setHeader("Allow", "GET, POST, PATCH, DELETE"); return reply(res,405,{error:"Method not allowed."}); }
  if (!allowOrigin(req)) return reply(res,403,{error:"Invalid origin."});
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const auth = String(req.headers && (req.headers.authorization || req.headers.Authorization) || "");
    const token = auth.replace(/^Bearer\s+/i,"").trim() || (typeof body.accessToken === "string" ? body.accessToken.trim() : "");
    if (!token) return reply(res,401,{error:"Sign in to use agent tasks."});
    if (await rateLimited(req,true)) return reply(res,429,{error:"طلبات كثيرة. حاول بعد قليل."});
    const user = await resolveUser(token);
    if (!user) return reply(res,401,{error:"انتهت الجلسة. سجّل الدخول مجدداً."});
    if (req.method === "GET") {
      const rows = await rest(user,"agent_tasks?select=id,title,instruction,status,due_at,result,created_at,completed_at&order=created_at.desc&limit=40",{method:"GET"});
      return reply(res,200,{tasks:Array.isArray(rows)?rows:[]});
    }
    if (req.method === "POST") {
      const active = await rest(user,"agent_tasks?select=id&user_id=eq."+encodeURIComponent(user.id)+"&status=in.(pending,running)&limit=20",{method:"GET"});
      if (Array.isArray(active) && active.length >= 20) return reply(res,429,{error:"لديك 20 مهمة قيد الانتظار بالفعل. أكمل بعضها أو ألغها قبل إضافة المزيد."});
      const title=cleanProject(body.title,100), instruction=cleanProject(body.instruction,2500), dueAt=Date.parse(body.due_at);
      if (!title || !instruction) return reply(res,400,{error:"العنوان والتعليمات مطلوبان."});
      if (!Number.isFinite(dueAt) || dueAt < Date.now()+60000 || dueAt > Date.now()+90*24*60*60*1000) return reply(res,400,{error:"اختر موعداً بعد دقيقة وحتى 90 يوماً."});
      const rows=await rest(user,"agent_tasks",{method:"POST",body:JSON.stringify({user_id:user.id,title,instruction,due_at:new Date(dueAt).toISOString(),status:"pending"})});
      return reply(res,201,{task:rows[0]||null});
    }
    if (!validId(body.id)) return reply(res,400,{error:"Invalid task id."});
    const filter="id=eq."+encodeURIComponent(body.id)+"&user_id=eq."+encodeURIComponent(user.id);
    if (req.method==="DELETE") {
      await rest(user,"agent_tasks?"+filter,{method:"DELETE"});
      return reply(res,200,{deleted:true});
    }
    const rows=await rest(user,"agent_tasks?"+filter+"&status=eq.pending",{method:"PATCH",body:JSON.stringify({status:"cancelled"})});
    return reply(res,200,{task:rows[0]||null});
  } catch(error) {
    console.error("Hiwar agent tasks:",error&&error.message);
    return reply(res,error.status&&error.status>=400&&error.status<500?error.status:500,{error:error.status===404?"Agent task table is not installed. Apply supabase/agent_tasks.sql.":"تعذر الوصول إلى المهام حالياً."});
  }
};
