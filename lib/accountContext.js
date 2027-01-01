const { fetchT } = require("./http");
const { supabaseConfig } = require("./supabase");
const { plainData } = require("./text");
const { rankProjects, formatProjectContext, mayNeedProjectContext, shouldLoadProjectContext } = require("./projects");

async function resolveUser(accessToken) {
  if (!accessToken) return null;
  const { url, key } = supabaseConfig();
  try {
    const response = await fetchT(url + "/auth/v1/user", {
      headers: { apikey: key, Authorization: "Bearer " + accessToken }
    }, 8000);
    if (!response.ok) return null;
    const user = await response.json();
    if (!user || !user.id) return null;
    return { id: user.id, url, key, accessToken };
  } catch (error) {
    console.error("Hiwar auth lookup:", error && error.message);
    return null;
  }
}

async function memoryBlock(user, latestText) {
  if (!user) return "";
  try {
    const memoryUrl = user.url + "/rest/v1/memories?select=content,category&user_id=eq." +
      encodeURIComponent(user.id) + "&order=updated_at.desc&limit=50";
    const response = await fetchT(memoryUrl, {
      headers: { apikey: user.key, Authorization: "Bearer " + user.accessToken }
    }, 8000);
    if (!response.ok) return "";
    const memories = await response.json();
    if (!Array.isArray(memories) || !memories.length) return "";
    const words = new Set(String(latestText || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2));
    const seen = new Set();
    return memories
      .filter(item => {
        const key = String(item.content || "").trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((item, index) => {
        const text = String(item.content || "").toLowerCase();
        let score = 0;
        for (const word of words) if (text.includes(word)) score += 2;
        if (/identity|profile|preference|goal/i.test(String(item.category || ""))) score += 1;
        return { item, score: score - index * 0.01 };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((entry, index) =>
        (index + 1) + ". [" + plainData(entry.item.category || "general", 40) + "] " + plainData(entry.item.content, 800)
      )
      .join("\n");
  } catch (error) {
    console.error("Hiwar memory lookup:", error && error.message);
    return "";
  }
}


async function projectBlock(user, latestText, mode) {
  if (!user) return "";
  try {
    const url = user.url + "/rest/v1/projects?select=title,goal,status,summary,next_step,updated_at&user_id=eq." +
      encodeURIComponent(user.id) + "&order=updated_at.desc&limit=30";
    const response = await fetchT(url, {
      headers: { apikey: user.key, Authorization: "Bearer " + user.accessToken }
    }, 8000);
    if (!response.ok) return "";
    const projects = await response.json();
    if (!Array.isArray(projects) || !projects.length) return "";
    // Keep a small amount of active project context available on every turn so Hiwar can
    // notice relevant unfinished work without making the user reintroduce the project.
    // When the message clearly concerns a project, rank across all saved projects instead.
    const relevant = shouldLoadProjectContext(projects, latestText, mode);
    const selected = relevant
      ? rankProjects(projects, latestText)
      : projects.filter(project => project.status === "active").slice(0, 3);
    return formatProjectContext(selected);
  } catch (error) {
    console.error("Hiwar project context:", error && error.message);
    return "";
  }
}

module.exports = { resolveUser, memoryBlock, projectBlock };

