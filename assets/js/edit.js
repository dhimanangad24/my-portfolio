import { SUPABASE_URL, SUPABASE_KEY, GOOGLE_SIGNIN } from "./config.js";
import { LIVE, normalise, demoLoad, demoSave, demoReset, pairOf, CAN_STORE } from "./data.js";
import { CLUSTERS, KINDS } from "./seed.js";
import { Graph, colorOf } from "./graph.js";
import { $, $$, esc } from "./util.js";

const X = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const EYE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYEOFF = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.3 6.3C3.7 8 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const SITE = "__site";
const GROUPS = [["work", "Work"], ["project", "Projects"], ["writing", "Writing"], ["making", "Making"], ["skill", "Skills"]];
const NODE_FIELDS = ["id", "title", "kind", "cluster", "role", "timeframe", "summary", "story", "tags", "links", "images", "public", "sort"];
const SETTING_FIELDS = ["name", "headline", "intro", "location", "status", "contact_title", "contact_text", "links"];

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
const ok = ({ error }) => { if (error) throw new Error(error.message); };

const demo = {
  persist() { if (CAN_STORE && !demoSave(data)) throw new Error("This browser is out of space for preview images"); },
  saveNode() { this.persist(); }, deleteNode() { this.persist(); },
  addEdge() { this.persist(); }, removeEdge() { this.persist(); }, saveSettings() { this.persist(); },
  async uploadImage(file) { return (await shrink(file, 1200, true)).url; },
  removeImage() {},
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
const pg = new Graph($("#pg"), { pad: 40, maxK: 1.3, len: 56, labels: true, onSelect: (n) => { if (n) sel(n.id); } });
function redraw() {
  const me = byId("me"); if (me) me.title = data.settings.name || "You";
  pg.setData(data.nodes, data.edges); pg.setSel(selId);
}

/* ---------- list ---------- */
function sorted(kind) { return data.nodes.filter((n) => n.kind === kind).sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title)); }
function renderList() {
  const q = $("#q").value.trim().toLowerCase();
  const match = (n) => !q || (n.title || "").toLowerCase().includes(q);
  const row = (n) => `<li class="${n.id === selId ? "on" : ""}${n.public ? "" : " off"}"><button type="button" class="it" data-id="${esc(n.id)}" style="--c:${colorOf(n)}" aria-current="${n.id === selId}"><span class="dot${n.kind === "skill" ? " ring" : ""}"></span><span class="nm">${esc(n.title) || "Untitled"}</span></button>${n.kind === "me" ? "" : `<button type="button" class="icon" data-eye="${esc(n.id)}" aria-label="${n.public ? "Hide" : "Show"} ${esc(n.title)}" title="${n.public ? "Public. Click to hide." : "Hidden. Click to show."}">${n.public ? EYE : EYEOFF}</button>`}</li>`;
  const me = byId("me");
  let html = me && match(me) ? `<div class="grp"><h3>Centre</h3><ul>${row(me)}</ul></div>` : "";
  for (const [k, label] of GROUPS) {
    const list = sorted(k).filter(match);
    if (list.length) html += `<div class="grp"><h3>${label}</h3><ul>${list.map(row).join("")}</ul></div>`;
  }
  $("#groups").innerHTML = html || `<p class="mute small" style="padding:8px">Nothing matches.</p>`;
  $("#site-item").classList.toggle("on", selId === SITE);
}

/* ---------- forms ---------- */
const linksHTML = (links) => `<div class="fl"><span class="lbl">Links</span>${links.map((l, i) => `<div class="lrow"><input aria-label="Button text" data-li="${i}" data-f="label" value="${esc(l.label)}" placeholder="Button text"><input aria-label="Web address" data-li="${i}" data-f="url" value="${esc(l.url)}" placeholder="https://" inputmode="url"><button type="button" class="icon" data-act="rmlink" data-i="${i}" aria-label="Remove link">${X}</button></div>`).join("")}<div><button type="button" class="btn ghost sm" data-act="addlink">Add a link</button></div></div>`;

function renderSite() {
  const s = data.settings;
  const f = (name, label, ph = "", rows = 0) => rows
    ? `<label>${label}<textarea name="${name}" rows="${rows}" placeholder="${esc(ph)}">${esc(s[name])}</textarea></label>`
    : `<label>${label}<input name="${name}" value="${esc(s[name])}" placeholder="${esc(ph)}"></label>`;
  $("#form").innerHTML = `<div class="f-head"><h2>Site details</h2></div>
    ${f("name", "Your name")}
    ${f("status", "Status line", "Shown in a small pill above your name. Leave empty to hide it.")}
    ${f("headline", "Headline", "One line under your name")}
    ${f("intro", "Intro", "A couple of sentences", 3)}
    ${f("location", "Where you're based")}
    <div class="row2">${f("contact_title", "Contact heading")}${f("contact_text", "Contact line")}</div>
    ${linksHTML(s.links)}
    <p class="hint">The first link becomes the bright button. Links with no address show as "coming soon".</p>`;
}

function renderNode(d) {
  const me = d.kind === "me", skill = d.kind === "skill";
  const others = data.nodes.filter((n) => n.id !== d.id).sort((a, b) => (a.kind === "me" ? -1 : b.kind === "me" ? 1 : a.title.localeCompare(b.title)));
  const con = new Set(data.edges.filter(([a, b]) => a === d.id || b === d.id).map(([a, b]) => (a === d.id ? b : a)));
  const connHTML = `<div class="fl"><span class="lbl">Connected to</span><div class="chips">${others.map((n) => `<button type="button" class="chip tog" data-act="con" data-id="${esc(n.id)}" aria-pressed="${con.has(n.id)}" style="--c:${colorOf(n)}"><span class="dot${n.kind === "skill" ? " ring" : ""}"></span>${esc(n.title) || "Untitled"}</button>`).join("")}</div><span class="hint">Lines on the graph. Tap a name to connect or disconnect it.</span></div>`;
  if (me) {
    $("#form").innerHTML = `<div class="f-head"><span class="dot" style="--c:${colorOf(d)}"></span><h2>${esc(data.settings.name || "You")}</h2></div>
      <p class="callout">This is you, at the centre of the graph. Your name, intro and contact links live in Site details.</p>${connHTML}`;
    return;
  }
  const kindOpts = Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${k === d.kind ? " selected" : ""}>${v}</option>`).join("");
  const list = sorted(d.kind), i = list.indexOf(d);
  $("#form").innerHTML = `<div class="f-head"><span class="dot${skill ? " ring" : ""}" style="--c:${colorOf(d)}"></span><h2>${esc(d.title) || "Untitled"}</h2></div>
    <div class="row2"><label>Title<input name="title" value="${esc(d.title)}"></label><label>Section<select name="kind">${kindOpts}</select></label></div>
    <fieldset class="seg"><legend>Colour group</legend>${Object.entries(CLUSTERS).map(([k, v]) => `<label style="--c:${v.color}"><input type="radio" name="cluster" value="${k}"${d.cluster === k ? " checked" : ""}><span>${esc(v.name)}</span></label>`).join("")}</fieldset>
    ${skill ? "" : `<div class="row2"><label>Your role<input name="role" value="${esc(d.role)}" placeholder="What you did"></label><label>When<input name="timeframe" value="${esc(d.timeframe)}" placeholder="2025 – 2026"></label></div>`}
    <label>One-line summary<input name="summary" value="${esc(d.summary)}" placeholder="Shown on the card"></label>
    ${skill ? "" : `<label>Story<textarea name="story" rows="8" placeholder="What it was, your part, what came of it">${esc(d.story)}</textarea><span class="hint">Leave a blank line for a new paragraph. Start a line with "- " for a bullet point.</span></label>
    ${linksHTML(d.links)}
    <div class="fl"><span class="lbl">Images</span><div class="imgs">${d.images.map((u, i) => `<div class="th"><img src="${esc(u)}" alt=""><button type="button" class="icon" data-act="rmimg" data-i="${i}" aria-label="Remove image">${X}</button></div>`).join("")}<label class="drop" id="drop"><input type="file" accept="image/*" multiple id="file"><span>Drop or choose images</span></label></div><span class="hint">The first image is the cover on the card.</span></div>
    <div class="fl"><span class="lbl">Tags</span><div class="chips">${d.tags.map((x, i) => `<span class="chip">${esc(x)}<button type="button" class="icon" data-act="rmtag" data-i="${i}" aria-label="Remove tag ${esc(x)}">${X}</button></span>`).join("")}<input id="tag" class="tagin" placeholder="Add a tag, press Enter" aria-label="Add a tag" enterkeyhint="done"></div></div>`}
    ${connHTML}
    <label class="sw"><input type="checkbox" name="public"${d.public ? " checked" : ""}><span class="tr"></span><span>Show on the public site</span></label>
    <div class="f-foot"><div><button type="button" class="btn ghost sm" data-act="up"${i <= 0 ? " disabled" : ""}>Move up</button><button type="button" class="btn ghost sm" data-act="down"${i >= list.length - 1 ? " disabled" : ""}>Move down</button></div><button type="button" class="btn danger" data-act="del">Delete</button></div>`;
}

function renderForm() {
  if (selId === SITE) return renderSite();
  const d = byId(selId); if (!d) { selId = SITE; return renderSite(); }
  renderNode(d);
}
function sel(id) { selId = id; renderList(); renderForm(); pg.setSel(id); $("#form").scrollIntoView?.({ block: "nearest" }); }

/* ---------- form events ---------- */
const form = $("#form");
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("input", (e) => {
  const el = e.target;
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
  else if (el.name === "cluster") { d.cluster = el.value; form.querySelector(".f-head .dot").style.setProperty("--c", colorOf(d)); renderList(); redraw(); }
  else if (el.name === "kind") { d.kind = el.value; d.sort = (sorted(d.kind).filter((n) => n !== d).at(-1)?.sort || 0) + 1; renderList(); renderForm(); redraw(); }
  else if (["title", "role", "timeframe", "summary", "story"].includes(el.name)) {
    d[el.name] = el.value;
    if (el.name === "title") { form.querySelector(".f-head h2").textContent = el.value || "Untitled"; renderList(); redraw(); }
  } else return;
  saveNode(d);
});

async function addFiles(files) {
  const d = byId(selId); if (!d || !files.length) return;
  const drop = $("#drop"); drop?.classList.add("busy");
  for (const f of files) {
    try { const url = await api.uploadImage(f, d.id); d.images.push(url); await track(Promise.resolve(api.saveNode(d))); }
    catch (e) { toast(e.message || "That image didn't upload", true); }
  }
  renderForm();
}
form.addEventListener("change", (e) => { if (e.target.id === "file") addFiles([...e.target.files]); });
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
$("#site-item").addEventListener("click", () => sel(SITE));
$("#q").addEventListener("input", renderList);
$("#add").addEventListener("click", () => {
  const id = "n-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const n = { id, title: "Something new", kind: "project", cluster: "build", role: "", timeframe: "", summary: "", story: "", tags: [], links: [], images: [], public: false, sort: (sorted("project").at(-1)?.sort || 0) + 1 };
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
