# Email Auto-Responder Bot (Node + LangChain.js + Hugging Face)

Reads `emails.json`, classifies each email with **Ollama** or **Hugging Face** via LangChain, applies reply rules, writes `bot_log.txt`, and prints progress to the console. A small **web UI** (`npm run web`) lets you demo the same flow in the browser.

## What you need (pick one)

### A) Local Ollama — **recommended** if Hugging Face router errors persist

1. Install [Ollama](https://ollama.com) and start it.
2. In a terminal: `ollama pull llama3.2` (or another small instruct model).
3. In `.env` set **`OLLAMA_MODEL=llama3.2`** (and optionally `OLLAMA_BASE_URL`). You do **not** need `HUGGINGFACEHUB_API_KEY` for this path.

### B) Hugging Face (cloud)

1. Free account + **Access Token** under [Settings → Access Tokens](https://huggingface.co/settings/tokens).
2. [Inference Providers](https://huggingface.co/settings/inference-providers) — enable providers; routing is account-specific and can still reject models.
3. Gated models: accept the license on the model card on the Hub.

## Setup

```bash
cd email-responder
copy .env.example .env
```

Edit `.env`: either **`OLLAMA_MODEL`** (local) or **`HUGGINGFACEHUB_API_KEY`** (cloud). See `.env.example`.

If Hugging Face returns **`model_not_supported`** or generic HTTP failures for every model, use **Option A (Ollama)** — the assignment allows free local inference.

Optional: `DEBUG_HF=1` logs which HF models are skipped. `HF_CHAT_PROVIDER` / `HF_INFERENCE_PROVIDER` can pin a provider when using HF (advanced).

The Hugging Face LangChain integration needs **`@huggingface/inference`** (it is listed in `package.json`). If you see “Please install huggingface…”, run `npm install` again from this folder.

```bash
npm install
npm start
```

## Web UI (demo for friends)

```bash
npm run web
```

Open **http://127.0.0.1:3000** (or set `PORT`). Click **Run bot** — it calls the same pipeline as `npm start`, updates `bot_log.txt`, and shows results + log on the page. Keep **Ollama running** if you use `OLLAMA_MODEL`.

## Local model (Ollama)

Set **`OLLAMA_MODEL`** in `.env` (see Option A above). Implementation: `src/ollamaChat.js` + branch in `src/classifyChain.js`. Unset `OLLAMA_MODEL` to use Hugging Face again.

## Files

| File | Role |
|------|------|
| `src/emailBot.js` | CLI: same pipeline + console |
| `src/server.js` | Express: static UI + `/api/emails`, `/api/run` |
| `src/processEmails.js` | Shared: classify, rules, log text |
| `src/classifyChain.js` | LangChain prompt + Ollama or HF chat |
| `src/ollamaChat.js` | Local Ollama `/api/chat` helper |
| `src/parseCategory.js` | Parse `complaint` / `inquiry` / `spam` from model output |
| `public/` | Static frontend (HTML/CSS/JS) |
| `emails.json` | Input emails |
| `bot_log.txt` | Generated log (created on run) |

## Rules (brief)

- **complaint** → apology + support within 24 hours  
- **inquiry** → $49/month + yearly discount mentioned  
- **spam** → no reply (logged as not sent)
