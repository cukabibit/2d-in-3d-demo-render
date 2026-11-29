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
  PAK_BUDI_OUTFIT, KID, townsfolk,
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
// Trader generik pembawa acara (bukan tokoh bernama): setelan navy + dasi hijau (PAK_BUDI).
// Anak penjual limun: KID (jaket oranye, topi merah). Antrean: townsfolk.
const WHO_TRADER: Who = { i: 2, o: PAK_BUDI_OUTFIT, okey: "trader" };
const WHO_KID: Who = { i: 3, o: KID, okey: "kid" };
const WHO_BUYER = (v: number): Who => ({ i: 10 + v, o: townsfolk(v), okey: `buyer${v}` });

/** Flying Dollar Bills & Gold Coins Card (520x520) — varian dolar dari fxMoneyFly */
const fxDollarFly = (p: Pen, phase: number) => {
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
    g.fillText("$", 0, 8);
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

// ---------------- Stage: Trader di aula bursa + anak limun di stan (10 shots) ----------------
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

  const trader = (expr: FrontOpts["expr"], swapAt: number, prop: FrontOpts["prop"] = "calc", scale = 0.84, extra: Partial<FrontOpts> = {}) =>
    addChar(WHO_TRADER, 0.0, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.1, 20),
      expr: t < swapAt - LEAD ? expr : "grin",
      blink: lidAt(t, 2, [swapAt]),
      tilt: liveTilt(t, 2, 2.6),
      headTilt: liveHead(t, 2, 4.0),
      prop,
      wave: q(Math.sin(t * 4.2), 10),
      look: 1,
      facing: 1,
      ...extra,
    }, scale);

  if (id === 1) {
    // Shot 1 (0..298): hook — Kamis pagi NASDAQ, bel berbunyi, perusahaan 6 tahun senilai $2T; masih rugi.
    const hopTrillion = hopY(t, 5.84, 0.4, 0.12);
    addChar(WHO_TRADER, 0.0, hopTrillion, -0.55, {
      mode: "stand",
      phase: q(t * 1.1, 20),
      expr: t < 8.0 - LEAD ? "shock" : "nervous",
      blink: lidAt(t, 2, [8.0]),
      tilt: liveTilt(t, 2, 2.8) + 2,
      headTilt: liveHead(t, 2, 4.0) + 3,
      prop: "calc",
      wave: q(Math.sin(t * 4.2), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    out.fx.push({
      key: "fx|badge|s1",
      cw: 560, ch: 260,
      draw: (p) => fxBadge(p, "$2 TRILLION!", "A SIX YEAR OLD COMPANY", "#ffd43b", INK),
      x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
      w: 0.82, h: 0.38,
    });
  } else if (id === 2) {
    // Shot 2 (298..495): $33 miliar/9 bulan, ~$5 juta/jam — trader di depan monitor chart.
    trader("smile", 14.5, "calc", 0.84, { tilt: liveTilt(t, 2, 2.6) + 4 });

    if (f >= 340 && f <= 470) {
      const ph = q(clamp01((f - 340) / 60), 20);
      out.fx.push({
        key: `fx|dollars|s2|${ph}`,
        cw: 520, ch: 520,
        draw: (p) => fxDollarFly(p, ph),
        x: 0.85, y: 1.9, z: -2.2,
        w: 0.6, h: 0.6,
      });
    }
  } else if (id === 3) {
    // Shot 3 (495..656): berapa yang terkumpul? $81 miliar. Rekor.
    const hopRecord = hopY(t, 21.2, 0.4, 0.12);
    addChar(WHO_TRADER, 0.0, hopRecord, -0.55, {
      mode: "stand",
      phase: q(t * 1.2, 20),
      expr: t < 20.8 - LEAD ? "shock" : "grin",
      blink: lidAt(t, 2, [20.8]),
      tilt: liveTilt(t, 2, 3.0),
      headTilt: liveHead(t, 2, 4.6),
      prop: f >= 620 ? "point_up" : "calc",
      wave: q(Math.sin(t * 4.8), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    if (f >= 560) {
      out.fx.push({
        key: "fx|badge|s3",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "$81 BILLION!", "LARGEST IPO EVER", "#2ecc71", "#ffffff"),
        x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
        w: 0.82, h: 0.38,
      });
    }
  } else if (id === 4) {
    // Shot 4 (656..752): rekor lama SpaceX, Juni — trader mengangguk ke papan rekor.
    trader("smile", 24.5, "calc", 0.84, { headTilt: liveHead(t, 2, 4.0) + 4 });

    if (f >= 690) {
      out.fx.push({
        key: "fx|badge|s4",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "OLD RECORD: SPACEX", "$75 BILLION • JUNE 2026", "#8a94a6", "#ffffff"),
        x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
        w: 0.9, h: 0.42,
      });
    }
  } else if (id === 5) {
    // Shot 5 (752..1097): pesta perusahaan; masalah pembeli; kenapa bayar $2T; IPO terbesar dibuka di $2T.
    addChar(WHO_TRADER, 0.0, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.15, 20),
      expr: t < 33.0 - LEAD ? "stern" : "shock",
      blink: lidAt(t, 2, [33.0]),
      tilt: liveTilt(t, 2, 3.0) + 4,
      headTilt: liveHead(t, 2, 4.2),
      prop: f >= 1000 ? "point_up" : "calc",
      wave: q(Math.sin(t * 4.5), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    if (f >= 1050) {
      out.fx.push({
        key: "fx|badge|s5",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "OPENED AT $2 TRILLION", "BIGGEST IPO IN HISTORY", "#ffd43b", INK),
        x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
        w: 0.9, h: 0.42,
      });
    }
  } else if (id === 6) {
    // Shot 6 (1097..1407): CITRA SENTRAL — stan limun: anak penjual + antrean pembeli.
    addChar(WHO_KID, 1.15, 0, -1.2, {
      mode: "stand",
      phase: q(t * 1.3, 20),
      expr: t < 44.0 - LEAD ? "smile" : "laugh",
      blink: lidAt(t, 3, [44.0]),
      tilt: liveTilt(t, 3, 2.6),
      headTilt: liveHead(t, 3, 4.4),
      prop: "icecream",
      wave: q(Math.sin(t * 4.6), 10),
      look: 1,
      facing: 1,
    }, 0.72);

    // antrean: dua pembeli menghadap stan (kiri, sedikit ke depan)
    addChar(WHO_BUYER(0), -0.9, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.0, 20),
      expr: "neutral",
      blink: lidAt(t, 10),
      tilt: liveTilt(t, 10, 2.4),
      headTilt: liveHead(t, 10, 3.8),
      prop: undefined,
      wave: q(Math.sin(t * 3.8), 10),
      look: 1,
      facing: 1,
    }, 0.8, true, true);
    addChar(WHO_BUYER(1), -0.55, 0, -1.05, {
      mode: "stand",
      phase: q(t * 1.0, 20),
      expr: "smile",
      blink: lidAt(t, 11),
      tilt: liveTilt(t, 11, 2.4),
      headTilt: liveHead(t, 11, 3.8),
      prop: undefined,
      wave: q(Math.sin(t * 4.0), 10),
      look: 1,
      facing: 1,
    }, 0.8, true, true);

    if (f >= 1290 && f <= 1370) {
      const st = q(clamp01((f - 1290) / 40), 20);
      out.fx.push({
        key: `fx|stars|s6|${st}`,
        cw: 500, ch: 500,
        draw: (p) => fxStars(p, st),
        x: 1.15, y: 2.0, z: -1.2,
        w: 0.5, h: 0.5,
      });
    }
  } else if (id === 7) {
    // Shot 7 (1407..1534): insider 315 juta saham — uang/saham beterbangan di kerumunan.
    trader("nervous", 50.0, "calc", 0.84);

    if (f >= 1420 && f <= 1520) {
      const ph = q(clamp01((f - 1420) / 60), 20);
      out.fx.push({
        key: `fx|dollars|s7|${ph}`,
        cw: 520, ch: 520,
        draw: (p) => fxDollarFly(p, ph),
        x: 0.0, y: 1.95, z: -0.9,
        w: 0.7, h: 0.7,
      });
    }
    if (f >= 1480) {
      out.fx.push({
        key: "fx|badge|s7",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "315 MILLION SHARES", "INSIDERS COULD SELL DAY ONE", "#ff6b6b", "#ffffff"),
        x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
        w: 0.9, h: 0.42,
      });
    }
  } else if (id === 8) {
    // Shot 8 (1534..1736): $83 / $111,50 / $97 — trader di depan papan harga.
    addChar(WHO_TRADER, 0.0, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.2, 20),
      expr: t < 55.0 - LEAD ? "smile" : "nervous",
      blink: lidAt(t, 2, [55.0]),
      tilt: liveTilt(t, 2, 3.0),
      headTilt: liveHead(t, 2, 4.4),
      prop: f >= 1620 ? "point_up" : "calc",
      wave: q(Math.sin(t * 4.6), 10),
      look: 1,
      facing: 1,
    }, 0.84);

    if (f >= 1580) {
      out.fx.push({
        key: "fx|badge|s8",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "$83 → $111.50 → $97", "PRICED • OPENED • CLOSED", "#4fc3f7", "#ffffff"),
        x: 0.0, y: 2.08 + Math.sin(t * 3.8) * 0.03, z: -0.95,
        w: 0.9, h: 0.42,
      });
    }
  } else if (id === 9) {
    // Shot 9 (1736..1817): CU trader — "Is two trillion dollars a price or a prayer?"
    const hopPrayer = hopY(t, 59.92, 0.42, 0.1);
    addChar(WHO_TRADER, 0.0, hopPrayer, -0.55, {
      mode: "stand",
      phase: q(t * 1.0, 20),
      expr: t < 59.9 - LEAD ? "nervous" : "shock",
      blink: lidAt(t, 2, [59.9]),
      tilt: liveTilt(t, 2, 2.4),
      headTilt: liveHead(t, 2, 3.8),
      prop: undefined,
      wave: q(Math.sin(t * 4.0), 10),
      look: 1,
      facing: 1,
    }, 0.9);
  } else if (id === 10) {
    // Shot 10 (1817..1870): golden penutup — bel berbunyi lagi besok.
    addChar(WHO_TRADER, 0.0, 0, -0.55, {
      mode: "stand",
      phase: q(t * 1.0, 20),
      expr: t < 61.5 - LEAD ? "smile_closed" : "smile",
      blink: lidAt(t, 2, [61.5]),
      tilt: liveTilt(t, 2, 2.4) + 2,
      headTilt: liveHead(t, 2, 3.6),
      prop: "calc",
      wave: q(Math.sin(t * 3.6), 10),
      look: 1,
      facing: 1,
    }, 0.86);

    if (f >= 1840) {
      out.fx.push({
        key: "fx|badge|s10",
        cw: 560, ch: 260,
        draw: (p) => fxBadge(p, "THE BELL RINGS AGAIN", "TOMORROW.", "#ffd43b", INK),
        x: 0.0, y: 2.08 + Math.sin(t * 3.2) * 0.03, z: -0.95,
        w: 0.86, h: 0.4,
      });
    }
  }

  return out;
};
