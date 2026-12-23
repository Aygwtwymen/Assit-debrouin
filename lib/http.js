async function fetchT(url, options, ms) {
  const opts = Object.assign({}, options || {});
  if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) opts.signal = AbortSignal.timeout(ms || 30000);
  return fetch(url, opts);
}

module.exports = { fetchT };
