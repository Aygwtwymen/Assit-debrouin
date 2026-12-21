// Optional image generation. Requires GEMINI_API_KEY and an image-capable
// model in IMAGE_MODEL (default gemini-2.5-flash-image). Without them the
// endpoint returns 501 so the UI can say the feature is not enabled.
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: { message: "Method not allowed." } }); }
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.IMAGE_MODEL || "gemini-2.5-flash-image";
  if (!apiKey) return res.status(501).json({ error: { message: "Image generation is not enabled: set GEMINI_API_KEY and IMAGE_MODEL in Vercel." } });
  const prompt = req.body && typeof req.body.prompt === "string" ? req.body.prompt.trim().slice(0, 1000) : "";
  if (!prompt) return res.status(400).json({ error: { message: "Prompt required." } });
  try {
    const opts = {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    };
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) opts.signal = AbortSignal.timeout(60000);
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", opts);
    const data = await r.json().catch(() => ({}));
    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts || [];
    const img = parts.find(p => p.inlineData && p.inlineData.data) || parts.find(p => p.inline_data && p.inline_data.data);
    if (!r.ok || !img) return res.status(502).json({ error: { message: "Image model unavailable or returned no image. Check IMAGE_MODEL and quota." } });
    const inline = img.inlineData || img.inline_data;
    return res.status(200).json({ image: inline.data, mimeType: inline.mimeType || inline.mime_type || "image/png" });
  } catch (e) {
    return res.status(502).json({ error: { message: "Image generation failed. Try again." } });
  }
};
