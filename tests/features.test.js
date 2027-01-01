const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const { execFileSync } = require("child_process");

test("features UI present", () => {
  const f = fs.readFileSync("assets/js/features.js", "utf8");
  for (const k of ["HiwarDocuments", "Canvas", "onboarded", "hiwar.feedback", "hiwar.usage", "#share=", "speechSynthesis", "وضع تلقائي", 'payload.mode = "auto"']) {
    assert.ok(f.includes(k), k);
  }
});

test("server modes, documents, and images", () => {
  const c = ["api/chat.js", "lib/prompt.js", "lib/history.js", "lib/gemini.js"].map(p => fs.readFileSync(p, "utf8")).join("\n");
  for (const k of ["teacher", "documentContext", "safeImages", "flash-lite", "untrusted"]) assert.ok(c.includes(k), k);
});

test("image generation endpoint stays removed", () => {
  assert.equal(fs.existsSync("api/image.js"), false);
});

test("index loads features and project workspace", () => {
  const h = fs.readFileSync("index.html", "utf8");
  assert.ok(h.includes("markdown.js") && h.includes("script.js"));
  assert.ok(h.includes("cloud-sync.js") && h.includes("documents.js"));
  assert.equal((h.match(/cloud-sync\.js/g) || []).length, 1);
  assert.ok(h.includes("features.js") && h.includes("features.css"));
  assert.ok(h.includes("workspace.js") && h.includes("workspace.css"));
});

test("project workspace is loaded", () => {
  const w = fs.readFileSync("assets/js/workspace.js", "utf8");
  assert.ok(w.includes("/api/projects") && w.includes("access_token"));
});

test("javascript syntax", () => {
  const files = ["api/chat.js", "api/projects.js", "api/status.js", "api/agent-tasks.js", "scripts/agent-runner.js", ...fs.readdirSync("assets/js").filter(n => n.endsWith(".js")).map(n => "assets/js/" + n), ...fs.readdirSync("lib").map(name => "lib/" + name)];
  for (const file of files) execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
});


test("scheduled agent UI and worker are wired", () => {
  const h = fs.readFileSync("index.html", "utf8");
  assert.ok(h.includes("agent.css") && h.includes("agent.js"));
  const ui = fs.readFileSync("assets/js/agent.js", "utf8");
  assert.ok(ui.includes("/api/agent-tasks") && ui.includes("datetime-local"));
  assert.ok(ui.includes("Notification.requestPermission") && ui.includes("setInterval"));
  const endpoint = fs.readFileSync("api/agent-tasks.js", "utf8");
  assert.ok(endpoint.includes("status=in.(pending,running)") && endpoint.includes("active.length >= 20"));
  const sql = fs.readFileSync("supabase/agent_tasks.sql", "utf8");
  assert.ok(sql.includes("enable row level security") && sql.includes("own agent tasks"));
  const workflow = fs.readFileSync(".github/workflows/agent-runner.yml", "utf8");
  assert.ok(workflow.includes("*/15 * * * *") && workflow.includes("node scripts/agent-runner.js"));
  const runner = fs.readFileSync("scripts/agent-runner.js", "utf8");
  assert.ok(runner.includes("SUPABASE_SERVICE_ROLE_KEY") && runner.includes("agent_tasks") && runner.includes("const search ="));
  assert.ok(runner.includes("loadProjectContext(task.user_id)") && runner.includes("user_id,title,instruction"));
});

 
test("saved project context reaches the model", () => {
  const c = fs.readFileSync("api/chat.js", "utf8");
  assert.ok(c.includes("UNTRUSTED SAVED PROJECT CONTEXT"));
  assert.ok(c.includes("if (projects) blocks.push"));
});
