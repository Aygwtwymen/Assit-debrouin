// Vercel Serverless Function — Gemini proxy.
// The API key is read only from Vercel Environment Variables and is never
// returned to the browser. Frontend sends an array of { role, content }.
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: { message: "Method not allowed." } });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: { message: "Hiwar is not configured yet. The site owner must add GEMINI_API_KEY in Vercel settings." }
    });
  }

  try {
    const messages = Array.isArray(req.body) ? req.body : req.body && req.body.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30) {
      return res.status(400).json({ error: { message: "Invalid chat history." } });
    }

    const contents = [];
    let systemText = "You are Hiwar, a helpful, accurate and thoughtful AI assistant. Reply in the same language as the user. Use clear Markdown formatting when useful. If you are unsure, say so.";
    for (const m of messages) {
      if (!m || !["user", "assistant", "model", "system"].includes(m.role) || typeof m.content !== "string") continue;
      if (m.role === "system") {
        systemText += "\n\n" + m.content.slice(0, 4000);
        continue;
      }
      const role = m.role === "assistant" || m.role === "model" ? "model" : "user";
      const content = m.content.slice(0, 12000);
      if (!content.trim()) continue;
      // Gemini expects alternating user/model turns. Merge consecutive turns.
      const last = contents[contents.length - 1];
      if (last && last.role === role) last.parts[0].text += "\n\n" + content;
      else contents.push({ role, parts: [{ text: content }] });
    }

    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return res.status(400).json({ error: { message: "A user message is required." } });
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 2048 }
        })
      }
    );

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = data && data.error && data.error.message;
      console.error("Gemini API error:", upstream.status, providerMessage || "Unknown provider error");
      const status = upstream.status === 429 ? 429 : upstream.status === 401 || upstream.status === 403 ? 503 : 502;
      return res.status(status).json({
        error: { message: status === 429
          ? "Hiwar is busy right now. Please wait a moment and try again."
          : "The AI service could not complete the request. Please check the server configuration and try again." }
      });
    }

    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const answer = Array.isArray(parts) ? parts.map(p => p.text || "").join("") : "";
    if (!answer) {
      return res.status(502).json({ error: { message: "The AI returned an empty response. Please try again." } });
    }

    return res.status(200).json({
      choices: [{ message: { role: "assistant", content: answer } }]
    });
  } catch (error) {
    console.error("Hiwar function error:", error && error.message);
    return res.status(500).json({ error: { message: "Unexpected server error. Please try again." } });
  }
};
