import { SUPABASE_URL, SUPABASE_KEY, GOOGLE_SIGNIN } from "./config.js";
import { LIVE, normalise, demoLoad, demoSave, demoReset, pairOf, CAN_STORE, paletteOf } from "./data.js";
import { CLUSTERS, KINDS, LOOKS, PALETTES, GRAPH_DEFAULTS, GRAPH_DISPLAY, GRAPH_FORCES } from "./seed.js";
import { Graph, colorOf, setPalette, GRAPH_LOOKS } from "./graph.js";
import { $, $$, esc, plain } from "./util.js";

const X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const EYE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYEOFF = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.3 6.3C3.7 8 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const SITE = "__site", LOOK = "__look", CV = "__cv";
const PAGES = { [SITE]: renderSite, [LOOK]: renderLook, [CV]: renderCv };
const GROUPS = [["work", "Work"], ["project", "Projects"], ["writing", "Writing"], ["making", "Making"], ["skill", "Skills"]];
const NODE_FIELDS = ["id", "title", "kind", "cluster", "role", "timeframe", "summary", "story", "tags", "links", "images", "public", "highlight", "sort"];
const SETTING_FIELDS = ["name", "headline", "intro", "location", "status", "contact_title", "contact_text", "links", "look", "colors", "graph", "resume"];
const MARKABLE = new Set(["name", "headline", "intro", "contact_title", "contact_text", "title", "role", "summary", "story"]);
const MAX_PDF = 10 * 1048576;

let data = { settings: {}, nodes: [], edges: [] };
let selId = SITE;
let sb = null;
const byId = (id) => data.nodes.find((n) => n.id === id);

/* ---------- toast + save status ---------- */
function toast(m, bad) {
  const t = $("#toast"); t.textContent = m; t.classList.toggle("bad", !!bad); t.classList.add("on");
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 3200);
}
let pending = 0, failed = false;
function status() {
  const s = $("#saved");
  s.classList.toggle("bad", failed);
  s.textContent = failed ? "Some changes didn't save. Check your connection." : pending ? "Saving…" : LIVE ? "All changes saved" : (CAN_STORE ? "Saved in this browser" : "Preview only, nothing is kept");
}
async function track(p) {
  pending++; status();
  try { await p; failed = false; } catch (e) { failed = true; console.error(e); toast(e.message || "That change didn't save", true); }
  finally { pending--; status(); }
}

/* ---------- backends ---------- */
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
const ok = ({ error }) => {
  if (!error) return;
  if (/column|schema cache/i.test(error.message) && /look|colors|graph|resume|highlight/i.test(error.message)) throw new Error("This change needs the small database update first. Run update-2.sql in Supabase, then try again.");
  throw new Error(error.message);
};

const demo = {
  persist() { if (CAN_STORE && !demoSave(data)) throw new Error("This browser is out of space for preview images"); },
  saveNode() { this.persist(); }, deleteNode() { this.persist(); },
  addEdge() { this.persist(); }, removeEdge() { this.persist(); }, saveSettings() { this.persist(); },
  async uploadImage(file) { return (await shrink(file, 1200, true)).url; },
  removeImage() {},
  async uploadResume(file) {
    if (!CAN_STORE || file.size > 2.5 * 1048576) return URL.createObjectURL(file);
    return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(file); });
  },
  removeResume() {},
};
const live = {
  async saveNode(n) { ok(await sb.from("nodes").upsert(pick(n, NODE_FIELDS))); },
  async deleteNode(id) { ok(await sb.from("nodes").delete().eq("id", id)); },
  async addEdge(a, b) { const r = await sb.from("edges").insert({ a, b }); if (r.error && r.error.code !== "23505") ok(r); },
  async removeEdge(a, b) { ok(await sb.from("edges").delete().match({ a, b })); },
  async saveSettings(s) { ok(await sb.from("settings").upsert({ id: 1, ...pick(s, SETTING_FIELDS) })); },
  async uploadImage(file, nodeId) {
    const { blob, ext, type } = await shrink(file, 2000, false);
    const path = `${nodeId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    ok(await sb.storage.from("media").upload(path, blob, { contentType: type, cacheControl: "31536000", upsert: false }));
    return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
  },
  async removeImage(url) {
    const m = String(url).split("/storage/v1/object/public/media/")[1];
    if (m) await sb.storage.from("media").remove([decodeURIComponent(m)]);
  },
  // One fixed file, so the resume link never changes when you replace it.
  async uploadResume(file) {
    const r = await sb.storage.from("media").upload("resume/resume.pdf", file, { contentType: "application/pdf", cacheControl: "300", upsert: true });
    if (r.error) throw new Error(/mime|type/i.test(r.error.message) ? "Storage doesn't take PDFs yet. Run the small database update first." : r.error.message);
    return sb.storage.from("media").getPublicUrl("resume/resume.pdf").data.publicUrl;
  },
  async removeResume() { ok(await sb.storage.from("media").remove(["resume/resume.pdf"])); },
};
const api = LIVE ? live : demo;

// Resize big photos before upload so the site stays quick.
async function shrink(file, max, asDataUrl) {
  if (!file.type.startsWith("image/")) throw new Error("Only images can be added here");
  if (file.type === "image/gif" || file.type === "image/svg+xml") {
    if (asDataUrl) return { url: await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(file); }) };
    return { blob: file, ext: file.type === "image/gif" ? "gif" : "svg", type: file.type };
  }
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
  const type = "image/webp";
  if (asDataUrl) return { url: cv.toDataURL("image/jpeg", 0.8) };
  const blob = await new Promise((r) => cv.toBlob(r, type, 0.85));
  return blob ? { blob, ext: "webp", type } : { blob: await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.85)), ext: "jpg", type: "image/jpeg" };
}

/* ---------- debounced saves ---------- */
const timers = new Map();
function later(key, fn) {
  if (timers.has(key)) clearTimeout(timers.get(key)); else { pending++; status(); }
  timers.set(key, setTimeout(() => { timers.delete(key); pending--; track(Promise.resolve().then(fn)); }, 650));
}
const saveNode = (n) => later(`n:${n.id}`, () => api.saveNode(n));
const saveSettings = () => later("settings", () => api.saveSettings(data.settings));
addEventListener("beforeunload", (e) => { if (pending) { e.preventDefault(); e.returnValue = ""; } });

/* ---------- graph preview ---------- */
const pg = new Graph($("#pg"), { pad: 40, maxK: 1.3, lenK: 0.7, labels: true, theme: GRAPH_LOOKS.edit, onSelect: (n) => { if (n) sel(n.id); } });
function redraw() {
  const s = data.settings, me = byId("me"); if (me) me.title = plain(s.name) || "You";
  const pal = paletteOf(s); setPalette(pal);
  for (const k of ["sell", "build", "make"]) document.body.style.setProperty(`--${k}`, pal[k]);
  pg.P = { ...GRAPH_DEFAULTS, ...s.graph };
  pg.setData(data.nodes, data.edges); pg.setSel(selId);
}

/* ---------- list ---------- */
function sorted(kind) { return data.nodes.filter((n) => n.kind === kind).sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title)); }
function renderList() {
  const q = $("#q").value.trim().toLowerCase();
  const match = (n) => !q || (n.title || "").toLowerCase().includes(q);
  const row = (n) => `<li class="${n.id === selId ? "on" : ""}${n.public ? "" : " off"}"><button type="button" class="it" data-id="${esc(n.id)}" style="--c:${colorOf(n)}" aria-current="${n.id === selId}"><span class="dot${n.kind === "skill" ? " ring" : ""}"></span><span class="nm">${esc(plain(n.title)) || "Untitled"}</span>${n.highlight ? `<span class="star" title="Featured">★</span>` : ""}</button>${n.kind === "me" ? "" : `<button type="button" class="icon" data-eye="${esc(n.id)}" aria-label="${n.public ? "Hide" : "Show"} ${esc(n.title)}" title="${n.public ? "Public. Click to hide." : "Hidden. Click to show."}">${n.public ? EYE : EYEOFF}</button>`}</li>`;
  const me = byId("me");
  let html = me && match(me) ? `<div class="grp"><h3>Centre</h3><ul>${row(me)}</ul></div>` : "";
  for (const [k, label] of GROUPS) {
    const list = sorted(k).filter(match);
    if (list.length) html += `<div class="grp"><h3>${label}</h3><ul>${list.map(row).join("")}</ul></div>`;
  }
  $("#groups").innerHTML = html || `<p class="mute small" style="padding:8px">Nothing matches.</p>`;
  $$("#pages [data-page]").forEach((b) => { b.classList.toggle("on", b.dataset.page === selId); b.setAttribute("aria-current", String(b.dataset.page === selId)); });
}

/* ---------- forms ---------- */
const linksHTML = (links) => `<div class="fl"><span class="lbl">Links</span>${links.map((l, i) => `<div class="lrow"><input aria-label="Button text" data-li="${i}" data-f="label" value="${esc(l.label)}" placeholder="Button text"><input aria-label="Web address" data-li="${i}" data-f="url" value="${esc(l.url)}" placeholder="https://" inputmode="url"><button type="button" class="icon" data-act="rmlink" data-i="${i}" aria-label="Remove link">${X}</button></div>`).join("")}<div><button type="button" class="btn ghost sm" data-act="addlink">Add a link</button></div></div>`;

const MK_HINT = `<p class="hint">To make words stand out in colour on the site, select them and press <b>Colour words</b>. In the box they look like ==this==.</p>`;
const mkBtn = (name) => `<button type="button" class="mk" data-act="mark" data-for="${name}" title="Select words in the box above first">Colour words</button>`;
function field(obj, name, label, ph = "", rows = 0) {
  const box = rows
    ? `<textarea id="f-${name}" name="${name}" rows="${rows}" placeholder="${esc(ph)}">${esc(obj[name])}</textarea>`
    : `<input id="f-${name}" name="${name}" value="${esc(obj[name])}" placeholder="${esc(ph)}">`;
  return `<div class="fw"><label for="f-${name}">${label}</label>${box}${MARKABLE.has(name) ? mkBtn(name) : ""}</div>`;
}

function renderSite() {
  const s = data.settings;
  $("#form").innerHTML = `<div class="f-head"><h2>Site details</h2></div>
    ${field(s, "name", "Your name")}
    ${field(s, "status", "Status line", "Shown in a small pill above your name. Leave empty to hide it.")}
    ${field(s, "headline", "Headline", "One line under your name")}
    ${field(s, "intro", "Intro", "A couple of sentences", 3)}
    ${field(s, "location", "Where you're based")}
    <div class="row2">${field(s, "contact_title", "Contact heading")}${field(s, "contact_text", "Contact line")}</div>
    ${MK_HINT}
    ${linksHTML(s.links)}
    <p class="hint">The first link becomes the bright button. A link to instagram.com or linkedin.com gets its icon. For email, use mailto: and your address. Links with no address show as "coming soon".</p>`;
}

/* ---------- look, colours and graph ---------- */
const sliderRow = (o, v) => `<div class="rrow"><label for="e-${o.k}">${o.l}</label><div class="rg"><input type="range" id="e-${o.k}" data-gk="${o.k}" min="${o.min}" max="${o.max}" step="${o.step}" value="${v}" style="--p:${((v - o.min) / (o.max - o.min)) * 100}%"><output>${(+v).toFixed(o.f)}</output></div></div>`;
const swatch = (p) => ["sell", "build", "make"].map((k) => `<i style="background:${p[k]}"></i>`).join("");
function renderLook() {
  const s = data.settings, gr = s.graph;
  $("#form").innerHTML = `<div class="f-head"><h2>Look and graph</h2></div>
    <fieldset class="looks"><legend>Look</legend>${Object.entries(LOOKS).map(([k, v]) => `<label class="lk lk-${k}"><input type="radio" name="look" value="${k}"${s.look === k ? " checked" : ""}><span><b>${esc(v.name)}</b><small>${esc(v.note)}</small></span></label>`).join("")}</fieldset>
    <fieldset class="pals"><legend>Colours</legend>${Object.entries(PALETTES).map(([k, p]) => `<label><input type="radio" name="colors" value="${k}"${s.colors.name === k ? " checked" : ""}><span><span class="sws">${swatch(p)}</span>${esc(p.name)}</span></label>`).join("")}<label><input type="radio" name="colors" value="custom"${s.colors.name === "custom" ? " checked" : ""}><span><span class="sws">${swatch(s.colors)}</span>Your own</span></label></fieldset>
    <div class="own"${s.colors.name === "custom" ? "" : " hidden"}>${Object.entries(CLUSTERS).map(([k, v]) => `<label class="cpick"><input type="color" data-ck="${k}" value="${esc(s.colors[k])}"><span>${esc(v.name)}</span></label>`).join("")}</div>
    <p class="hint">Colours work with either look. They colour the graph, the cards and the coloured words.</p>
    <div class="fl"><span class="lbl">Graph settings</span><span class="hint">Where the graph starts for every visitor. Visitors can still play with it from the Graph settings button, and their changes reset when they leave. The preview on the right moves as you change these.</span></div>
    <label class="sw"><input type="checkbox" name="g-open"${gr.open ? " checked" : ""}><span class="tr"></span><span>Let visitors open graph settings</span></label>
    <label class="sw"><input type="checkbox" name="g-arrows"${gr.arrows ? " checked" : ""}><span class="tr"></span><span>Arrows on the lines</span></label>
    <div class="cols">${[...GRAPH_DISPLAY, ...GRAPH_FORCES].map((o) => sliderRow(o, gr[o.k])).join("")}</div>
    <div><button type="button" class="btn ghost sm" data-act="greset">Reset graph to default</button></div>`;
}

/* ---------- resume ---------- */
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
function renderCv() {
  const r = data.settings.resume;
  $("#form").innerHTML = `<div class="f-head"><h2>Resume</h2></div>
    <p class="callout">Visitors get a Resume button in the menu and in the contact section. It opens the PDF, where they can read it or download it. Replacing the file keeps the same link.</p>
    <div class="file">
      <div class="ic" aria-hidden="true">PDF</div>
      <div class="nm">${r.url ? `<b>${esc(r.name || "resume.pdf")}</b><small>${r.size ? `${Math.max(1, Math.round(r.size / 1024))} KB · ` : ""}updated ${esc(fmtDate(r.updated))}</small>` : `<b>No resume yet</b><small>PDF only, up to 10 MB</small>`}</div>
      <div class="fa">
        ${r.url ? `<a class="btn ghost sm" href="${esc(r.url)}" target="_blank" rel="noopener">Preview</a>` : ""}
        <label class="btn pri sm up">${r.url ? "Replace PDF" : "Upload PDF"}<input type="file" accept="application/pdf,.pdf" id="cvfile"></label>
        ${r.url ? `<button type="button" class="btn ghost sm" data-act="cvrm">Remove</button>` : ""}
      </div>
    </div>
    <label class="sw"><input type="checkbox" name="cv-show"${r.show ? " checked" : ""}><span class="tr"></span><span>Show the Resume button on the site</span></label>
    <div class="fw" style="max-width:360px"><label for="f-cvlabel">Button label</label><input id="f-cvlabel" name="cv-label" value="${esc(r.label)}"></div>`;
}

function renderNode(d) {
  const me = d.kind === "me", skill = d.kind === "skill";
  const others = data.nodes.filter((n) => n.id !== d.id).sort((a, b) => (a.kind === "me" ? -1 : b.kind === "me" ? 1 : a.title.localeCompare(b.title)));
  const con = new Set(data.edges.filter(([a, b]) => a === d.id || b === d.id).map(([a, b]) => (a === d.id ? b : a)));
  const connHTML = `<div class="fl"><span class="lbl">Connected to</span><div class="chips">${others.map((n) => `<button type="button" class="chip tog" data-act="con" data-id="${esc(n.id)}" aria-pressed="${con.has(n.id)}" style="--c:${colorOf(n)}"><span class="dot${n.kind === "skill" ? " ring" : ""}"></span>${esc(plain(n.title)) || "Untitled"}</button>`).join("")}</div><span class="hint">Lines on the graph. Tap a name to connect or disconnect it.</span></div>`;
  if (me) {
    $("#form").innerHTML = `<div class="f-head"><span class="dot" style="--c:${colorOf(d)}"></span><h2>${esc(data.settings.name || "You")}</h2></div>
      <p class="callout">This is you, at the centre of the graph. Your name, intro and contact links live in Site details.</p>${connHTML}`;
    return;
  }
  const kindOpts = Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${k === d.kind ? " selected" : ""}>${v}</option>`).join("");
  const list = sorted(d.kind), i = list.indexOf(d);
  $("#form").innerHTML = `<div class="f-head"><span class="dot${skill ? " ring" : ""}" style="--c:${colorOf(d)}"></span><h2>${esc(plain(d.title)) || "Untitled"}</h2></div>
    <div class="row2">${field(d, "title", "Title")}<label>Section<select name="kind">${kindOpts}</select></label></div>
    <fieldset class="seg"><legend>Colour group</legend>${Object.entries(CLUSTERS).map(([k, v]) => `<label style="--c:var(--${k})"><input type="radio" name="cluster" value="${k}"${d.cluster === k ? " checked" : ""}><span>${esc(v.name)}</span></label>`).join("")}</fieldset>
    ${skill ? "" : `<div class="row2">${field(d, "role", "Your role", "What you did")}${field(d, "timeframe", "When", "2025 – 2026")}</div>`}
    ${field(d, "summary", "One-line summary", "Shown on the card")}
    ${skill ? MK_HINT : `${field(d, "story", "Story", "What it was, your part, what came of it", 8)}<span class="hint">Leave a blank line for a new paragraph. Start a line with "- " for a bullet point.</span>${MK_HINT}
    ${linksHTML(d.links)}
    <div class="fl"><span class="lbl">Images</span><div class="imgs">${d.images.map((u, i) => `<div class="th"><img src="${esc(u)}" alt=""><button type="button" class="icon" data-act="rmimg" data-i="${i}" aria-label="Remove image">${X}</button></div>`).join("")}<label class="drop" id="drop"><input type="file" accept="image/*" multiple id="file"><span>Drop or choose images</span></label></div><span class="hint">The first image is the cover on the card.</span></div>
    <div class="fl"><span class="lbl">Tags</span><div class="chips">${d.tags.map((x, i) => `<span class="chip">${esc(x)}<button type="button" class="icon" data-act="rmtag" data-i="${i}" aria-label="Remove tag ${esc(x)}">${X}</button></span>`).join("")}<input id="tag" class="tagin" placeholder="Add a tag, press Enter" aria-label="Add a tag" enterkeyhint="done"></div></div>`}
    ${connHTML}
    <label class="sw"><input type="checkbox" name="public"${d.public ? " checked" : ""}><span class="tr"></span><span>Show on the public site</span></label>
    <label class="sw"><input type="checkbox" name="highlight"${d.highlight ? " checked" : ""}><span class="tr"></span><span>Feature it: first in its section, bigger and glowing, with a bigger node</span></label>
    <div class="f-foot"><div><button type="button" class="btn ghost sm" data-act="up"${i <= 0 ? " disabled" : ""}>Move up</button><button type="button" class="btn ghost sm" data-act="down"${i >= list.length - 1 ? " disabled" : ""}>Move down</button></div><button type="button" class="btn danger" data-act="del">Delete</button></div>`;
}

function renderForm() {
  if (PAGES[selId]) return PAGES[selId]();
  const d = byId(selId); if (!d) { selId = SITE; return renderSite(); }
  renderNode(d);
}
function sel(id) { selId = id; renderList(); renderForm(); pg.setSel(id); $("#form").scrollIntoView?.({ block: "nearest" }); }

/* ---------- form events ---------- */
const form = $("#form");
form.addEventListener("submit", (e) => e.preventDefault());
const rangeShow = (el) => { const o = [...GRAPH_DISPLAY, ...GRAPH_FORCES].find((x) => x.k === el.dataset.gk); el.style.setProperty("--p", ((el.value - el.min) / (el.max - el.min)) * 100 + "%"); el.nextElementSibling.value = (+el.value).toFixed(o.f); };
form.addEventListener("input", (e) => {
  const el = e.target;
  if (selId === LOOK) {
    const s = data.settings;
    if (el.name === "look") { s.look = el.value; }
    else if (el.name === "colors") {
      if (el.value === "custom") s.colors = { ...paletteOf(s), name: "custom" };
      else s.colors = { ...PALETTES[el.value], name: el.value };
      form.querySelector(".own").hidden = el.value !== "custom";
      form.querySelectorAll(".own [data-ck]").forEach((c) => { c.value = s.colors[c.dataset.ck]; });
    } else if (el.dataset.ck) { s.colors[el.dataset.ck] = el.value; form.querySelector('[name=colors][value=custom]').nextElementSibling.querySelector(".sws").innerHTML = swatch(s.colors); }
    else if (el.dataset.gk) { s.graph[el.dataset.gk] = +el.value; rangeShow(el); }
    else if (el.name === "g-open") s.graph.open = el.checked;
    else if (el.name === "g-arrows") s.graph.arrows = el.checked;
    else return;
    redraw(); renderList(); return saveSettings();
  }
  if (selId === CV) {
    const r = data.settings.resume;
    if (el.name === "cv-show") r.show = el.checked; else if (el.name === "cv-label") r.label = el.value; else return;
    return saveSettings();
  }
  if (selId === SITE) {
    const s = data.settings;
    if (el.dataset.li != null) s.links[+el.dataset.li][el.dataset.f] = el.value;
    else if (el.name) s[el.name] = el.value; else return;
    if (el.name === "name") { redraw(); renderList(); }
    return saveSettings();
  }
  const d = byId(selId); if (!d) return;
  if (el.dataset.li != null) d.links[+el.dataset.li][el.dataset.f] = el.value;
  else if (el.name === "public") { d.public = el.checked; renderList(); redraw(); }
  else if (el.name === "highlight") { d.highlight = el.checked; renderList(); redraw(); }
  else if (el.name === "cluster") { d.cluster = el.value; form.querySelector(".f-head .dot").style.setProperty("--c", colorOf(d)); renderList(); redraw(); }
  else if (el.name === "kind") { d.kind = el.value; d.sort = (sorted(d.kind).filter((n) => n !== d).at(-1)?.sort || 0) + 1; renderList(); renderForm(); redraw(); }
  else if (["title", "role", "timeframe", "summary", "story"].includes(el.name)) {
    d[el.name] = el.value;
    if (el.name === "title") { form.querySelector(".f-head h2").textContent = plain(el.value) || "Untitled"; renderList(); redraw(); }
  } else return;
  saveNode(d);
});

/* ---------- resume upload ---------- */
async function addResume(file) {
  if (!file) return;
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) return toast("That isn't a PDF. Save your resume as a PDF and try again.", true);
  if (file.size > MAX_PDF) return toast("That PDF is over 10 MB. Try exporting it smaller.", true);
  const up = form.querySelector(".up"); up?.classList.add("busy");
  try {
    const url = await api.uploadResume(file);
    Object.assign(data.settings.resume, { url, name: file.name, size: file.size, updated: new Date().toISOString() });
    if (!LIVE && url.startsWith("blob:")) toast("Uploaded. This preview keeps it until you reload the page.");
    else toast("Resume uploaded");
    saveSettings();
  } catch (e) { toast(e.message || "That PDF didn't upload", true); }
  renderForm();
}

// Wrap the words selected in a box in ==…== so the site shows them in colour; press again on marked words to unmark them.
function markWords(name) {
  const box = form.querySelector(`[name="${name}"]`); if (!box) return;
  let { selectionStart: a, selectionEnd: b, value: v } = box;
  if (a === b) return toast("Select some words in that box first, then press Colour words.");
  while (a < b && v[a] === " ") a++; while (b > a && v[b - 1] === " ") b--;
  const inner = v.slice(a, b);
  let next, ca, cb;
  if (v.slice(a - 2, a) === "==" && v.slice(b, b + 2) === "==") { next = v.slice(0, a - 2) + inner + v.slice(b + 2); ca = a - 2; cb = b - 2; }
  else if (/^==[\s\S]*==$/.test(inner)) { next = v.slice(0, a) + inner.slice(2, -2) + v.slice(b); ca = a; cb = b - 4; }
  else { const clean = inner.replace(/==/g, ""); next = v.slice(0, a) + "==" + clean + "==" + v.slice(b); ca = a + 2; cb = ca + clean.length; }
  box.value = next; box.focus(); box.setSelectionRange(ca, cb);
  box.dispatchEvent(new Event("input", { bubbles: true }));
}
form.addEventListener("mousedown", (e) => { if (e.target.closest('[data-act="mark"]')) e.preventDefault(); });

async function addFiles(files) {
  const d = byId(selId); if (!d || !files.length) return;
  const drop = $("#drop"); drop?.classList.add("busy");
  for (const f of files) {
    try { const url = await api.uploadImage(f, d.id); d.images.push(url); await track(Promise.resolve(api.saveNode(d))); }
    catch (e) { toast(e.message || "That image didn't upload", true); }
  }
  renderForm();
}
form.addEventListener("change", (e) => { if (e.target.id === "file") addFiles([...e.target.files]); if (e.target.id === "cvfile") addResume(e.target.files[0]); });
form.addEventListener("dragover", (e) => { const z = e.target.closest(".drop"); if (z) { e.preventDefault(); z.classList.add("over"); } });
form.addEventListener("dragleave", (e) => e.target.closest(".drop")?.classList.remove("over"));
form.addEventListener("drop", (e) => { const z = e.target.closest(".drop"); if (z) { e.preventDefault(); z.classList.remove("over"); addFiles([...e.dataTransfer.files]); } });
form.addEventListener("keydown", (e) => {
  if (e.target.id !== "tag" || e.key !== "Enter") return;
  e.preventDefault(); const v = e.target.value.trim(), d = byId(selId);
  if (v && d && !d.tags.includes(v)) { d.tags.push(v); renderForm(); saveNode(d); $("#tag").focus(); }
});

form.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const a = b.dataset.act, i = +b.dataset.i;
  if (a === "mark") return markWords(b.dataset.for);
  if (a === "greset") { data.settings.graph = { ...GRAPH_DEFAULTS }; renderForm(); redraw(); return saveSettings(); }
  if (a === "cvrm") {
    if (!b.classList.contains("armed")) { b.classList.add("armed", "danger"); b.textContent = "Tap again to remove"; setTimeout(() => { if (b.isConnected) { b.classList.remove("armed", "danger"); b.textContent = "Remove"; } }, 3500); return; }
    Object.assign(data.settings.resume, { url: "", name: "", size: 0, updated: "" });
    track(Promise.resolve(api.removeResume())); saveSettings(); renderForm(); return toast("Resume removed");
  }
  const target = selId === SITE ? data.settings : byId(selId); if (!target) return;
  const save = () => (selId === SITE ? saveSettings() : saveNode(target));
  if (a === "addlink") { target.links.push({ label: "", url: "" }); renderForm(); form.querySelector(`[data-li="${target.links.length - 1}"]`)?.focus(); return save(); }
  if (a === "rmlink") { target.links.splice(i, 1); renderForm(); return save(); }
  if (a === "rmtag") { target.tags.splice(i, 1); renderForm(); return save(); }
  if (a === "rmimg") { const [u] = target.images.splice(i, 1); renderForm(); save(); track(Promise.resolve(api.removeImage(u))); return; }
  if (a === "con") {
    const [x, y] = pairOf(target.id, b.dataset.id), k = data.edges.findIndex(([p, q]) => p === x && q === y);
    if (k >= 0) { data.edges.splice(k, 1); track(Promise.resolve(api.removeEdge(x, y))); }
    else { data.edges.push([x, y]); track(Promise.resolve(api.addEdge(x, y))); }
    b.setAttribute("aria-pressed", String(k < 0)); redraw(); return;
  }
  if (a === "up" || a === "down") {
    const list = sorted(target.kind), j = list.indexOf(target), o = list[a === "up" ? j - 1 : j + 1]; if (!o) return;
    list.forEach((n, idx) => { n.sort = idx + 1; });
    [target.sort, o.sort] = [o.sort, target.sort];
    list.forEach((n) => saveNode(n)); renderList(); renderForm(); return;
  }
  if (a === "del") {
    if (!b.classList.contains("armed")) {
      b.classList.add("armed"); b.textContent = "Tap again to delete";
      setTimeout(() => { if (b.isConnected) { b.classList.remove("armed"); b.textContent = "Delete"; } }, 3500); return;
    }
    const name = target.title;
    data.nodes.splice(data.nodes.indexOf(target), 1);
    data.edges = data.edges.filter(([p, q]) => p !== target.id && q !== target.id);
    if (timers.has(`n:${target.id}`)) { clearTimeout(timers.get(`n:${target.id}`)); timers.delete(`n:${target.id}`); pending--; }
    track(Promise.resolve(api.deleteNode(target.id)).then(() => Promise.all(target.images.map((u) => api.removeImage(u)))));
    redraw(); sel(SITE); toast(`Deleted ${name || "it"}`);
  }
});

/* ---------- list events ---------- */
$("#groups").addEventListener("click", (e) => {
  const it = e.target.closest("[data-id]"); if (it) return sel(it.dataset.id);
  const ey = e.target.closest("[data-eye]");
  if (ey) { const d = byId(ey.dataset.eye); d.public = !d.public; renderList(); if (d.id === selId) renderForm(); redraw(); saveNode(d); }
});
$("#pages").addEventListener("click", (e) => { const b = e.target.closest("[data-page]"); if (b) sel(b.dataset.page); });
$("#q").addEventListener("input", renderList);
$("#add").addEventListener("click", () => {
  const id = "n-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const n = { id, title: "Something new", kind: "project", cluster: "build", role: "", timeframe: "", summary: "", story: "", tags: [], links: [], images: [], public: false, highlight: false, sort: (sorted("project").at(-1)?.sort || 0) + 1 };
  data.nodes.push(n); $("#q").value = "";
  track(Promise.resolve(api.saveNode(n)).then(() => { if (byId("me")) { data.edges.push(pairOf("me", id)); redraw(); return api.addEdge(...pairOf("me", id)); } }));
  redraw(); sel(id);
  const t = form.querySelector("[name=title]"); t.focus(); t.select();
  toast("Added as hidden. Switch it on when it's ready.");
});
$("#reset").addEventListener("click", () => { demoReset(); data = demoLoad(); redraw(); sel(SITE); toast("Sample content restored"); });

/* ---------- sign-in (live only) ---------- */
function gateMsg(m, bad) { const el = $("#g-msg"); el.textContent = m; el.classList.toggle("bad", !!bad); }
async function loadLibrary() {
  await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "../assets/vendor/supabase-2.120.0.js"; s.onload = res; s.onerror = () => rej(new Error("Couldn't load the sign-in library")); document.head.append(s); });
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true, autoRefreshToken: true } });
}
const here = () => location.origin + location.pathname;

let entering = false;
async function enter(session) {
  if (entering) return;
  if (!session) { $("#app").hidden = true; $("#gate").hidden = false; return; }
  entering = true;
  const { data: owner, error } = await sb.rpc("is_owner");
  if (error || owner !== true) {
    await sb.auth.signOut(); entering = false;
    $("#app").hidden = true; $("#gate").hidden = false;
    return gateMsg("That account can't edit this site.", true);
  }
  const [s, n, e] = await Promise.all([
    sb.from("settings").select("*").eq("id", 1).maybeSingle(),
    sb.from("nodes").select("*").order("sort"),
    sb.from("edges").select("a,b"),
  ]);
  const err = s.error || n.error || e.error;
  if (err) { entering = false; $("#gate").hidden = false; return gateMsg(`Couldn't load your content: ${err.message}`, true); }
  data = normalise({ settings: s.data || {}, nodes: n.data, edges: e.data });
  $("#gate").hidden = true; $("#app").hidden = false;
  start();
}

let started = false;
function start() {
  redraw(); renderList(); renderForm(); status();
  if (!started) { started = true; requestAnimationFrame(() => { pg.resize(); pg.start(); }); }
}

(async () => {
  if (!LIVE) {
    data = demoLoad();
    $("#pvbar").hidden = false; $("#out").hidden = true;
    $("#app").hidden = false; start(); return;
  }
  $("#gate").hidden = false;
  const qs = new URLSearchParams(location.search + "&" + location.hash.slice(1));
  if (qs.get("error_description")) {
    gateMsg("That account can't edit this site.", true);
    history.replaceState(null, "", here());
  }
  try { await loadLibrary(); } catch (e) { return gateMsg(e.message, true); }
  if (!GOOGLE_SIGNIN) { $("#g-google").hidden = true; $("#g-or").hidden = true; }
  $("#g-google").addEventListener("click", async () => {
    gateMsg("Opening Google…");
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: here(), queryParams: { prompt: "select_account" } } });
    if (error) gateMsg(/not enabled/i.test(error.message) ? "Google sign-in isn't switched on yet. Use the email link for now." : error.message, true);
  });
  $("#g-mail").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("#g-email").value.trim(); if (!email) return;
    gateMsg("Sending…");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: here(), shouldCreateUser: true } });
    if (error && (error.status === 429 || /rate|seconds/i.test(error.message))) return gateMsg("Too many tries. Wait a minute and try again.", true);
    gateMsg("If that's the owner's address, a sign-in link is on its way. Open it in this same browser.");
  });
  $("#out").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });
  sb.auth.onAuthStateChange((evt, session) => {
    if (evt === "SIGNED_IN" && !started) setTimeout(() => enter(session), 0);
    if (evt === "SIGNED_OUT") { $("#app").hidden = true; $("#gate").hidden = false; }
  });
  const { data: { session } } = await sb.auth.getSession();
  if (session) enter(session);
})();
