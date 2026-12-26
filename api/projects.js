const { allowOrigin } = require("../lib/origin");
const { resolveUser } = require("../lib/accountContext");
const { rateLimited } = require("../lib/rateLimit");
const { fetchT } = require("../lib/http");
const { cleanProject } = require("../lib/projects");

function reply(res, status, data) {
  return res.status(status).json(data);
}

function validId(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

async function rest(user, path, options) {
  const response = await fetchT(user.url + "/rest/v1/" + path, Object.assign({
    headers: {
      apikey: user.key,
      Authorization: "Bearer " + user.accessToken,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    }
  }, options || {}), 10000);
  const body = await response.json().catch(() => []);
  if (!response.ok) {
    const error = new Error("Project storage request failed.");
    error.status = response.status;
    throw error;
  }
  return body;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return reply(res, 405, { error: "Method not allowed." });
  }
  if (!allowOrigin(req)) return reply(res, 403, { error: "Invalid origin." });

  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const auth = String(req.headers && (req.headers.authorization || req.headers.Authorization) || "");
    const token = auth.replace(/^Bearer\\s+/i, "").trim() ||
      (typeof body.accessToken === "string" ? body.accessToken.trim() : "");
    if (!token) return reply(res, 401, { error: "Sign in to use project memory." });
    if (await rateLimited(req, true)) return reply(res, 429, { error: "طلبات كثيرة. انتظر قليلاً ثم حاول مجدداً." });
    const user = await resolveUser(token);
    if (!user) return reply(res, 401, { error: "Your session expired. Sign in again." });

    if (req.method === "GET") {
      const rows = await rest(user, "projects?select=id,title,goal,status,summary,next_step,created_at,updated_at&order=updated_at.desc&limit=50", { method: "GET" });
      return reply(res, 200, { projects: Array.isArray(rows) ? rows : [] });
    }

    if (req.method === "POST") {
      const title = cleanProject(body.title, 120);
      const goal = cleanProject(body.goal, 700);
      if (!title) return reply(res, 400, { error: "Project title is required." });
      const rows = await rest(user, "projects", {
        method: "POST",
        body: JSON.stringify({ user_id: user.id, title, goal, status: "active", summary: "", next_step: "" })
      });
      return reply(res, 201, { project: rows[0] || null });
    }

    const id = body.id;
    if (!validId(id)) return reply(res, 400, { error: "Invalid project id." });
    const filter = "id=eq." + encodeURIComponent(id) + "&user_id=eq." + encodeURIComponent(user.id);

    if (req.method === "DELETE") {
      await rest(user, "projects?" + filter, { method: "DELETE" });
      return reply(res, 200, { deleted: true });
    }

    const patch = {};
    if (Object.prototype.hasOwnProperty.call(body, "title")) patch.title = cleanProject(body.title, 120);
    if (Object.prototype.hasOwnProperty.call(body, "goal")) patch.goal = cleanProject(body.goal, 700);
    if (Object.prototype.hasOwnProperty.call(body, "summary")) patch.summary = cleanProject(body.summary, 3000);
    if (Object.prototype.hasOwnProperty.call(body, "next_step")) patch.next_step = cleanProject(body.next_step, 700);
    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      const status = cleanProject(body.status, 20);
      if (!["active", "paused", "completed"].includes(status)) return reply(res, 400, { error: "Invalid project status." });
      patch.status = status;
    }
    if (!Object.keys(patch).length) return reply(res, 400, { error: "No project fields to update." });
    patch.updated_at = new Date().toISOString();
    const rows = await rest(user, "projects?" + filter, { method: "PATCH", body: JSON.stringify(patch) });
    return reply(res, 200, { project: rows[0] || null });
  } catch (error) {
    console.error("Hiwar projects API:", error && error.message);
    return reply(res, error.status && error.status >= 400 && error.status < 500 ? error.status : 500,
      { error: error.status === 404 ? "Project workspace is not set up yet. Apply the project SQL in Supabase." : "Could not access project workspace right now." });
  }
};
