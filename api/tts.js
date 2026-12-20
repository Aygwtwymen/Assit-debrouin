// Server-side Gemini text-to-speech proxy. The API key never reaches the browser.
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: { message: "Method not allowed." } });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: { message: "Voice output is not configured on the server." } });
  }

  try {
    const text = req.body && typeof req.body.text === "string" ? req.body.text.trim() : "";
    const language = req.body && req.body.language === "en" ? "en" : "ar";
    if (!text || text.length > 3500) {
      return res.status(400).json({ error: { message: "Text is empty or too long for speech." } });
    }

    const model = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } }
          }
        })
      }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data && data.error && data.error.message;
      console.error("Gemini TTS error:", response.status, detail || "Unknown TTS error");
      const status = response.status === 429 ? 429 : response.status === 403 || response.status === 401 ? 503 : 502;
      return res.status(status).json({
        error: { message: status === 429
          ? "وصل إخراج الصوت إلى حد الاستخدام المتاح حالياً. حاول لاحقاً."
          : status === 503
            ? "مفتاح Gemini لا يملك صلاحية استخدام نموذج الصوت أو يحتاج إلى إعداد."
            : "تعذر على خدمة الصوت إنشاء الرد حالياً." }
      });
    }

    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const audioPart = Array.isArray(parts) && parts.find(part => part.inlineData && part.inlineData.data);
    if (!audioPart) {
      console.error("Gemini TTS returned no audio data.");
      return res.status(502).json({ error: { message: "The speech service returned no audio." } });
    }

    return res.status(200).json({
      audio: audioPart.inlineData.data,
      mimeType: audioPart.inlineData.mimeType || "audio/wav"
    });
  } catch (error) {
    console.error("Hiwar TTS function error:", error && error.message);
    return res.status(500).json({ error: { message: "Unexpected voice service error." } });
  }
};
