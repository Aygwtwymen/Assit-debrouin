/* Pure merge helpers for account-synced chat history. */
(function (root) {
  "use strict";
  function fingerprint(message) {
    return String(message && message.role || "") + "\u0000" + String(message && message.content || "");
  }
  function mergeMessages(existing, incoming) {
    var result = Array.isArray(existing) ? existing.slice() : [];
    var ids = new Set(result.map(function (m) { return m && m.cloudId; }).filter(Boolean));
    var counts = new Map();
    result.forEach(function (m) {
      if (!m || m.cloudId) return;
      var key = fingerprint(m);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    var seen = new Map();
    (Array.isArray(incoming) ? incoming : []).forEach(function (message) {
      if (!message || typeof message !== "object") return;
      if (message.cloudId) {
        if (ids.has(message.cloudId)) return;
        ids.add(message.cloudId);
        result.push(message);
        return;
      }
      var key = fingerprint(message);
      var count = (seen.get(key) || 0) + 1;
      seen.set(key, count);
      if (count <= (counts.get(key) || 0)) return;
      result.push(message);
    });
    return result;
  }
  var api = { mergeMessages: mergeMessages };
  root.HiwarCloudSync = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : global);
