module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ready: false });
  }
  return res.status(200).json({ ready: Boolean(process.env.GEMINI_API_KEY) });
};
