const { plainData } = require("./text");

function cleanProject(value, max) {
  return plainData(value, max || 4000).replace(/\s+/g, " ").trim();
}

function rankProjects(projects, query) {
  const words = new Set(String(query || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2));
  return (Array.isArray(projects) ? projects : [])
    .map((project, index) => {
      const haystack = [project.title, project.goal, project.summary, project.next_step].join(" ").toLowerCase();
      let score = 0;
      for (const word of words) if (haystack.includes(word)) score += 2;
      if (project.status === "active") score += 1;
      return { project, score: score - index * 0.001 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ project }) => project);
}

function mayNeedProjectContext(query, mode) {
  if (mode === "project" || mode === "planner") return true;
  return /(المشروع|مشروع|المشاريع|نكمل|نكملو|وين وصلنا|الخطوة التالية|التقدم|project|continue|where were we|next step|progress)/i.test(String(query || ""));
}

function shouldLoadProjectContext(projects, query, mode) {
  if (mode === "project" || mode === "planner") return true;
  const text = String(query || "").toLowerCase();
  const continuation = /(المشروع|مشروع|المشاريع|نكمل|نكملو|وين وصلنا|الخطوة التالية|التقدم|project|continue|where were we|next step|progress)/i.test(text);
  if (continuation) return true;
  const words = text.split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2);
  if (!words.length) return false;
  return (Array.isArray(projects) ? projects : []).some(p => {
    const fields = [p.title, p.goal, p.summary, p.next_step].join(" ").toLowerCase();
    return words.some(word => fields.includes(word));
  });
}

function formatProjectContext(projects) {
  return (Array.isArray(projects) ? projects : [])
    .map((p, i) => [
      (i + 1) + ". " + cleanProject(p.title, 120),
      "Goal: " + cleanProject(p.goal, 500),
      "Status: " + cleanProject(p.status, 30),
      p.summary ? "Progress: " + cleanProject(p.summary, 900) : "",
      p.next_step ? "Next step: " + cleanProject(p.next_step, 500) : ""
    ].filter(Boolean).join("\n"))
    .join("\n\n");
}

module.exports = { cleanProject, rankProjects, formatProjectContext, mayNeedProjectContext, shouldLoadProjectContext };
