// 2D Character Cast & Cartoon Effect Cards for "Mendaki Gunung" (Raka di Everest).
// Uses 3x supersampled (1800x3000) lit cardShade sprites, contact/cast shadow blobs, and NOINK layer 3.
// Follows skill/references/reports/motion.md & Gold Benchmark kosan/cast.ts:
// - Bouncy walk cycles ("march" / "stroll" with 4.8% height bob & weight-shift sway)
// - Hop / jump arcs with crouch anticipation on celebration & shock beats
// - 4-frame half/shut/shut/half blinks timed 2 frames (LEAD = 2/FPS) before expression swaps
// - Popping 2D FX cards (fxBurst, fxStars, fxCreak, fxMoneyFly, fxCryptoSwarm, fxBadge)
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxShadow, fxContact, fxBurst, fxStars, fxCreak,
  Outfit, FrontOpts, SideOpts, INK,
  RAKA_OUTFIT,
} from "./toon";
import { FPS, SHOTS, clamp01, smooth, WorldState } from "./story";
import { LightName } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
const ROOTS = new Set<THREE.Object3D>();

export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false;
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}

export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    } else {
      this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0;
    }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;

const tier = (d: number): [number, number, number] =>
  d < 8.5 ? [1800, 3000, 3.0] : d < 14 ? [1080, 1800, 1.8] : [480, 800, 0.8];

const SUN = new THREE.Vector3(0.5, 0.75, 0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: LightName = "golden";

const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

// ---------------- blinks, expression swaps & micro-motion helpers ----------------
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 48 * hh(i * 31 + n, 13));
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
const liveTilt = (t: number, seed: number, amp = 2.6) => q(amp * Math.sin(t * 3.2 + seed), 30);
const liveHead = (t: number, seed: number, amp = 4.0) => q(amp * Math.sin(t * 2.4 + seed * 1.7) + (amp * 0.4) * Math.cos(t * 4.1 + seed), 30);

/** Parabolic hop/jump arc with a 3-frame crouch anticipation */
const hopY = (t: number, t0: number, dur = 0.42, height = 0.16): number => {
  const dt = t - t0;
  if (dt < -0.08 || dt > dur) return 0;
  if (dt < 0) return -0.025 * Math.sin(((dt + 0.08) / 0.08) * Math.PI);
  const u = dt / dur;
  return height * 4 * u * (1 - u);
};

type Who = { i: number; o: Outfit; okey: string };
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, side: boolean, mirror: boolean, fo: FrontOpts, so: SideOpts, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const m = side && mirror, light = light2D(cam, m), seed = ((who.i * 5 + 3) % 7) + 1;
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror: m,
    draw: (p) => (side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

const CONTACT: Record<LightName, [number, number, number]> = {
  space: [0.18, 0.16, 0.32],
  night: [0.18, 0.16, 0.30],
  golden: [0.24, 0.20, 0.33],
  day: [0.20, 0.21, 0.33],
};
const TAIL: [number, number, number] = [0.38, 0.36, 0.56];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");

const blob = (out: Stage, x: number, _y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  const el = Math.asin(Math.min(0.99, Math.max(0.15, SUN.y)));
  const len = Math.min(2.2, Math.max(0.5, 1.4 / Math.tan(el))) * sc, h = len + 0.5 * sc, c = 0.3 * h;
  const tc = hexOf(TAIL, k);
  out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: 0.018, z: z + oz * c, w: 0.72 * sc, h, flat: true, rot });
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: 0.022, z: z + oz * 0.03 * sc, w: 0.54 * sc, h: 0.42 * sc, flat: true, rot });
};

// ---------------- 2D Cartoon FX Cards ----------------

/** Flying Rupiah Money Notes & Gold Coins Card (520x520) */
const fxMoneyFly = (p: Pen, phase: number) => {
  const g = p.g;
  const bills = [
    [130, 260, -0.28, "#2ecc71"],
    [260, 150, 0.16, "#27ae60"],
    [380, 250, 0.34, "#2ecc71"],
  ] as const;
  for (let i = 0; i < bills.length; i++) {
    const [bx, by, rot, col] = bills[i];
    const y = by - ((phase * 95 + i * 40) % 110);
    const x = bx + Math.sin(phase * 4 + i * 2) * 16;
    g.save();
    g.translate(x, y);
    g.rotate(rot + Math.sin(phase * 3 + i) * 0.12);
    g.fillStyle = col;
    g.strokeStyle = INK;
    g.lineWidth = 8;
    g.beginPath();
    g.roundRect(-62, -32, 124, 64, 10);
    g.fill(); g.stroke();
    g.fillStyle = "#fff8e7";
    g.beginPath();
    g.arc(0, 0, 18, 0, Math.PI * 2);
    g.fill(); g.stroke();
    g.fillStyle = INK;
    g.font = "900 22px 'Segoe UI', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("Rp", 0, 8);
    g.restore();
  }
  for (const [cx, cy, off] of [[185, 360, 0.5], [335, 350, 1.8], [260, 95, 3.1]] as const) {
    const y = cy + Math.sin(phase * 5 + off) * 14;
    g.fillStyle = "#ffd43b";
    g.strokeStyle = INK;
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, y, 22, 0, Math.PI * 2);
    g.fill(); g.stroke();
  }
};

/** Floating Crypto Coins Card (BTC, ETH, SOL tokens orbiting on a 520x520 canvas) */
const fxCryptoSwarm = (p: Pen, phase: number) => {
  const g = p.g;
  const coins = [
    [140, 220, "#f39c12", "#ffd43b", "₿", 0.0],
    [265, 135, "#00a8ff", "#70e8ff", "◆", 2.1],
    [380, 230, "#8e44ad", "#2ecc71", "S", 4.2],
  ] as const;
  for (const [cx, cy, outer, inner, sym, off] of coins) {
    const x = cx + Math.sin(phase * 3.5 + off) * 14;
    const y = cy + Math.cos(phase * 4.5 + off) * 16;
    g.fillStyle = outer;
    g.strokeStyle = INK;
    g.lineWidth = 8;
    g.beginPath();
    g.arc(x, y, 42, 0, Math.PI * 2);
    g.fill(); g.stroke();

    g.fillStyle = inner;
    g.beginPath();
    g.arc(x, y, 30, 0, Math.PI * 2);
    g.fill(); g.stroke();

    g.fillStyle = INK;
    g.font = "900 32px 'Segoe UI', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(sym, x, y + 11);
  }
};

/** Comic Floating Price / Alert Badge (560x260) — auto-fits text with generous internal padding so it NEVER overflows the box! */
const fxBadge = (p: Pen, text: string, sub: string, bg: string, fg: string) => {
  const g = p.g;
  g.fillStyle = INK;
  g.beginPath();
  g.roundRect(24, 34, 512, 196, 28);
  g.fill();

  g.fillStyle = bg;
  g.strokeStyle = INK;
  g.lineWidth = 10;
  g.beginPath();
  g.roundRect(16, 22, 512, 196, 28);
  g.fill();
  g.stroke();

  g.fillStyle = fg;
  g.textAlign = "center";

  // Auto-fit main heading within max width 456 px
  let mainSz = 50;
  g.font = `900 ${mainSz}px 'Segoe UI', Arial, sans-serif`;
  while (g.measureText(text).width > 456 && mainSz > 26) {
    mainSz -= 2;
    g.font = `900 ${mainSz}px 'Segoe UI', Arial, sans-serif`;
  }
  g.fillText(text, 272, 112);

  // Auto-fit subtitle within max width 456 px
  let subSz = 31;
  g.font = `800 ${subSz}px 'Segoe UI', Arial, sans-serif`;
  while (g.measureText(sub).width > 456 && subSz > 18) {
    subSz -= 2;
    g.font = `800 ${subSz}px 'Segoe UI', Arial, sans-serif`;
  }
  g.fillText(sub, 272, 174);
};

// ---------------- Character Roster ----------------
// ---------------- Character Roster ----------------
const WHO_RAKA: Who = { i: 1, o: RAKA_OUTFIT, okey: "raka" };

// ---------------- Stage: Raka di lereng & basecamp Everest (10 shots) ----------------
export const stage = (ws: WorldState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const { id, f, t } = ws;
  LNAME = SHOTS[id - 1].light;
  findSun(cam, SUN);

  const addChar = (
    who: Who,
    x: number,
    y: number,
    z: number,
    fo: FrontOpts,
    scale = 0.84,
    side = false,
    mirror = false,
    so: SideOpts = {}
  ) => {
    out.places.push(person(cam, who, x, y, z, side, mirror, fo, so, scale));
    blob(out, x, y, z, scale * 0.95);
  };

  if (id === 1) {
    // Shot 1 (0..170): hook — "Air mendidih cepat, tapi mi tetap keras seperti batu."
    // Raka di lereng, kaget melihat mi keras di mangkuknya.
    const hopBatu = hopY(t, 5.5, 0.4, 0.12);
    addChar(WHO_RAKA, 0.0, hopBatu, -0.55, {
      mode: "stand",
      phase: q(t * 1.1, 20),
      expr: t < 3.0 - LEAD ? "nervous" : "shock",
      blink: lidAt(t, 1, [3.0]),
      tilt: liveTilt(t, 1, 2.8) + 2,
      headTilt: liveHead(t, 1, 4.0) + 3,
      prop: "kopi",
      wave: q(Math.sin(t * 4.2), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    out.fx.push({
      key: "fx|badge|s1",
      cw: 560, ch: 260,
      draw: (p) => fxBadge(p, "AIR MENDIDIH CEPAT!", "TAPI MI TETAP KERAS", "#ffd43b", INK),
      x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
      w: 0.82, h: 0.38,
    });
  } else if (id === 2) {
    // Shot 2 (170..413): Raka tiba di 8.800 m, -20°C, lapar — berjalan menyusuri jalur salju.
    const walkU = clamp01((f - 170) / 130);
    const rx = 0.9 - 0.85 * smooth(walkU);
    addChar(WHO_RAKA, rx, 0, -0.55, {
      mode: walkU < 0.95 ? "march" : "stand",
      phase: q(t * 1.9, 20),
      expr: t < 11.0 - LEAD ? "pained" : "nervous",
      blink: lidAt(t, 1, [11.0]),
      // menggigil kedinginan: getar cepat di tilt
      tilt: liveTilt(t, 1, 2.6) + Math.sin(t * 12) * 1.4,
      headTilt: liveHead(t, 1, 4.2),
      prop: walkU < 0.95 ? undefined : "kopi",
      wave: q(Math.sin(t * 4.5), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    // burst kecil pada kata "lapar." (f ~400)
    if (f >= 388 && f <= 413) {
      const bt = q(clamp01((f - 388) / 24), 20);
      out.fx.push({
        key: `fx|burst|s2|${bt}`,
        cw: 500, ch: 500,
        draw: (p) => fxBurst(p, bt, "#ffd43b", 10, 32, 220),
        x: 0.08, y: 2.04, z: -0.55,
        w: 0.7, h: 0.7,
      });
    }
  } else if (id === 3) {
    // Shot 3 (413..595): kompor menyala, air berbuih cepat, Raka tersenyum.
    addChar(WHO_RAKA, 0.05, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.1, 20),
      expr: t < 17.0 - LEAD ? "smile" : "grin",
      blink: lidAt(t, 1, [17.0]),
      tilt: liveTilt(t, 1, 2.6) + 4, // condong ke kompor
      headTilt: liveHead(t, 1, 4.0) - 3,
      prop: "kopi",
      wave: q(Math.sin(t * 4.0), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    // semburan uap saat air mulai berbuih (f 470..500)
    if (f >= 470 && f <= 500) {
      const bt = q(clamp01((f - 470) / 30), 20);
      out.fx.push({
        key: `fx|burst|s3|${bt}`,
        cw: 500, ch: 500,
        draw: (p) => fxBurst(p, bt, "#ffffff", 8, 30, 180),
        x: 0.55, y: 0.95, z: -1.05,
        w: 0.55, h: 0.55,
      });
    }
  } else if (id === 4) {
    // Shot 4 (595..826): tunggu 3 menit, mi masih keras seperti mengunyah karet gelang.
    const hopKaret = hopY(t, 27.3, 0.4, 0.1);
    addChar(WHO_RAKA, 0.0, hopKaret, -0.55, {
      mode: "stand",
      phase: q(t * 1.2, 20),
      expr: t < 24.5 - LEAD ? "nervous" : "pained",
      blink: lidAt(t, 1, [24.5]),
      tilt: liveTilt(t, 1, 3.0),
      headTilt: liveHead(t, 1, 4.6) + (t >= 24.5 ? Math.sin(t * 6) * 6 : 0), // geleng-geleng mengunyah
      prop: "kopi",
      wave: q(Math.sin(t * 4.8), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    if (f >= 700) {
      out.fx.push({
        key: "fx|badge|s4",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "MASIH KERAS!", "SEPERTI KARET GELANG", "#ff6b6b", "#ffffff"),
        x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
        w: 0.82, h: 0.38,
      });
    }
  } else if (id === 5) {
    // Shot 5 (826..996): coba lagi, api lebih besar, hasilnya sama saja.
    addChar(WHO_RAKA, 0.05, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.15, 20),
      expr: t < 31.0 - LEAD ? "stern" : "shock",
      blink: lidAt(t, 1, [31.0]),
      tilt: liveTilt(t, 1, 3.0) + 4,
      headTilt: liveHead(t, 1, 4.2),
      prop: f >= 900 ? "point_up" : "kopi",
      wave: q(Math.sin(t * 4.5), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    // api membesar (f 850..875)
    if (f >= 850 && f <= 875) {
      const bt = q(clamp01((f - 850) / 25), 20);
      out.fx.push({
        key: `fx|burst|s5|${bt}`,
        cw: 500, ch: 500,
        draw: (p) => fxBurst(p, bt, "#ffb347", 10, 32, 210),
        x: 0.55, y: 0.85, z: -1.05,
        w: 0.6, h: 0.6,
      });
    }
  } else if (id === 6) {
    // Shot 6 (996..1105): CU Raka tegas — "Bukan kompornya. Bukan mi palsu."
    addChar(WHO_RAKA, 0.0, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.0, 20),
      expr: t < 35.5 - LEAD ? "stern" : "grin",
      blink: lidAt(t, 1, [35.5]),
      tilt: liveTilt(t, 1, 2.4),
      headTilt: liveHead(t, 1, 3.8),
      prop: undefined,
      wave: q(Math.sin(t * 4.0), 10),
      look: 1,
      facing: 1,
    }, 0.9);
  } else if (id === 7) {
    // Shot 7 (1105..1542): penjelasan tekanan — Raka berjalan ke papan termometer, menunjuk "71°C".
    const walkU = clamp01((f - 1105) / 95);
    const rx = 0.3 - 0.5 * smooth(walkU);
    addChar(WHO_RAKA, rx, 0, -0.55, {
      mode: walkU < 0.95 ? "march" : "stand",
      phase: q(t * 1.6, 20),
      expr: t < 46.0 - LEAD ? "smile" : "grin",
      blink: lidAt(t, 1, [46.0]),
      tilt: liveTilt(t, 1, 3.0) + (f >= 1440 ? 4 : 0),
      headTilt: liveHead(t, 1, 4.4),
      prop: f >= 1440 ? "point_up" : undefined,
      wave: q(Math.sin(t * 4.2), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    // badge penjelasan saat Raka menunjuk papan (f >= 1440)
    if (f >= 1440) {
      out.fx.push({
        key: "fx|badge|s7",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "71°C BUKAN 100°C!", "TEKANAN UDARA 1/3", "#4fc3f7", "#ffffff"),
        x: -0.35, y: 2.28 + Math.sin(t * 3.8) * 0.03, z: -1.4,
        w: 0.9, h: 0.42,
      });
    }
  } else if (id === 8) {
    // Shot 8 (1542..1761): analogi air mandi hangat — Raka tertawa dengan mangkuknya.
    const hopTawa = hopY(t, 54.8, 0.42, 0.14);
    addChar(WHO_RAKA, 0.0, hopTawa, -0.55, {
      mode: "stand",
      phase: q(t * 1.4, 20),
      expr: "laugh",
      blink: lidAt(t, 1),
      tilt: liveTilt(t, 1, 3.4) - 3,
      headTilt: liveHead(t, 1, 5.0),
      prop: "kopi",
      wave: q(Math.sin(t * 5.5), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    // bintang tawa di atas kepala (f 1660..1740)
    if (f >= 1660 && f <= 1740) {
      const st = q(clamp01((f - 1660) / 40), 20);
      out.fx.push({
        key: `fx|stars|s8|${st}`,
        cw: 500, ch: 500,
        draw: (p) => fxStars(p, st),
        x: 0.1, y: 2.1, z: -0.55,
        w: 0.6, h: 0.6,
      });
    }
  } else if (id === 9) {
    // Shot 9 (1761..2077): panci presto — Raka tersenyum, menunjuk presto.
    addChar(WHO_RAKA, 0.05, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.2, 20),
      expr: t < 64.0 - LEAD ? "grin" : "laugh",
      blink: lidAt(t, 1, [64.0]),
      tilt: liveTilt(t, 1, 3.0) + 3,
      headTilt: liveHead(t, 1, 4.4),
      prop: f >= 1834 ? "point_up" : "kopi",
      wave: q(Math.sin(t * 4.6), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    // desis katup uap presto (f 1800..1860)
    if (f >= 1800 && f <= 1860) {
      const bt = q(clamp01((f - 1800) / 30), 20);
      out.fx.push({
        key: `fx|burst|s9|${bt}`,
        cw: 500, ch: 500,
        draw: (p) => fxBurst(p, bt, "#ffffff", 8, 30, 190),
        x: 0.98, y: 0.9, z: -0.95,
        w: 0.55, h: 0.55,
      });
    }
  } else if (id === 10) {
    // Shot 10 (2077..2370): senja keemasan — Raka makan mi keras, kuah hangat; penutup "kesabaran".
    addChar(WHO_RAKA, 0.0, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.0, 20),
      expr: t < 76.0 - LEAD ? "smile_closed" : "smile",
      blink: lidAt(t, 1, [76.0]),
      tilt: liveTilt(t, 1, 2.4) + 2,
      headTilt: liveHead(t, 1, 3.6),
      prop: "kopi",
      wave: q(Math.sin(t * 3.6), 10),
      look: 1,
      facing: 1,
    }, 0.86);

    if (f >= 2280) {
      out.fx.push({
        key: "fx|badge|s10",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "KESABARAN.", "HAL TERSULIT DI EVEREST", "#ffd43b", INK),
        x: 0.0, y: 2.08 + Math.sin(t * 3.2) * 0.03, z: -0.95,
        w: 0.86, h: 0.4,
      });
    }
  }

  return out;
};
