import { LIVE, loadPublic, paletteOf } from "./data.js";
import { CLUSTERS, KINDS, LOOKS, PALETTES, GRAPH_DEFAULTS, GRAPH_DISPLAY, GRAPH_FORCES } from "./seed.js";
import { Graph, colorOf, setPalette, GRAPH_LOOKS } from "./graph.js";
import { $, $$, esc, safeUrl, storyHTML, rich, plain } from "./util.js";

const X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const ICONS = {
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
};
const SECTIONS = new Set(["top", "work", "projects", "writing", "skills", "contact"]);
const LISTS = { work: ["work"], projects: ["project"], writing: ["writing", "making"] };

let data = { settings: {}, nodes: [], edges: [] };
let filter = "all";
let openId = null, lastFocus = null;
const byId = (id) => data.nodes.find((n) => n.id === id);

const g = new Graph($("#g"), {
  pad: 70, maxK: 1.7, zoomTo: 1.6, zoomNeedsKey: true, pan: false,
  ox: (W) => (W > 900 ? W * (data.settings.look === "b" ? 0.16 : 0.2) : 0),
  onSelect: (n) => (n && n.d.kind !== "me" ? open(n.id) : n ? $("#work")?.scrollIntoView() : close()),
  onHover: (n) => litCards(n ? n.id : null),
});

/* ---------- look and colours ---------- */
function applyLook() {
  const s = data.settings, b = document.body;
  if (!LIVE) { // the preview can try other looks with ?look=b&colors=daylight
    const q = new URLSearchParams(location.search);
    if (LOOKS[q.get("look")]) s.look = q.get("look");
    if (PALETTES[q.get("colors")]) s.colors = { ...PALETTES[q.get("colors")], name: q.get("colors") };
  }
  const pal = paletteOf(s);
  b.dataset.v = s.look;
  for (const k of ["sell", "build", "make"]) b.style.setProperty(`--${k}`, pal[k]);
  setPalette(pal);
  g.theme = GRAPH_LOOKS[s.look];
  $('meta[name="theme-color"]').content = g.theme.bg;
  $("#giant").textContent = (plain(s.name).split(/\s+/)[0] || "").toUpperCase();
}

/* ---------- render ---------- */
function render() {
  const s = data.settings;
  applyLook();
  document.title = plain(s.name) || "Portfolio";
  $("#brand").textContent = plain(s.name);
  $("#name").innerHTML = rich(s.name);
  $("#headline").innerHTML = rich(s.headline);
  $("#intro").innerHTML = rich(s.intro);
  $("#status").textContent = plain(s.status);
  $("#c-title").innerHTML = rich(s.contact_title || "Say hello.");
  $("#c-text").innerHTML = rich(s.contact_text);
  $("#loc").textContent = s.location ? `Based in ${plain(s.location)}` : "";
  $("#yr").textContent = `© ${new Date().getFullYear()} ${plain(s.name)}`;
  const cv = s.resume.url && s.resume.show;
  $("#c-links").innerHTML = linkButtons(s.links, true) + (cv ? `<button type="button" class="btn" data-open-cv>${ICONS.doc}${esc(s.resume.label)}</button>` : "");
  $$(".bar [data-open-cv]").forEach((b) => { b.hidden = !cv; b.textContent = s.resume.label; });

  const me = byId("me"); if (me) me.title = plain(s.name) || me.title;
  $("#filters").innerHTML = Object.entries(CLUSTERS).map(([k, v]) => `<button type="button" data-f="${k}" aria-pressed="false" style="--c:var(--${k})">${esc(v.name)}</button>`).join("");

  const sorted = [...data.nodes].sort((a, b) => b.highlight - a.highlight || a.sort - b.sort || a.title.localeCompare(b.title));
  for (const [sec, kinds] of Object.entries(LISTS)) {
    const list = sorted.filter((n) => kinds.includes(n.kind));
    $(`#l-${sec}`).innerHTML = list.length ? list.map(card).join("") : `<p class="empty">Nothing here yet.</p>`;
    $(`#${sec}`).hidden = !list.length;
    $(`.bar a[href="#${sec}"]`).hidden = !list.length;
  }
  const skills = sorted.filter((n) => n.kind === "skill");
  $("#l-skills").innerHTML = skills.map((n) => `<button type="button" class="skill gl${n.highlight ? " hl" : ""}" data-id="${esc(n.id)}" style="--c:${colorOf(n)}" title="${esc(plain(n.summary))}"><span class="dot"></span>${esc(plain(n.title))}</button>`).join("");
  $("#skills").hidden = !skills.length;

  g.P = { ...GRAPH_DEFAULTS, ...s.graph };
  g.setData(data.nodes, data.edges);
  $("#gs").hidden = !s.graph.open;
  $("#hint").textContent = "Drag a node, click to open it, Ctrl + scroll to zoom." + (s.graph.open ? " Open graph settings to play with the forces." : "");
  syncPanel();
  applyFilter();
}

function linkButtons(links, first) {
  return links.map((l, i) => {
    const u = safeUrl(l.url), label = esc(plain(l.label) || "Link");
    const ic = /instagram\.com/i.test(u) ? ICONS.instagram : /linkedin\.com/i.test(u) ? ICONS.linkedin : /^mailto:/i.test(u) ? ICONS.mail : "";
    return u ? `<a class="btn${first && i === 0 ? " pri" : ""}" href="${esc(u)}"${/^mailto:/i.test(u) ? "" : ' target="_blank" rel="noopener"'}>${ic}${label}</a>`
             : `<span class="btn off" title="Link coming soon">${label}</span>`;
  }).join("");
}

function card(n) {
  const img = n.images[0] ? `<span class="img"><img src="${esc(n.images[0])}" alt="" loading="lazy"></span>` : "";
  return `<button type="button" class="card gl${n.highlight ? " hl" : ""}" data-id="${esc(n.id)}" style="--c:${colorOf(n)}">${img}<span class="in">
    <span class="meta">${n.highlight ? `<span class="feat">Featured</span>` : ""}<span>${esc(KINDS[n.kind] || "")}</span><span aria-hidden="true">·</span><b>${esc(CLUSTERS[n.cluster]?.name || "")}</b>${n.timeframe ? `<span aria-hidden="true">·</span><span>${esc(plain(n.timeframe))}</span>` : ""}</span>
    <h3>${rich(n.title) || "Untitled"}</h3>${n.role ? `<span class="role">${rich(n.role)}</span>` : ""}
    ${n.summary ? `<span class="sum">${rich(n.summary)}</span>` : ""}
    ${n.tags.length ? `<span class="tags">${n.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</span>` : ""}
  </span></button>`;
}

/* ---------- graph settings panel ---------- */
const ALL = [...GRAPH_DISPLAY, ...GRAPH_FORCES];
const rowHTML = (o) => `<div class="row"><label for="v-${o.k}">${o.l}</label><div class="rg"><input type="range" id="v-${o.k}" data-k="${o.k}" min="${o.min}" max="${o.max}" step="${o.step}"><output for="v-${o.k}"></output></div></div>`;
$("#dispR").innerHTML = GRAPH_DISPLAY.map(rowHTML).join("");
$("#forceR").innerHTML = GRAPH_FORCES.map(rowHTML).join("");
function syncPanel() {
  for (const inp of $$("#gsP input[type=range]")) {
    const o = ALL.find((x) => x.k === inp.dataset.k);
    inp.value = g.P[o.k];
    inp.style.setProperty("--p", ((g.P[o.k] - o.min) / (o.max - o.min)) * 100 + "%");
    inp.nextElementSibling.textContent = (+g.P[o.k]).toFixed(o.f);
  }
  $("#arrows").setAttribute("aria-checked", String(!!g.P.arrows));
}
$("#gsP").addEventListener("input", (e) => {
  const inp = e.target.closest("input[type=range]"); if (!inp) return;
  g.P[inp.dataset.k] = +inp.value; syncPanel();
  if (GRAPH_FORCES.some((o) => o.k === inp.dataset.k)) g.kick();
});
$("#arrows").addEventListener("click", () => { g.P.arrows = !g.P.arrows; syncPanel(); });
$("#anim").addEventListener("click", () => g.animate());
$("#gsReset").addEventListener("click", () => { g.P = { ...GRAPH_DEFAULTS, ...data.settings.graph }; syncPanel(); g.kick(0.8); });
const setGs = (on) => { $("#gsP").hidden = !on; $("#gsT").setAttribute("aria-expanded", String(on)); };
$("#gsT").addEventListener("click", () => setGs($("#gsP").hidden));
$("#gsX").addEventListener("click", () => { setGs(false); $("#gsT").focus(); });

/* ---------- filter + hover link-up ---------- */
function applyFilter() {
  g.focus = filter === "all" ? null : new Set(g.nodes.filter((n) => n.d.cluster === filter || n.d.kind === "me").map((n) => n.id));
  $$(".card,.skill").forEach((c) => { const d = byId(c.dataset.id); c.classList.toggle("dim", filter !== "all" && d && d.cluster !== filter); });
  $$("#filters button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === filter)));
}
function litCards(id) { $$(".card,.skill").forEach((c) => c.classList.toggle("lit", !!id && c.dataset.id === id)); }
$("#filters").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { filter = filter === b.dataset.f ? "all" : b.dataset.f; applyFilter(); } });
document.addEventListener("mouseover", (e) => {
  const c = e.target.closest(".card,.skill,.conn button");
  g.ext = c ? g.map.get(c.dataset.id) || null : null;
});
document.addEventListener("pointermove", (e) => {
  const el = e.target.closest?.(".card"); if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", e.clientX - r.left + "px"); el.style.setProperty("--my", e.clientY - r.top + "px");
});

/* ---------- drawer ---------- */
function open(id, fromHash) {
  const d = byId(id); if (!d || d.kind === "me") return;
  if (!openId) lastFocus = document.activeElement;
  openId = id; g.select(g.map.get(id) || null, false);
  const nb = [...(g.adj.get(id) || [])].filter((x) => x !== id).map(byId).filter((x) => x && x.kind !== "me");
  const imgs = d.images.filter(Boolean);
  const el = $("#drawer");
  el.style.setProperty("--c", colorOf(d));
  el.innerHTML = `<button type="button" class="x" aria-label="Close">${X}</button>
    <p class="meta"><span>${esc(KINDS[d.kind] || "")}</span><span aria-hidden="true">·</span><b>${esc(CLUSTERS[d.cluster]?.name || "")}</b>${d.timeframe ? `<span aria-hidden="true">·</span><span>${esc(plain(d.timeframe))}</span>` : ""}</p>
    <h2 id="d-title">${rich(d.title) || "Untitled"}</h2>
    ${d.role ? `<p class="role">${rich(d.role)}</p>` : ""}
    ${imgs.length ? `<div class="gal">${imgs.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")}</div>` : ""}
    ${d.summary ? `<p class="sum">${rich(d.summary)}</p>` : ""}
    ${d.story ? `<div class="story">${storyHTML(d.story)}</div>` : ""}
    ${d.tags.length ? `<div class="tags">${d.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
    ${d.links.length ? `<div class="links">${linkButtons(d.links, true)}</div>` : ""}
    ${nb.length ? `<h3>Connected to</h3><div class="conn">${nb.map((n) => `<button type="button" data-id="${esc(n.id)}" style="--c:${colorOf(n)}"><i class="dot"></i>${esc(plain(n.title))}</button>`).join("")}</div>` : ""}`;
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
  (lastFocus?.isConnected ? lastFocus : $(`.card[data-id="${CSS.escape(last)}"]`))?.focus?.({ preventScroll: true });
}
$("#drawer").addEventListener("click", (e) => {
  if (e.target.closest(".x")) return close();
  const b = e.target.closest("[data-id]"); if (b) open(b.dataset.id);
});
$("#scrim").addEventListener("click", () => { closeCv(); close(); });
document.addEventListener("click", (e) => {
  const c = e.target.closest(".card,.skill"); if (c) open(c.dataset.id);
  if (e.target.closest("[data-open-cv]")) openCv();
});
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (!$("#rv").hidden) closeCv(); else if (openId) close(); else if (!$("#gsP").hidden) setGs(false);
});
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h && !SECTIONS.has(h) && byId(h)) open(h, true); else if (openId && !h) close();
}
addEventListener("hashchange", route);

/* ---------- resume viewer ---------- */
let cvFocus = null;
function openCv() {
  const r = data.settings.resume; if (!r.url) return;
  cvFocus = document.activeElement;
  const blob = r.url.startsWith("blob:") || r.url.startsWith("data:");
  const url = blob ? r.url : `${r.url}${r.url.includes("?") ? "&" : "?"}v=${encodeURIComponent(r.updated || "1")}`;
  const name = r.name || "resume.pdf";
  $("#rvT").textContent = r.label || "Resume";
  $("#rvM").textContent = r.updated ? `PDF · updated ${new Date(r.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}` : "PDF";
  $("#rvO").href = url;
  $("#rvD").href = blob ? url : `${url}&download=${encodeURIComponent(name)}`;
  $("#rvD").setAttribute("download", name);
  if (innerWidth > 760) $("#rvF").src = `${url}#view=FitH`;
  $("#rv").hidden = false; $("#scrim").hidden = false; $("#rvX").focus();
}
function closeCv() {
  if ($("#rv").hidden) return;
  $("#rv").hidden = true; $("#rvF").removeAttribute("src");
  if (!openId || innerWidth > 760) $("#scrim").hidden = true;
  cvFocus?.focus?.();
}
$("#rvX").addEventListener("click", closeCv);
$("#rv").addEventListener("click", (e) => { if (e.target === $("#rv")) closeCv(); });

/* ---------- start ---------- */
(async () => {
  if (!LIVE) $("#pv").hidden = false;
  try { data = await loadPublic(); }
  catch (err) { const e = $("#err"); e.textContent = "The content couldn't load right now. Try again in a moment."; e.hidden = false; console.error(err); return; }
  data.nodes = data.nodes.filter((n) => n.public);
  const ids = new Set(data.nodes.map((n) => n.id));
  data.edges = data.edges.filter(([a, b]) => ids.has(a) && ids.has(b));
  render(); g.start(); route();
})();
