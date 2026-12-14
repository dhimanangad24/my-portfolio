// A small force-directed graph drawn on canvas, in the spirit of Obsidian's
// graph view. No libraries.
import { CLUSTERS } from "./seed.js";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const colorOf = (d) => (d.kind === "me" ? "#f4f4f5" : (CLUSTERS[d.cluster] || CLUSTERS.build).color);
const rgba = (h, a) => {
  const n = parseInt(h.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
let seedN = 0;

export class Graph {
  constructor(cv, o = {}) {
    this.cv = cv; this.c = cv.getContext("2d"); this.o = o;
    this.nodes = []; this.links = []; this.map = new Map(); this.adj = new Map();
    this.cam = { x: 0, y: 0, k: 1 }; this.camT = null; this.auto = true; this.ox = 0;
    this.hover = null; this.sel = null; this.ext = null; this.focus = null; this.down = null; this.drag = null;
    this.heat = 1; this.run = false; this.W = 0; this.H = 0; this.dpr = 1;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(cv);
    this.io = new IntersectionObserver((es) => { this.visible = es[0].isIntersecting; });
    this.io.observe(cv); this.visible = true;
    this.bind();
  }
  setData(ns, ls) {
    const old = this.map, map = new Map(), had = old.size > 0, fresh = [];
    this.nodes = ns.map((d, i) => {
      let n = old.get(d.id);
      if (!n) {
        const a = i * 2.39996, r = 30 + i * 9;
        n = { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, h: 0, seed: seedN++ * 1.7 };
        if (had) fresh.push(n);
      }
      n.d = d; n.id = d.id; n.i = i; map.set(d.id, n); return n;
    });
    this.map = map;
    this.links = ls.filter(([a, b]) => map.has(a) && map.has(b)).map(([a, b], i) => ({ s: map.get(a), t: map.get(b), i }));
    this.adj = new Map(this.nodes.map((n) => [n.id, new Set([n.id])]));
    for (const n of this.nodes) n.deg = 0;
    for (const l of this.links) { l.s.deg++; l.t.deg++; this.adj.get(l.s.id).add(l.t.id); this.adj.get(l.t.id).add(l.s.id); }
    for (const n of fresh) {
      const nb = [...this.adj.get(n.id)].find((id) => id !== n.id && !fresh.includes(map.get(id)));
      if (nb) { const m = map.get(nb); n.x = m.x + (Math.random() - 0.5) * 40; n.y = m.y + (Math.random() - 0.5) * 40; }
    }
    for (const n of this.nodes) {
      const k = n.d.kind;
      n.r = k === "me" ? 12 : k === "skill" ? 4.5 + Math.sqrt(n.deg) * 1.4 : 5 + Math.sqrt(n.deg) * 1.9;
    }
    for (const k of ["hover", "sel", "ext"]) if (this[k] && !map.has(this[k].id)) this[k] = null;
    this.heat = Math.max(this.heat, had ? 0.5 : 1);
  }
  setSel(id) { this.sel = this.map.get(id) || null; }
  resize() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h) return;
    this.dpr = Math.min(2, devicePixelRatio || 1); this.W = w; this.H = h;
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
  }
  pt(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  toWorld(p) { return { x: (p.x - this.W / 2 - this.ox) / this.cam.k + this.cam.x, y: (p.y - this.H / 2) / this.cam.k + this.cam.y }; }
  hit(p) {
    let best = null, bd = 1e9;
    for (const n of this.nodes) {
      const d = Math.hypot(n.sx - p.x, n.sy - p.y), lim = Math.max(n.rr || 6, 6) + 9;
      if (d < lim && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  select(n, user) {
    this.sel = n;
    if (n && this.o.zoomTo) this.camT = { k: Math.max(this.cam.k, this.o.zoomTo) };
    else if (!n) { this.camT = null; this.auto = true; }
    if (user) this.o.onSelect?.(n);
  }
  bind() {
    const cv = this.cv;
    cv.addEventListener("pointerdown", (e) => {
      const p = this.pt(e), n = this.hit(p);
      this.down = { p, n, moved: false, cam: { ...this.cam }, touch: e.pointerType === "touch" };
      if (n) { this.drag = { n }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} }
    });
    cv.addEventListener("pointermove", (e) => {
      const p = this.pt(e); this.mx = p.x; this.my = p.y;
      if (this.down) {
        const dx = p.x - this.down.p.x, dy = p.y - this.down.p.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) this.down.moved = true;
        if (this.drag && this.down.moved) {
          const w = this.toWorld(p); this.drag.n.x = w.x; this.drag.n.y = w.y;
          this.heat = Math.max(this.heat, 0.3); cv.style.cursor = "grabbing";
        } else if (!this.drag && this.down.moved && this.o.pan !== false && !this.down.touch) {
          this.auto = false; this.camT = null;
          this.cam.x = this.down.cam.x - dx / this.cam.k; this.cam.y = this.down.cam.y - dy / this.cam.k;
          cv.style.cursor = "grabbing";
        }
      } else {
        const n = this.hit(p);
        if (n !== this.hover) { this.hover = n; cv.style.cursor = n ? "pointer" : "grab"; this.o.onHover?.(n); }
      }
    });
    cv.addEventListener("pointerup", () => {
      if (!this.down) return;
      const { n, moved } = this.down; this.down = null; this.drag = null;
      cv.style.cursor = this.hover ? "pointer" : "grab";
      if (!moved) this.select(n, true);
    });
    cv.addEventListener("pointercancel", () => { this.down = null; this.drag = null; });
    cv.addEventListener("pointerleave", () => { if (!this.down) { this.hover = null; this.o.onHover?.(null); } this.mx = null; });
    if (this.o.zoom !== false)
      cv.addEventListener("wheel", (e) => {
        if (this.o.zoomNeedsKey && !(e.ctrlKey || e.metaKey)) return;
        e.preventDefault(); this.auto = false;
        const p = this.pt(e), w = this.toWorld(p);
        this.cam.k = Math.min(4, Math.max(0.3, this.cam.k * Math.exp(-e.deltaY * 0.0015)));
        if (this.camT) this.camT.k = this.cam.k;
        const w2 = this.toWorld(p);
        if (!this.sel) { this.cam.x += w.x - w2.x; this.cam.y += w.y - w2.y; }
      }, { passive: false });
  }
  start() {
    if (this.run) return; this.run = true;
    const f = (t) => { if (!this.run) return; if (this.visible && !document.hidden) this.frame(t); this.raf = requestAnimationFrame(f); };
    this.raf = requestAnimationFrame(f);
  }
  stop() { this.run = false; cancelAnimationFrame(this.raf); }
  step(t) {
    const N = this.nodes, a = Math.max(this.heat, 0.035), len = this.o.len || 72;
    this.heat *= 0.985;
    for (let i = 0; i < N.length; i++) {
      const p = N[i];
      for (let j = i + 1; j < N.length; j++) {
        const q = N[j];
        let dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
        if (d2 > 300000) continue;
        const d = Math.sqrt(d2), f = (2200 / d2) * a;
        dx /= d; dy /= d; p.vx -= dx * f; p.vy -= dy * f; q.vx += dx * f; q.vy += dy * f;
      }
    }
    for (const l of this.links) {
      const dx = l.t.x - l.s.x, dy = l.t.y - l.s.y, d = Math.hypot(dx, dy) || 1, f = (d - len) * 0.025 * a;
      const fx = (dx / d) * f, fy = (dy / d) * f;
      l.s.vx += fx; l.s.vy += fy; l.t.vx -= fx; l.t.vy -= fy;
    }
    const dn = this.drag && this.down && this.down.moved ? this.drag.n : null;
    for (const n of N) {
      n.vx -= n.x * 0.005 * a; n.vy -= n.y * 0.005 * a;
      if (!reduce) { n.vx += Math.sin(t * 0.0006 + n.seed) * 0.012; n.vy += Math.cos(t * 0.0005 + n.seed * 1.3) * 0.012; }
      if (n === dn) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.8; n.vy *= 0.8; n.x += n.vx; n.y += n.vy;
    }
  }
  camera() {
    const c = this.cam; let T = null;
    if (this.camT && this.sel) T = { x: this.sel.x, y: this.sel.y, k: this.camT.k };
    else if (this.auto && this.nodes.length) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const n of this.nodes) { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x); y1 = Math.max(y1, n.y); }
      const pad = this.o.pad || 90, wx = this.W - pad * 2 - Math.abs(this.ox) * 2, hy = this.H - pad * 2;
      T = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.max(0.35, Math.min(this.o.maxK || 1.8, wx / (x1 - x0 || 1), hy / (y1 - y0 || 1))) };
    }
    if (T) { c.x += (T.x - c.x) * 0.07; c.y += (T.y - c.y) * 0.07; c.k += (T.k - c.k) * 0.07; }
    const tox = this.o.ox ? this.o.ox(this.W) : 0;
    this.ox += (tox - this.ox) * 0.12;
  }
  frame(t) {
    if (!this.W) this.resize(); if (!this.W) return;
    this.step(t); this.camera();
    const c = this.c, k = this.cam.k;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H);
    for (const n of this.nodes) { n.sx = (n.x - this.cam.x) * k + this.W / 2 + this.ox; n.sy = (n.y - this.cam.y) * k + this.H / 2; }
    this.draw();
  }
  draw() {
    const c = this.c, k = this.cam.k, act = this.hover || this.ext || this.sel, nb = act && this.adj.get(act.id), fo = this.focus;
    const lit = (n) => (nb ? nb.has(n.id) : fo ? fo.has(n.id) : true);
    const bg = this.o.bg || "#0c0c0e";
    for (const l of this.links) {
      const on = act && (l.s === act || l.t === act), L = lit(l.s) && lit(l.t);
      c.strokeStyle = on ? rgba(colorOf(act.d), 0.85) : rgba("#a5a9b8", L ? (fo && !nb ? 0.4 : 0.22) : 0.05);
      c.lineWidth = on ? 1.6 : 1;
      c.beginPath(); c.moveTo(l.s.sx, l.s.sy); c.lineTo(l.t.sx, l.t.sy); c.stroke();
    }
    for (const n of this.nodes) {
      const L = lit(n), cl = colorOf(n.d);
      n.h += ((n === act ? 1 : 0) - n.h) * 0.2;
      const r = n.r * Math.sqrt(k) * (1 + n.h * 0.35); n.rr = r;
      c.globalAlpha = L ? 1 : 0.14;
      if ((n === act || n.d.kind === "me") && !reduce) {
        const g = c.createRadialGradient(n.sx, n.sy, 0, n.sx, n.sy, r * 3.4);
        g.addColorStop(0, rgba(cl, n === act ? 0.38 : 0.16)); g.addColorStop(1, rgba(cl, 0));
        c.fillStyle = g; c.beginPath(); c.arc(n.sx, n.sy, r * 3.4, 0, 7); c.fill();
      }
      c.beginPath(); c.arc(n.sx, n.sy, r, 0, 7);
      if (n.d.kind === "skill") { c.fillStyle = bg; c.fill(); c.strokeStyle = cl; c.lineWidth = 1.8; c.stroke(); }
      else { c.fillStyle = cl; c.fill(); }
      if (!n.d.public) {
        c.setLineDash([3, 3]); c.strokeStyle = "#d4d4d8"; c.lineWidth = 1.2;
        c.beginPath(); c.arc(n.sx, n.sy, r + 4, 0, 7); c.stroke(); c.setLineDash([]);
      }
      if (n === this.sel) { c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath(); c.arc(n.sx, n.sy, r + 4.5, 0, 7); c.stroke(); }
      const me = n.d.kind === "me";
      let la = n === act ? 1 : nb && L ? 0.95 : me || r > 8.5 || k > 1.3 ? (L ? 0.72 : 0.1) : fo && L ? 0.8 : 0;
      if (this.o.labels) la = Math.max(la, L ? 0.65 : 0.1);
      if (la > 0) {
        c.globalAlpha = la; c.fillStyle = "#ececef";
        c.font = `${me || n === act ? 600 : 500} ${me ? 13 : 12}px Inter,system-ui,sans-serif`;
        c.textAlign = "center"; c.fillText(n.d.title || "Untitled", n.sx, n.sy + r + 15);
      }
    }
    c.globalAlpha = 1;
  }
}
