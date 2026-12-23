const { fetchT } = require("./http");

function countFromContentRange(header) {
  if (!header || header.indexOf("/") === -1) return null;
  const total = String(header).split("/").pop();
  if (!total || total === "*") return null;
  const count = Number(total);
  return Number.isFinite(count) ? count : null;
}

function dailyLimit() {
  const parsed = Number(process.env.HIWAR_DAILY_LIMIT || 200);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 200;
}

// Fail open when the usage table is not installed yet, so chat keeps working.
async function checkDaily(user) {
  if (!user) return { ok: true, track: false };
  const limit = dailyLimit();
  const day = new Date().toISOString().slice(0, 10);
  try {
    const url = user.url + "/rest/v1/api_usage?select=id&user_id=eq." + encodeURIComponent(user.id) + "&day=eq." + day;
    const response = await fetchT(url, {
      headers: {
        apikey: user.key,
        Authorization: "Bearer " + user.accessToken,
        Prefer: "count=exact",
        Range: "0-0"
      }
    }, 8000);
    if (!response.ok) return { ok: true, track: false, skipped: true };
    const count = countFromContentRange(response.headers.get("content-range"));
    if (count == null) return { ok: true, track: false, skipped: true };
    if (count >= limit) return { ok: false, track: false, limit };
    return { ok: true, track: true, day };
  } catch (error) {
    console.error("Hiwar quota lookup:", error && error.message);
    return { ok: true, track: false, skipped: true };
  }
}

async function recordUsage(user, day) {
  if (!user || !day) return;
  try {
    await fetchT(user.url + "/rest/v1/api_usage", {
      method: "POST",
      headers: {
        apikey: user.key,
        Authorization: "Bearer " + user.accessToken,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({ user_id: user.id, day })
    }, 8000);
  } catch (error) {
    console.error("Hiwar quota write:", error && error.message);
  }
}

module.exports = { countFromContentRange, checkDaily, recordUsage, dailyLimit };
