function cleanName(v, max) {
  return String(v || "").replace(/[\u0000-\u001f\u007f<>`"'\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

// User-authored data (memories, documents). Keep apostrophes; strip controls and markup.
function plainData(v, max) {
  return String(v || "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

module.exports = { cleanName, plainData };
