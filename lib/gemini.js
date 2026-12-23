const { fetchT } = require("./http");
const { geminiSources } = require("./sources");

async function callModel(apiKey, modelName, systemText, contents, withSearch) {
  const response = await fetchT(
    "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelName) + ":generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        ...(withSearch ? { tools: [{ googleSearch: {} }] } : {}),
        generationConfig: { temperature: 0.55, maxOutputTokens: 4096 }
      })
    }
  );
  return { response, data: await response.json().catch(() => ({})) };
}

async function geminiComplete({ apiKey, model, systemText, contents, search }) {
  let searchDropped = false;
  let { response, data } = await callModel(apiKey, model, systemText, contents, search);
  if (!response.ok && response.status === 429 && search) {
    console.error("Search grounding quota hit; retrying without search.");
    ({ response, data } = await callModel(apiKey, model, systemText, contents, false));
    searchDropped = response.ok;
  }
  if (!response.ok && response.status === 429 && !/flash-lite/i.test(model)) {
    console.error("Model quota hit; retrying with Flash-Lite.");
    ({ response, data } = await callModel(apiKey, "gemini-2.5-flash-lite", systemText, contents, false));
    searchDropped = searchDropped || (search && response.ok);
  }
  if (!response.ok) {
    const providerMessage = data && data.error && data.error.message;
    console.error("Gemini API error:", response.status, providerMessage || "Unknown provider error");
    return { ok: false, status: response.status, providerMessage: providerMessage || "" };
  }
  const candidate = data.candidates && data.candidates[0];
  const parts = candidate && candidate.content && candidate.content.parts;
  let answer = Array.isArray(parts) ? parts.map(part => part.text || "").join("").trim() : "";
  if (!answer) return { ok: false, status: 502, providerMessage: "empty" };
  const sources = geminiSources(candidate);
  if (sources.lines.length) {
    answer += "\n\n**المصادر**\n" + sources.lines.join("\n");
    if (sources.queries.length) answer += "\n\n_بحثت عن: " + sources.queries.join("، ") + "_";
  } else if (search && !searchDropped) {
    answer += "\n\n(لم تُرجع عملية البحث مصادر ويب قابلة للإرفاق.)";
  }
  if (searchDropped) answer += "\n\n(ملاحظة: حصة البحث على الإنترنت نفدت مؤقتاً، فهذه الإجابة من معرفة النموذج دون بحث مباشر.)";
  return { ok: true, answer };
}

module.exports = { geminiComplete };
