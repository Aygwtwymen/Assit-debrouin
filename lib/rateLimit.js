const { fetchT } = require("./http");

const HITS = new Map();
const ANON_PER_MINUTE = 12;
const AUTH_PER_MINUTE = 30;

function clientIp(req) {
  const headers = (req && req.headers) || {};
  const real = headers["x-real-ip"];
  if (real) return String(real).split(",")[0].trim() || "unknown";
  const forwarded = headers["x-forwarded-for"];
  if (forwarded) {
    const parts = String(forwarded).split(",").map(s => s.trim()).filter(Boolean);
    // Closest hop to the platform, not the leftmost client-supplied value.
    if (parts.length) return parts[parts.length - 1];
  }
  return (req && req.socket && req.socket.remoteAddress) || "unknown";
}

function pruneMap(now) {
  if (HITS.size <= 4000) return;
  for (const [ip, stamps] of HITS) {
    const live = stamps.filter(t => now - t < 60000);
    if (!live.length) HITS.delete(ip);
    else HITS.set(ip, live);
    if (HITS.size <= 3000) break;
  }
}

function memoryHit(ip, authed) {
  const now = Date.now();
  const stamps = (HITS.get(ip) || []).filter(t => now - t < 60000);
  const limit = authed ? AUTH_PER_MINUTE : ANON_PER_MINUTE;
  if (stamps.length >= limit) {
    HITS.set(ip, stamps);
    pruneMap(now);
    return true;
  }
  stamps.push(now);
  HITS.set(ip, stamps);
  pruneMap(now);
  return false;
}

async function upstashHit(ip, authed) {
  const base = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!base || !token) return false;
  const limit = authed ? AUTH_PER_MINUTE : ANON_PER_MINUTE;
  const key = "hiwar:rl:" + ip;
  try {
    const incr = await fetchT(base.replace(/\/$/, "") + "/incr/" + encodeURIComponent(key), {
      headers: { Authorization: "Bearer " + token }
    }, 2500);
    const data = await incr.json().catch(() => ({}));
    const count = Number(data && data.result);
    if (!Number.isFinite(count)) return false;
    if (count === 1) {
      await fetchT(base.replace(/\/$/, "") + "/expire/" + encodeURIComponent(key) + "/60", {
        headers: { Authorization: "Bearer " + token }
      }, 2500);
    }
    return count > limit;
  } catch (error) {
    console.error("Hiwar rate-limit store:", error && error.message);
    return false;
  }
}

async function rateLimited(req, authed) {
  const ip = clientIp(req);
  if (memoryHit(ip, authed)) return true;
  return upstashHit(ip, authed);
}

module.exports = { clientIp, memoryHit, rateLimited, ANON_PER_MINUTE, AUTH_PER_MINUTE };
