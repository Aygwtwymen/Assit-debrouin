const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanProject, rankProjects, formatProjectContext, mayNeedProjectContext, shouldLoadProjectContext } = require("../lib/projects");

const projects = [
  { title: "Hiwar", goal: "Build an AI assistant", status: "active", summary: "Authentication and chat work", next_step: "Improve memory" },
  { title: "University research", goal: "Prepare a design paper", status: "paused", summary: "Collect sources", next_step: "Draft outline" },
  { title: "Old project", goal: "Archived", status: "completed", summary: "", next_step: "" }
];

test("project ranking prioritizes relevant project terms", () => {
  const ranked = rankProjects(projects, "research sources paper");
  assert.equal(ranked[0].title, "University research");
});

test("project ranking keeps a useful active project when query is empty", () => {
  const ranked = rankProjects(projects, "");
  assert.equal(ranked[0].status, "active");
});

test("project context is structured and does not emit HTML", () => {
  const output = formatProjectContext(projects);
  assert.match(output, /Goal:/);
  assert.match(output, /Next step:/);
  assert.doesNotMatch(output, /<script>/i);
});

test("project context is not injected into unrelated chats", () => {
  assert.equal(mayNeedProjectContext("كيف حالك اليوم؟", "general"), false);
  assert.equal(mayNeedProjectContext("نكمل المشروع", "general"), true);
  assert.equal(shouldLoadProjectContext(projects, "كيف حالك اليوم؟", "general"), false);
  assert.equal(shouldLoadProjectContext(projects, "نكمل المشروع", "general"), true);
  assert.equal(shouldLoadProjectContext(projects, "أي شيء", "project"), true);
});

test("project context keeps relevance ranking order", () => {
  const ranked = rankProjects(projects, "research paper");
  const formatted = formatProjectContext(ranked);
  assert.ok(formatted.indexOf("University research") < formatted.indexOf("Hiwar"));
});

test("project fields are bounded and normalized", () => {
  assert.equal(cleanProject("  Hello\n  world  ", 40), "Hello world");
  assert.ok(cleanProject("x".repeat(300), 20).length <= 20);
});
