export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Only web and mail links go out; anything else is dropped.
export const safeUrl = (u) => {
  const s = String(u || "").trim();
  if (/^mailto:[^\s]+$/i.test(s)) return s;
  try { const x = new URL(s); return x.protocol === "https:" || x.protocol === "http:" ? x.href : ""; } catch (_) { return ""; }
};

// ==words== show in colour on the site. Everything else is plain text.
export const rich = (s) => esc(s).replace(/==([^=\n][^\n]*?)==/g, "<mark>$1</mark>");
export const plain = (s) => String(s ?? "").replace(/==([^=\n][^\n]*?)==/g, "$1");

// Plain text to HTML: blank lines make paragraphs, "- " lines make bullets.
export function storyHTML(text) {
  const blocks = String(text || "").trim().split(/\n\s*\n/).filter(Boolean);
  return blocks.map((b) => {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.every((l) => /^[-•]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${rich(l.replace(/^[-•]\s+/, ""))}</li>`).join("")}</ul>`;
    return `<p>${lines.map(rich).join("<br>")}</p>`;
  }).join("");
}
