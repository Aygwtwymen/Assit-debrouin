const { fetchT } = require("./http");
const { uniqueUrls, appendSources } = require("./sources");

async function groqComplete({ apiKey, model, messages, search }) {
  const payload = {
    model,
    messages,
    temperature: 0.55,
    max_completion_tokens: 4096
  };
  if (search) {
    payload.tools = [{ type: "browser_search" }];
    payload.tool_choice = "required";
    payload.reasoning_effort = "low";
  }
  const response = await fetchT("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data && data.error && data.error.message;
    return { ok: false, status: response.status, message: message || "Groq error" };
  }
  const choice = data.choices && data.choices[0] && data.choices[0].message;
  const answer = choice && typeof choice.content === "string" ? choice.content.trim() : "";
  if (!answer) return { ok: false, status: 502, message: "empty" };
  const urls = uniqueUrls(choice.executed_tools || choice.tool_calls || choice.annotations || "");
  return { ok: true, answer: appendSources(answer, urls) };
}

module.exports = { groqComplete };
