import { LIVE, loadPublic } from "./data.js";
import { CLUSTERS, KINDS } from "./seed.js";
import { Graph, colorOf } from "./graph.js";
import { $, $$, esc, safeUrl, storyHTML } from "./util.js";

const X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SECTIONS = new Set(["top", "work", "projects", "writing", "skills", "contact"]);
const LISTS = { work: ["work"], projects: ["project"], writing: ["writing", "making"] };

let data = { settings: {}, nodes: [], edges: [] };
let filter = "all";
let openId = null;
const byId = (id) => data.nodes.find((n) => n.id === id);

const g = new Graph($("#g"), {
  pad: 70, maxK: 1.7, zoomTo: 1.6, zoomNeedsKey: true, pan: false,
  ox: (W) => (W > 760 ? W * 0.17 : 0),
  onSelect: (n) => (n && n.d.kind !== "me" ? open(n.id) : n ? scrollTo("#work") : close()),
  onHover: (n) => litCards(n ? n.id : null),
});

function scrollTo(sel) { $(sel)?.scrollIntoView(); }

/* ---------- render ---------- */
function render() {
  const s = data.settings;
  document.title = s.name || "Portfolio";
  $("#brand").textContent = s.name || "";
  $("#name").textContent = s.name || "";
  $("#headline").textContent = s.headline || "";
  $("#intro").textContent = s.intro || "";
  $("#status").textContent = s.status || "";
  $("#c-title").textContent = s.contact_title || "Say hello.";
  $("#c-text").textContent = s.contact_text || "";
  $("#loc").textContent = s.location ? `Based in ${s.location}` : "";
  $("#yr").textContent = `© ${new Date().getFullYear()} ${s.name || ""}`;
  $("#c-links").innerHTML = linkButtons(s.links || [], true);

  const me = byId("me"); if (me) me.title = s.name || me.title;
  $("#filters").innerHTML = [`<button type="button" data-f="all" aria-pressed="true">Everything</button>`]
    .concat(Object.entries(CLUSTERS).map(([k, v]) => `<button type="button" data-f="${k}" aria-pressed="false"><i class="dot" style="--c:${v.color}"></i>${esc(v.name)}</button>`)).join("");

  const sorted = [...data.nodes].sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title));
  for (const [sec, kinds] of Object.entries(LISTS)) {
    const list = sorted.filter((n) => kinds.includes(n.kind));
    $(`#l-${sec}`).innerHTML = list.length ? list.map(card).join("") : `<p class="empty">Nothing here yet.</p>`;
    $(`#${sec}`).hidden = !list.length;
    $(`.bar a[href="#${sec}"]`).hidden = !list.length;
  }
  const skills = sorted.filter((n) => n.kind === "skill");
  $("#l-skills").innerHTML = skills.map((n) => `<button type="button" class="skill" data-id="${esc(n.id)}" style="--c:${colorOf(n)}" title="${esc(n.summary)}"><span class="dot ring"></span>${esc(n.title)}</button>`).join("");
  $("#skills").hidden = !skills.length;

  g.setData(data.nodes, data.edges);
  applyFilter();
}

const linkButtons = (links, first) => links.map((l, i) => {
  const u = safeUrl(l.url), label = esc(l.label || "Link");
  return u ? `<a class="btn${first && i === 0 ? " pri" : ""}" href="${esc(u)}" target="_blank" rel="noopener">${label} <span aria-hidden="true">↗</span></a>`
           : `<span class="btn off" title="Link coming soon">${label}</span>`;
}).join("");

function card(n) {
  const img = n.images[0] ? `<div class="img"><img src="${esc(n.images[0])}" alt="" loading="lazy"></div>` : "";
  return `<button type="button" class="card" data-id="${esc(n.id)}" style="--c:${colorOf(n)}">${img}<span class="in">
    <span class="meta"><i class="dot"></i>${esc(CLUSTERS[n.cluster]?.name || "")}${n.timeframe ? ` · ${esc(n.timeframe)}` : ""}</span>
    <h3>${esc(n.title) || "Untitled"}</h3>${n.role ? `<span class="role">${esc(n.role)}</span>` : ""}
    ${n.summary ? `<span class="sum">${esc(n.summary)}</span>` : ""}
    ${n.tags.length ? `<span class="tags">${n.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</span>` : ""}
  </span></button>`;
}

/* ---------- filter + hover link-up ---------- */
function applyFilter() {
  g.focus = filter === "all" ? null : new Set(g.nodes.filter((n) => n.d.cluster === filter && n.d.kind !== "me").map((n) => n.id));
  $$(".card,.skill").forEach((c) => { const d = byId(c.dataset.id); c.classList.toggle("dim", filter !== "all" && d && d.cluster !== filter); });
  $$("#filters button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === filter)));
}
function litCards(id) {
  const nb = id ? g.adj.get(id) : null;
  $$(".card,.skill").forEach((c) => c.classList.toggle("lit", !!nb && c.dataset.id === id));
}
$("#filters").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { filter = b.dataset.f; applyFilter(); } });
document.addEventListener("mouseover", (e) => {
  const c = e.target.closest(".card,.skill,.conn button");
  g.ext = c ? g.map.get(c.dataset.id) || null : null;
});

/* ---------- drawer ---------- */
function open(id, fromHash) {
  const d = byId(id); if (!d || d.kind === "me") return;
  openId = id; g.select(g.map.get(id) || null, false);
  const nb = [...(g.adj.get(id) || [])].filter((x) => x !== id).map(byId).filter((x) => x && x.kind !== "me");
  const imgs = d.images.filter(Boolean);
  const el = $("#drawer");
  el.innerHTML = `<button type="button" class="x" aria-label="Close">${X}</button>
    <p class="meta"><i class="dot${d.kind === "skill" ? " ring" : ""}" style="--c:${colorOf(d)}"></i>${esc(KINDS[d.kind] || "")}${d.timeframe ? ` · ${esc(d.timeframe)}` : ""}</p>
    <h2 id="d-title">${esc(d.title) || "Untitled"}</h2>
    ${d.role ? `<p class="role">${esc(d.role)}</p>` : ""}
    ${imgs.length ? `<div class="gal${imgs.length === 1 ? " one" : ""}">${imgs.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")}</div>` : ""}
    ${d.summary ? `<p class="sum">${esc(d.summary)}</p>` : ""}
    ${d.story ? `<div class="story">${storyHTML(d.story)}</div>` : ""}
    ${d.tags.length ? `<div class="tags">${d.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
    ${d.links.length ? `<div class="links">${linkButtons(d.links, true)}</div>` : ""}
    ${nb.length ? `<h3>Connected to</h3><div class="conn">${nb.map((n) => `<button type="button" data-id="${esc(n.id)}" style="--c:${colorOf(n)}"><i class="dot${n.kind === "skill" ? " ring" : ""}"></i>${esc(n.title)}</button>`).join("")}</div>` : ""}`;
  el.scrollTop = 0; el.classList.add("on"); el.setAttribute("aria-hidden", "false");
  $("#scrim").hidden = innerWidth > 760;
  if (!fromHash && location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
  el.focus({ preventScroll: true });
}
function close() {
  if (!openId) return;
  const last = openId; openId = null;
  $("#drawer").classList.remove("on"); $("#drawer").setAttribute("aria-hidden", "true"); $("#scrim").hidden = true;
  g.select(null, false);
  if (location.hash === `#${last}`) history.replaceState(null, "", location.pathname + location.search);
  $(`.card[data-id="${CSS.escape(last)}"]`)?.focus({ preventScroll: true });
}
$("#drawer").addEventListener("click", (e) => {
  if (e.target.closest(".x")) return close();
  const b = e.target.closest("[data-id]"); if (b) open(b.dataset.id);
});
$("#scrim").addEventListener("click", close);
document.addEventListener("click", (e) => { const c = e.target.closest(".card,.skill"); if (c) open(c.dataset.id); });
addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h && !SECTIONS.has(h) && byId(h)) open(h, true); else if (openId && !h) close();
}
addEventListener("hashchange", route);

/* ---------- start ---------- */
(async () => {
  if (!LIVE) $("#pv").hidden = false;
  try { data = await loadPublic(); }
  catch (err) { const e = $("#err"); e.textContent = "The content couldn't load right now. Try again in a moment."; e.hidden = false; console.error(err); return; }
  if (LIVE) data.nodes = data.nodes.filter((n) => n.public);
  else { data.nodes = data.nodes.filter((n) => n.public); const ids = new Set(data.nodes.map((n) => n.id)); data.edges = data.edges.filter(([a, b]) => ids.has(a) && ids.has(b)); }
  render(); g.start(); route();
})();
