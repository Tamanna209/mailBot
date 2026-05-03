import "dotenv/config";
import { processEmails } from "./processEmails.js";

async function main() {
  const { results, summary } = await processEmails({ writeLog: true });

  console.log(`Processing ${summary.total} emails...`);

  for (const r of results) {
    console.log(`Email ${r.id} (${r.from})`);
    console.log(`Subject: ${r.subject}`);
    console.log(`Category: ${r.category}`);
    console.log(`Reply: ${r.replyLabel}`);
    console.log("");
  }

  console.log(`Log saved to bot_log.txt`);
  console.log(`Summary: ${summary.summaryText}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
