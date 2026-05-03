const $ = (sel) => document.querySelector(sel);

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function categoryClass(cat) {
  if (cat === "complaint") return "badge-complaint";
  if (cat === "inquiry") return "badge-inquiry";
  if (cat === "spam") return "badge-spam";
  return "";
}

async function loadEmailsPreview() {
  const el = $("#emails-preview");
  el.innerHTML = "<p class=\"hint\">Loading…</p>";
  try {
    const r = await fetch("/api/emails");
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || r.statusText);
    const { emails } = data;
    el.innerHTML = emails
      .map(
        (e) => `
      <article class="email-card">
        <strong>Email ${escapeHtml(String(e.id))}</strong> · ${escapeHtml(String(e.from || ""))}
        <div class="sub">${escapeHtml(String(e.subject || ""))}</div>
        <div class="body">${escapeHtml(String(e.body || ""))}</div>
      </article>`,
      )
      .join("");
  } catch (err) {
    el.innerHTML = `<p class="hint">Could not load emails: ${escapeHtml(String(err.message))}</p>`;
  }
}

function setRunning(running) {
  const btn = $("#btn-run");
  const text = btn.querySelector(".btn-text");
  const spin = btn.querySelector(".btn-spinner");
  btn.disabled = running;
  text.textContent = running ? "Running…" : "Run bot";
  spin.hidden = !running;
}

$("#btn-run").addEventListener("click", async () => {
  $("#error-banner").hidden = true;
  setRunning(true);
  try {
    const r = await fetch("/api/run", { method: "POST" });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || r.statusText);

    const { results, summary, logText } = data;
    const sec = $("#section-results");
    sec.hidden = false;
    sec.classList.remove("panel-hidden");

    $("#summary-bar").innerHTML = `
      <span class="pill pill-accent">${summary.total} processed</span>
      <span class="pill">${summary.spamIgnored} spam ignored</span>
      <span class="pill">${summary.repliesSent} replies sent</span>
    `;

    $("#results-body").innerHTML = results
      .map(
        (row) => `
      <tr>
        <td>${escapeHtml(String(row.id))}</td>
        <td>${escapeHtml(row.from)}</td>
        <td>${escapeHtml(row.subject)}</td>
        <td><span class="badge ${categoryClass(row.category)}">${escapeHtml(row.category)}</span></td>
        <td>${escapeHtml(row.replyLabel)}</td>
      </tr>`,
      )
      .join("");

    $("#log-pre").textContent = logText || "";
  } catch (err) {
    const b = $("#error-banner");
    b.textContent = String(err.message || err);
    b.hidden = false;
  } finally {
    setRunning(false);
  }
});

loadEmailsPreview();
