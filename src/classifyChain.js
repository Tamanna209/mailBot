import { PromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda } from "@langchain/core/runnables";
import { InferenceClient } from "@huggingface/inference";
import { ollamaChat } from "./ollamaChat.js";

const CLASSIFY_TEMPLATE = `You are an email classifier. Choose exactly one label: complaint, inquiry, spam.

Definitions:
- complaint: user reports a problem, defect, or something not working.
- inquiry: user asks a question or wants information (e.g. pricing, plans, features).
- spam: scams, fake lottery/prizes, phishing tone, or obvious junk promotion.

Subject: {subject}
Body: {body}

Respond with ONLY valid JSON (no markdown fences, no explanation): {{"category":"complaint"}}
where "category" is exactly one of: complaint, inquiry, spam.`;

const DEFAULT_TRY_MODELS = [
  "HuggingFaceTB/SmolLM2-1.7B-Instruct",
  "Qwen/Qwen2.5-0.5B-Instruct",
  "mistralai/Mistral-7B-Instruct-v0.2",
  "google/gemma-2-2b-it",
];

function parseModelList() {
  const raw = process.env.MODEL_ID?.trim();
  const fromEnv = raw
    ? raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const seen = new Set();
  const out = [];
  for (const id of [...fromEnv, ...DEFAULT_TRY_MODELS]) {
    if (!seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

function isModelNotSupported(err) {
  const code = err?.httpResponse?.body?.error?.code;
  const msg = String(err?.httpResponse?.body?.error?.message ?? "");
  return (
    code === "model_not_supported" ||
    msg.includes("not supported by any provider you have enabled")
  );
}

function formatProviderError(err, model) {
  const body = err?.httpResponse?.body;
  const detail =
    typeof body === "object" && body !== null
      ? JSON.stringify(body, null, 2)
      : String(body ?? "");
  return new Error(
    `Hugging Face chatCompletion failed for model "${model}". ${detail || err?.message || err}`,
  );
}

function hfChatProviderArg() {
  const p =
    process.env.HF_CHAT_PROVIDER?.trim() ||
    process.env.HF_INFERENCE_PROVIDER?.trim() ||
    "";
  if (!p || p === "auto") return undefined;
  return p;
}

/**
 * If `OLLAMA_MODEL` is set, uses local Ollama (no Hugging Face router).
 * Otherwise uses HF `chatCompletion` with optional `HF_CHAT_PROVIDER` / `HF_INFERENCE_PROVIDER`.
 */
export function createClassifyChain() {
  const prompt = PromptTemplate.fromTemplate(CLASSIFY_TEMPLATE);

  const ollamaModel = process.env.OLLAMA_MODEL?.trim();
  const ollamaBase = process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434";

  if (ollamaModel) {
    const llm = RunnableLambda.from(async (/** @type {string} */ formattedPrompt) => {
      return ollamaChat(ollamaBase, ollamaModel, formattedPrompt);
    });
    return prompt.pipe(llm);
  }

  const apiKey = process.env.HUGGINGFACEHUB_API_KEY || process.env.HF_TOKEN;
  if (!apiKey) {
    throw new Error(
      "Set OLLAMA_MODEL for local Ollama, or set HUGGINGFACEHUB_API_KEY / HF_TOKEN for Hugging Face. See .env.example",
    );
  }

  const client = new InferenceClient(apiKey);
  const provider = hfChatProviderArg();

  let resolvedModel = null;

  const llm = RunnableLambda.from(async (/** @type {string} */ formattedPrompt) => {
    const tryModels = resolvedModel ? [resolvedModel] : parseModelList();
    let lastErr = null;

    for (const model of tryModels) {
      try {
        const payload = {
          model,
          messages: [{ role: "user", content: formattedPrompt }],
          max_tokens: 128,
          temperature: 0.01,
          ...(provider ? { provider } : {}),
        };
        const res = await client.chatCompletion(payload);
        resolvedModel = model;
        const content = res.choices?.[0]?.message?.content;
        return typeof content === "string" ? content : "";
      } catch (e) {
        lastErr = e;
        if (resolvedModel) {
          throw formatProviderError(e, model);
        }
        if (isModelNotSupported(e)) {
          if (process.env.DEBUG_HF === "1") {
            console.warn(`[HF] skip model (not supported): ${model}`);
          }
          continue;
        }
        const status = e?.httpResponse?.status;
        if (status >= 400 && status < 600) {
          if (process.env.DEBUG_HF === "1") {
            console.warn(`[HF] skip model (HTTP ${status}): ${model}`);
          }
          continue;
        }
        throw formatProviderError(e, model);
      }
    }

    throw new Error(
      `No Hugging Face chat model worked. Tried: ${tryModels.join(", ")}.\n` +
        `Fix: (1) Install [Ollama](https://ollama.com), run \`ollama pull llama3.2\`, set OLLAMA_MODEL=llama3.2 in .env — **recommended**.\n` +
        `Or (2) adjust models / providers on https://huggingface.co/settings/inference-providers\n` +
        (lastErr ? `Last error: ${lastErr.message}` : ""),
    );
  });

  return prompt.pipe(llm);
}
