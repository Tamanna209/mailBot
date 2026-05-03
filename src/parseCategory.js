const ALLOWED = new Set(["complaint", "inquiry", "spam"]);

/**
 * @param {string} raw
 * @returns {"complaint"|"inquiry"|"spam"}
 */
export function parseCategory(raw) {
  const text = (raw || "").trim();

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const obj = JSON.parse(jsonMatch[0]);
      const c = String(obj.category || "").toLowerCase().trim();
      if (ALLOWED.has(c)) return c;
    } catch {
      // fall through
    }
  }

  const lower = text.toLowerCase();
  for (const label of ALLOWED) {
    if (lower.includes(`"category":"${label}"`) || lower.includes(`category:${label}`)) {
      return label;
    }
  }

  const words = lower.split(/[^a-z]+/).filter(Boolean);
  for (const label of ALLOWED) {
    if (words.includes(label)) return label;
  }

  return "inquiry";
}
