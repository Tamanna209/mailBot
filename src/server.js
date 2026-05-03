import "dotenv/config";
import express from "express";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { processEmails, EMAILS_PATH } from "./processEmails.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PUBLIC_DIR = join(ROOT, "public");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "512kb" }));
app.use(express.static(PUBLIC_DIR));

app.get("/api/emails", (_req, res) => {
  try {
    const raw = readFileSync(EMAILS_PATH, "utf8");
    const emails = JSON.parse(raw);
    res.json({ emails });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

app.post("/api/run", async (_req, res) => {
  try {
    const out = await processEmails({ writeLog: true });
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
});

app.listen(PORT, () => {
  console.log(`Email responder UI: http://127.0.0.1:${PORT}`);
});
