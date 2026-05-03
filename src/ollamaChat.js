/**
 * LangChain `PromptTemplate.pipe(...)` passes a **StringPromptValue** object, not a raw string.
 * Ollama requires `messages[].content` to be a string — JSON.stringify would otherwise embed an object.
 * @param {unknown} x
 */
function promptOutputToString(x) {
  if (typeof x === "string") return x;
  if (x != null && typeof x === "object" && "value" in x && typeof x.value === "string") {
    return x.value;
  }
  if (x != null && typeof x.toString === "function") {
    const s = x.toString();
    if (typeof s === "string" && s !== "[object Object]") return s;
  }
  return String(x ?? "");
}

/**
 * @param {string} baseUrl e.g. http://127.0.0.1:11434
 * @param {string} model e.g. llama3.2
 * @param {unknown} userContent LangChain prompt output (string or StringPromptValue)
 */
export async function ollamaChat(baseUrl, model, userContent) {
  const userText = promptOutputToString(userContent);
  const url = `${baseUrl.replace(/\/$/, "")}/api/chat`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: userText }],
      stream: false,
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Ollama ${res.status} at ${url}: ${text.slice(0, 500)}`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Ollama: invalid JSON: ${text.slice(0, 200)}`);
  }
  const content = data?.message?.content;
  return typeof content === "string" ? content : "";
}
