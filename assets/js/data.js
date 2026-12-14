// Where the content comes from. Live mode reads Supabase; preview mode
// (no Supabase settings yet) uses the sample content and keeps edits in
// this browser only.
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { seedSettings, seedNodes, seedEdges, LOOKS, PALETTES, GRAPH_DEFAULTS, GRAPH_DISPLAY, GRAPH_FORCES } from "./seed.js";

export const LIVE = Boolean(SUPABASE_URL && SUPABASE_KEY);
const DEMO_KEY = "portfolio-preview-v1";
export const CAN_STORE = (() => {
  try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); return true; } catch (_) { return false; }
})();

const pair = (a, b) => (a < b ? [a, b] : [b, a]);
const clone = (x) => JSON.parse(JSON.stringify(x));

export function normalise(raw) {
  const nodes = (raw.nodes || []).map((d) => ({
    id: String(d.id),
    title: d.title || "",
    kind: d.kind || "project",
    cluster: d.cluster || "build",
    role: d.role || "",
    timeframe: d.timeframe || "",
    summary: d.summary || "",
    story: d.story || "",
    tags: Array.isArray(d.tags) ? d.tags : [],
    links: Array.isArray(d.links) ? d.links : [],
    images: Array.isArray(d.images) ? d.images : [],
    public: d.public !== false,
    highlight: d.highlight === true,
    sort: Number(d.sort) || 0,
  }));
  const ids = new Set(nodes.map((d) => d.id));
  const seen = new Set();
  const edges = [];
  for (const e of raw.edges || []) {
    const [a, b] = Array.isArray(e) ? e : [e.a, e.b];
    if (!ids.has(a) || !ids.has(b) || a === b) continue;
    const p = pair(a, b), k = p.join("|");
    if (!seen.has(k)) { seen.add(k); edges.push(p); }
  }
  return { settings: settingsOf(raw.settings || {}), nodes, edges };
}

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v, o) => Math.min(o.max, Math.max(o.min, Number.isFinite(+v) ? +v : GRAPH_DEFAULTS[o.k]));
function settingsOf(raw) {
  const s = { ...clone(seedSettings), ...raw };
  s.links = Array.isArray(s.links) ? s.links : [];
  s.look = LOOKS[s.look] ? s.look : "a";
  const c = s.colors && typeof s.colors === "object" ? s.colors : {};
  s.colors = { name: PALETTES[c.name] || c.name === "custom" ? c.name : "frosted" };
  for (const k of ["sell", "build", "make"]) s.colors[k] = HEX.test(c[k] || "") ? c[k] : (PALETTES[s.colors.name] || PALETTES.frosted)[k];
  const g = s.graph && typeof s.graph === "object" ? s.graph : {};
  s.graph = { arrows: g.arrows === true, open: g.open !== false };
  for (const o of [...GRAPH_DISPLAY, ...GRAPH_FORCES]) s.graph[o.k] = clamp(g[o.k], o);
  const r = s.resume && typeof s.resume === "object" ? s.resume : {};
  s.resume = { url: String(r.url || ""), name: String(r.name || ""), size: Number(r.size) || 0, updated: String(r.updated || ""), show: r.show !== false, label: String(r.label || "Resume") };
  return s;
}

// The three colours in use: a preset, or his own picks.
export const paletteOf = (s) => (s.colors.name === "custom" ? s.colors : PALETTES[s.colors.name] || PALETTES.frosted);

/* ---------- preview mode ---------- */
export function demoLoad() {
  try {
    const s = localStorage.getItem(DEMO_KEY);
    if (s) return normalise(JSON.parse(s));
  } catch (_) {}
  return normalise({ settings: clone(seedSettings), nodes: clone(seedNodes), edges: clone(seedEdges) });
}
export function demoSave(data) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(data)); return true; } catch (_) { return false; }
}
export function demoReset() {
  try { localStorage.removeItem(DEMO_KEY); } catch (_) {}
}

/* ---------- public read (no library needed) ---------- */
async function rest(path) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY } });
  if (!r.ok) throw new Error(`Could not load ${path.split("?")[0]} (${r.status})`);
  return r.json();
}

export async function loadPublic() {
  if (!LIVE) return demoLoad();
  const [settings, nodes, edges] = await Promise.all([
    rest("settings?select=*&id=eq.1"),
    rest("nodes?select=*&public=eq.true&order=sort.asc,title.asc"),
    rest("edges?select=a,b"),
  ]);
  return normalise({ settings: settings[0] || {}, nodes, edges });
}

export const pairOf = pair;
