// Timeline of "Mendaki Gunung" (Everest): 10 shots & 20 camera beats locked to
// gunung-naskah-draft.md (10 kalimat, 195 kata; batas PROVISIONAL dari hitungan kata
// @0.405 dtk/kata — TOTAL 2370 frame @ 30 fps = 79.0 dtk; koreksi persis dari timing
// kalimat narasi final saat suara dipilih).
// Camera grammar dari demo (motion.md & Gold Benchmark): slow push-in, smootherstep glide,
// hard cut pada macro insert & reframe dramatis, impact kick 7 frame, white flash setelah hook.
import { LightName } from "./lights";

export const FPS = 30;
export const TOTAL = 2370;
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export type ShotDef = {
  id: number;
  a: number;
  b: number;
  light: LightName;
  sunAz?: number;
  sunEl?: number;
};

// 10 Shots — satu shot per kalimat naskah (batas provisional, lihat header)
export const SHOTS: ShotDef[] = [
  { id: 1,  a: 0,    b: 170,  light: "day",    sunAz: 55, sunEl: 44 }, // 0.0-5.7s: hook — air mendidih cepat, mi keras seperti batu (14 kata)
  { id: 2,  a: 170,  b: 413,  light: "day",    sunAz: 56, sunEl: 44 }, // 5.7-13.8s: Raka sampai di 8.800 m, -20°C, lapar (20 kata) -> FLASH_AT 413
  { id: 3,  a: 413,  b: 595,  light: "day",    sunAz: 54, sunEl: 43 }, // 13.8-19.8s: kompor menyala, air berbuih cepat, Raka tersenyum (15 kata)
  { id: 4,  a: 595,  b: 826,  light: "day",    sunAz: 55, sunEl: 44 }, // 19.8-27.5s: tunggu 3 menit, mi masih keras seperti mengunyah karet gelang (19 kata)
  { id: 5,  a: 826,  b: 996,  light: "day",    sunAz: 56, sunEl: 44 }, // 27.5-33.2s: coba lagi, api lebih besar, hasilnya sama (14 kata)
  { id: 6,  a: 996,  b: 1105, light: "day",    sunAz: 55, sunEl: 43 }, // 33.2-36.8s: bukan kompornya, bukan mi palsu (9 kata)
  { id: 7,  a: 1105, b: 1542, light: "day",    sunAz: 57, sunEl: 45 }, // 36.8-51.4s: udara tipis, tekanan 1/3, air menyerah di 71° bukan 100° (36 kata)
  { id: 8,  a: 1542, b: 1761, light: "day",    sunAz: 55, sunEl: 44 }, // 51.4-58.7s: analogi — memasak mi dengan air mandi hangat (18 kata)
  { id: 9,  a: 1761, b: 2077, light: "day",    sunAz: 56, sunEl: 44 }, // 58.7-69.2s: panci presto, atau makan mi setengah matang sambil tertawa (26 kata)
  { id: 10, a: 2077, b: TOTAL, light: "golden", sunAz: 52, sunEl: 30 }, // 69.2-79.0s: malam itu Raka makan — mi keras, kuah hangat, pelajaran: kesabaran (24 kata)
];

export const XFADE: Record<number, number> = { 3: 6, 7: 6, 10: 8 };
export const FLASH_AT = 413;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) {
      return [
        { id: s.id - 1, alpha: 1 },
        { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) },
      ];
    }
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

export type WorldState = {
  id: number;
  f: number;
  t: number;
  u: number;
  setKind: "slope" | "camp";
  showStars: boolean;
  showMoon: boolean;
};

export const worldState = (id: number, f: number): WorldState => {
  const s = SHOTS[id - 1];
  const u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  const t = f / FPS;

  let setKind: WorldState["setKind"] = "slope";
  let showStars = false;
  let showMoon = false;

  if (id === 1 || id === 2 || id === 7) {
    setKind = "slope";
  } else {
    setKind = "camp";
    // shot 10: senja keemasan, bintang + bulan mulai muncul
    if (id === 10) {
      showStars = true;
      showMoon = true;
    }
  }

  return { id, f, t, u, setKind, showStars, showMoon };
};

// ---------------- Reference Camera Engine ----------------
export type CamPose = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<CamPose> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };

const mix = (a: CamPose, b: CamPose, k: number): CamPose => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k,
  roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): CamPose => ({ fov: 38, roll: 0, ...c });
const run = (keys: Key[], f: number): CamPose => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 22)));
  }
  return cur;
};
const T = (f: number) => f / FPS;

/** Push-in factor since f0: subject grows ~rate per frame; `punch` raises it for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 28) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 7, (n - i - 0.5) / 7));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<CamPose> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<CamPose> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

// ---- 20 Multi-Angle Beat Framings (Wide lereng <-> Macro kompor/panci <-> CU Raka <-> Dutch) ----
// Shot 1 (0..170): Wide low-angle lereng salju + puncak Everest -> Glide ke MCU Raka + panci ("mi keras seperti batu")
// S1a wide SEJATI: kamera jauh (9 m dari Raka) supaya Raka kecil & gunung terbaca; langit tidak mendominasi.
const S1a = (f: number) => dolly([0.5, 1.6, 8.5], [0, 2.2, -14], pushK(f, 0, 0.0015), { fov: 40, roll: -0.02 });
const S1b = (f: number) => dolly([-0.5, 1.5, 3.2], [0.1, 1.3, -0.8], pushK(f, 90, 0.003, 0.006, 20), { fov: 36, roll: 0.03 });

// Shot 2 (170..413): Side march menyusuri jalur -> Front push-in Raka kedinginan + lapar -> FLASH_AT 413
const S2a = (f: number) => dolly([2.6, 1.4, 1.2], [-0.2, 1.2, -1.2], pushK(f, 170, 0.0026), { fov: 38, roll: 0.03 });
const S2b = (f: number) => dolly([0.2, 1.5, 3.4], [0, 1.35, -0.6], pushK(f, 300, 0.003, 0.006, 20), { fov: 35, roll: -0.03 });

// Shot 3 (413..595): Macro kompor menyala + air berbuih -> Medium Raka tersenyum
const S3a = (f: number) => dolly([0.75, 1.0, 1.6], [0.55, 0.55, -1.05], pushK(f, 413, 0.0032, 0.007, 20), { fov: 33, roll: -0.04 });
const S3b = (f: number) => dolly([-0.45, 1.5, 3.3], [0.15, 1.35, -0.7], pushK(f, 500, 0.0028), { fov: 36, roll: 0.03 });

// Shot 4 (595..826): Macro mangkuk mi keras -> CU Raka mengunyah ("karet gelang")
const S4a = (f: number) => dolly([0.35, 1.15, 1.9], [0.3, 0.9, -0.6], pushK(f, 595, 0.0032, 0.007, 20), { fov: 33, roll: 0.04 });
const S4b = (f: number) => dolly([-0.3, 1.5, 2.9], [0, 1.4, -0.55], pushK(f, 710, 0.003, 0.006, 22), { fov: 34, roll: -0.04 });

// Shot 5 (826..996): Close-up api kompor lebih besar -> Medium Raka menggeleng ("hasilnya sama saja")
const S5a = (f: number) => dolly([0.7, 0.9, 1.5], [0.55, 0.5, -1.05], pushK(f, 826, 0.0032, 0.007, 20), { fov: 33, roll: -0.05 });
const S5b = (f: number) => dolly([0.1, 1.55, 3.1], [0, 1.4, -0.6], pushK(f, 910, 0.003, 0.006, 20), { fov: 35, roll: 0.04 });

// Shot 6 (996..1105): CU Raka tegas ("bukan kompornya, bukan mi palsu")
const S6a = (f: number) => dolly([-0.35, 1.5, 2.6], [0, 1.45, -0.55], pushK(f, 996, 0.0035, 0.008, 24), { fov: 33, roll: -0.05 });

// Shot 7 (1105..1542): Wide lereng + papan termometer -> Macro papan "71°C" -> Raka menunjuk papan
const S7a = (f: number) => dolly([-0.4, 1.8, 5.6], [-0.3, 1.4, -2.0], pushK(f, 1105, 0.0024), { fov: 39, roll: -0.02 });
// S7b macro papan: kamera MUNDUR (z 3.0) — frame vertikal 9:16 sempit horizontal,
// papan 1,3 m harus muat penuh; push-in diperlambat.
const S7b = (f: number) => dolly([-0.85, 1.55, 3.0], [-0.85, 1.5, -2.0], pushK(f, 1300, 0.002, 0.005, 22), { fov: 33, roll: 0.03 });
const S7c = (f: number) => dolly([0.45, 1.5, 3.2], [-0.2, 1.35, -0.9], pushK(f, 1440, 0.0028), { fov: 36, roll: -0.03 });

// Shot 8 (1542..1761): Insert bak mandi + bebek karet -> Raka tertawa dengan mangkuk ("air mandi hangat")
// S8a insert bak: kamera TINGGI (y 1.8) melihat ke BAWAH ke permukaan air + bebek;
// sebelumnya kamera rendah sehingga dinding depan bak (panel putih kosong) mendominasi frame.
const S8a = (f: number) => dolly([1.15, 1.8, 1.6], [1.15, 0.45, -1.6], pushK(f, 1542, 0.0028, 0.006, 20), { fov: 33, roll: 0.04 });
const S8b = (f: number) => dolly([-0.4, 1.5, 3.0], [0.1, 1.35, -0.6], pushK(f, 1660, 0.003, 0.006, 22), { fov: 35, roll: -0.04 });

// Shot 9 (1761..2077): Macro panci presto + katup uap -> Raka tersenyum memegang presto
const S9a = (f: number) => dolly([0.7, 1.05, 1.7], [0.55, 0.7, -1.05], pushK(f, 1761, 0.0032, 0.007, 20), { fov: 33, roll: -0.04 });
// S9b medium: kamera geser kanan (look x 0.4) supaya panci presto (x 0.98) masuk frame.
const S9b = (f: number) => dolly([0.0, 1.5, 3.2], [0.4, 1.3, -0.85], pushK(f, 1930, 0.003, 0.006, 22), { fov: 35, roll: 0.04 });

// Shot 10 (2077..2370): Golden wide basecamp senja -> Slow push-in Raka makan ("kesabaran")
const S10a = (f: number) => dolly([0.2, 1.9, 6.0], [0, 1.2, -1.6], pushK(f, 2077, 0.0022), { fov: 39, roll: 0.015 });
const S10b = (f: number) => dolly([-0.3, 1.55, 3.4], [0.05, 1.3, -0.7], pushK(f, 2220, 0.0028, 0.005, 26), { fov: 35, roll: -0.02 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 90, dur: 18, s: S1b },
  ],
  2: [
    { f: 170, cut: true, s: S2a },
    { f: 300, dur: 20, s: S2b },
  ],
  3: [
    { f: 413, cut: true, s: S3a }, // Hard cut Macro kompor
    { f: 500, dur: 20, s: S3b },
  ],
  4: [
    { f: 595, cut: true, s: S4a }, // Hard cut Macro mangkuk
    { f: 710, dur: 20, s: S4b },
  ],
  5: [
    { f: 826, cut: true, s: S5a }, // Hard cut close-up api
    { f: 910, dur: 20, s: S5b },
  ],
  6: [
    { f: 996, cut: true, s: S6a },
  ],
  7: [
    { f: 1105, cut: true, s: S7a }, // Kembali ke lereng
    { f: 1300, cut: true, s: S7b }, // Hard cut Macro papan 71°C
    { f: 1440, dur: 20, s: S7c },
  ],
  8: [
    { f: 1542, cut: true, s: S8a }, // Hard cut insert bak mandi
    { f: 1660, dur: 20, s: S8b },
  ],
  9: [
    { f: 1761, cut: true, s: S9a }, // Hard cut Macro presto
    { f: 1930, dur: 20, s: S9b },
  ],
  10: [
    { f: 2077, cut: true, s: S10a }, // Golden wide senja
    { f: 2220, dur: 26, s: S10b },   // Slow push-in penutup
  ],
};

// Impact kicks pada kata penekanan & potongan sudut keras (detik, dari batas provisional)
const KICKS: [number, number][] = [
  [5.67, 1.1],   // "batu." (f=170)
  [13.77, 1.0],  // "lapar." (f=413)
  [19.83, 1.1],  // "makan." tersenyum (f=595)
  [27.53, 1.25], // "karet gelang." (f=826)
  [33.2, 1.0],   // "sama saja." (f=996)
  [36.83, 1.15], // "palsu." (f=1105)
  [44.5, 1.3],   // "tujuh puluh satu derajat" (f~1336)
  [54.6, 1.0],   // "air mandi hangat" (f~1639)
  [61.1, 1.2],   // "panci presto" (f~1834)
  [78.7, 1.25],  // "kesabaran." (f~2360)
];

export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};

export const camAt = (id: number, f: number): CamPose => {
  const c = run(CAMS[id] ?? CAMS[1], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return {
    ...c,
    look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m],
    roll: c.roll + a * 0.004,
  };
};

export const dofAt = (f: number): { cInf: number; focus?: (frame: number) => V3 } => {
  const s = shotAt(f);
  // Shallow DOF (cInf 10.8) pada macro insert & close-up; crisp (cInf 4.5) pada wide/hero
  if (
    (s.id === 3 && f < 500) ||
    (s.id === 4 && f < 710) ||
    (s.id === 5 && f < 910) ||
    s.id === 6 ||
    (s.id === 7 && f >= 1300 && f < 1440) ||
    (s.id === 8 && f < 1660) ||
    (s.id === 9 && f < 1930) ||
    (s.id === 10 && f >= 2220)
  ) {
    return { cInf: 10.8 };
  }
  return { cInf: 4.5, focus: () => [0.0, 1.35, -0.85] };
};
