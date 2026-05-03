import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClassifyChain } from "./classifyChain.js";
import { parseCategory } from "./parseCategory.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
export const EMAILS_PATH = join(ROOT, "emails.json");
export const LOG_PATH = join(ROOT, "bot_log.txt");

export function replyFor(category) {
  if (category === "complaint") {
    return (
      "We are sorry for the trouble you faced. Our support team will contact you within 24 hours " +
      "to help resolve the issue."
    );
  }
  if (category === "inquiry") {
    return (
      "Thank you for your interest. Our premium plan is $49 per month. " +
      "We also offer a discount when you choose yearly billing — reply if you want the yearly quote."
    );
  }
  return "";
}

function ts() {
  return new Date().toISOString();
}

/**
 * @param {{ writeLog?: boolean }} [options]
 * @returns {Promise<{
 *   results: Array<{ id: number, from: string, subject: string, body: string, category: string, sendReply: boolean, replyBody: string, replyLabel: string, rawModelOutput: string }>,
 *   summary: { total: number, spamIgnored: number, repliesSent: number, summaryText: string },
 *   logText: string
 * }>}
 */
export async function processEmails(options = {}) {
  const writeLog = options.writeLog !== false;

  const raw = readFileSync(EMAILS_PATH, "utf8");
  /** @type {{ id: number, from: string, subject: string, body: string }[]} */
  const emails = JSON.parse(raw);

  const chain = createClassifyChain();
  const results = [];
  let spamIgnored = 0;
  let repliesSent = 0;
  const logParts = [];

  for (const email of emails) {
    const from = String(email.from || "").trim();
    const subject = String(email.subject || "");
    const body = String(email.body || "");

    const llmOut = await chain.invoke({ subject, body });
    const rawModelOutput = typeof llmOut === "string" ? llmOut : String(llmOut);
    const category = parseCategory(rawModelOutput);

    const sendReply = category !== "spam";
    if (sendReply) repliesSent += 1;
    else spamIgnored += 1;

    const replyBody = sendReply ? replyFor(category) : "";
    const replyLabel = sendReply ? "Sent" : "Not sent (ignored)";

    results.push({
      id: email.id,
      from,
      subject,
      body,
      category,
      sendReply,
      replyBody,
      replyLabel,
      rawModelOutput,
    });

    logParts.push(
      [
        `[${ts()}] id=${email.id} from=${from}`,
        `  category=${category} reply=${sendReply ? "sent" : "not_sent"}`,
        sendReply ? `  reply_text=${JSON.stringify(replyBody)}` : "",
        "",
      ]
        .filter(Boolean)
        .join("\n") + "\n",
    );
  }

  const summaryText = `${emails.length} processed, ${spamIgnored} spam ignored, ${repliesSent} replies sent`;
  logParts.push(`[${ts()}] SUMMARY: ${summaryText}\n`);
  const logText = logParts.join("");

  if (writeLog) {
    writeFileSync(LOG_PATH, logText, "utf8");
  }

  return {
    results,
    summary: {
      total: emails.length,
      spamIgnored,
      repliesSent,
      summaryText,
    },
    logText,
  };
}
