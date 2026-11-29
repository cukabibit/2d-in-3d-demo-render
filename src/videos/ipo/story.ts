// Timeline of "IPO NASDAQ" (Anthropic, 19 Nov 2026): 10 shots locked to
// ipo_sentence_timings.json (26 kalimat, 178 kata; TOTAL 1870 frame @ 30 fps = 62.33 dtk).
// Fact-check: Anthropic IPO Kamis 19 Nov 2026, NASDAQ ticker ANT; $81,31 miliar =
// IPO terbesar dalam sejarah (kalahkan SpaceX $75 miliar, Juni 2026); harga $83,
// buka $111,50, tutup $97,17; valuasi $2 triliun hanya benar sesaat di harga buka
// (fully diluted) — visual skala valuasi menunjukkan $2T di pembukaan, bukan valuasi IPO.
// Camera grammar dari gunung/demo: slow push-in, smootherstep glide, hard cut pada
// macro insert & reframe dramatis, impact kick 7 frame, white flash setelah hook.
import { LightName } from "./lights";

export const FPS = 30;
export const TOTAL = 1870;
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

// 10 Shots — satu shot per kelompok kalimat (batas dari ipo_sentence_timings.json, alignment Parakeet nyata)
export const SHOTS: ShotDef[] = [
  { id: 1,  a: 0,    b: 298,  light: "day",    sunAz: 55, sunEl: 44 }, // 0.0-9.9s: hook — Kamis pagi NASDAQ, bel berbunyi, perusahaan 6 tahun senilai $2T; masih rugi (kal 1-3)
  { id: 2,  a: 298,  b: 495,  light: "day",    sunAz: 56, sunEl: 44 }, // 9.9-16.5s: $33 miliar/9 bulan, ~$5 juta/jam (kal 4-5)
  { id: 3,  a: 495,  b: 656,  light: "day",    sunAz: 54, sunEl: 43 }, // 16.5-21.8s: berapa yang terkumpul? $81 miliar. Rekor. (kal 6-9)
  { id: 4,  a: 656,  b: 752,  light: "day",    sunAz: 55, sunEl: 44 }, // 21.8-25.0s: rekor lama SpaceX, Juni (kal 10-11)
  { id: 5,  a: 752,  b: 1097, light: "day",    sunAz: 56, sunEl: 44 }, // 25.0-36.6s: pesta perusahaan; masalah pembeli; kenapa bayar $2T; IPO terbesar dibuka di $2T (kal 12-15)
  { id: 6,  a: 1097, b: 1407, light: "day",    sunAz: 55, sunEl: 43 }, // 36.6-46.9s: metafora stan limun — CITRA SENTRAL (kal 16-20)
  { id: 7,  a: 1407, b: 1534, light: "day",    sunAz: 57, sunEl: 45 }, // 46.9-51.1s: insider 315 juta saham (kal 21)
  { id: 8,  a: 1534, b: 1736, light: "day",    sunAz: 55, sunEl: 44 }, // 51.1-57.8s: $83 / $111,50 / $97 (kal 22-24)
  { id: 9,  a: 1736, b: 1817, light: "day",    sunAz: 56, sunEl: 44 }, // 57.8-60.6s: price or prayer? (kal 25)
  { id: 10, a: 1817, b: TOTAL, light: "golden", sunAz: 52, sunEl: 30 }, // 60.6-62.3s: bel berbunyi lagi besok — penutup golden (kal 26)
];

export const XFADE: Record<number, number> = { 3: 6, 6: 6, 10: 8 };
export const FLASH_AT = 257; // akhir kalimat 2 ("strange part.", 8.56 dtk)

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
  setKind: "exchange" | "lemonade";
  showStars: boolean;
  showMoon: boolean;
};

export const worldState = (id: number, f: number): WorldState => {
  const s = SHOTS[id - 1];
  const u = clamp01((f - s.a) / Math.max(1, s.b - s.a));
  const t = f / FPS;

  let setKind: WorldState["setKind"] = "exchange";
  let showStars = false;
  let showMoon = false;

  if (id === 6) {
    setKind = "lemonade";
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

// ---- Camera Beats (aula bursa <-> papan rekor/harga <-> stan limun <-> CU trader) ----
// Shot 1 (0..298): Wide aula bursa + bel -> MCU trader ("two trillion dollars", "still loses money")
const S1a = (f: number) => dolly([0.3, 1.7, 8.5], [-0.3, 1.8, -4], pushK(f, 0, 0.0012), { fov: 40, roll: -0.02 });
const S1b = (f: number) => dolly([-0.5, 1.5, 3.2], [0.1, 1.3, -0.8], pushK(f, 150, 0.003, 0.006, 20), { fov: 36, roll: 0.03 });

// Shot 2 (298..495): Macro monitor chart naik -> Medium trader ("thirty-three billion", "five million an hour")
const S2a = (f: number) => dolly([0.9, 1.6, 2.6], [0.85, 1.5, -2.6], pushK(f, 298, 0.0018, 0.004, 20), { fov: 36, roll: -0.04 });
const S2b = (f: number) => dolly([-0.45, 1.5, 3.3], [0.15, 1.35, -0.7], pushK(f, 400, 0.0028), { fov: 36, roll: 0.03 });

// Shot 3 (495..656): Macro papan rekor "$81 BILLION" -> Medium trader ("It's a record.")
const S3a = (f: number) => dolly([1.5, 1.55, 2.2], [1.5, 1.4, -2.0], pushK(f, 495, 0.0018, 0.004, 20), { fov: 36, roll: 0.04 });
const S3b = (f: number) => dolly([-0.3, 1.5, 2.9], [0, 1.4, -0.55], pushK(f, 580, 0.003, 0.006, 22), { fov: 34, roll: -0.04 });

// Shot 4 (656..752): Papan rekor (baris SpaceX) -> Trader mengangguk ("That was June.")
const S4a = (f: number) => dolly([1.5, 1.6, 2.6], [1.5, 1.35, -2.0], pushK(f, 656, 0.0018, 0.004, 20), { fov: 36, roll: -0.03 });
const S4b = (f: number) => dolly([0.1, 1.55, 3.1], [0, 1.4, -0.6], pushK(f, 710, 0.003, 0.006, 20), { fov: 35, roll: 0.04 });

// Shot 5 (752..1097): Wide skala valuasi -> CU trader tegas ("Why would anyone pay two trillion dollars...")
const S5a = (f: number) => dolly([-0.4, 1.8, 7.0], [-0.5, 1.4, -2.0], pushK(f, 752, 0.002), { fov: 42, roll: -0.02 });
const S5b = (f: number) => dolly([-0.35, 1.5, 2.6], [0, 1.45, -0.55], pushK(f, 950, 0.0035, 0.008, 24), { fov: 33, roll: -0.05 });

// Shot 6 (1097..1407): Wide stan limun + antrean -> CU anak penjual limun (citra sentral)
const S6a = (f: number) => dolly([0.2, 1.7, 6.5], [-0.1, 1.2, -1.6], pushK(f, 1097, 0.0018), { fov: 42, roll: 0.015 });
const S6b = (f: number) => dolly([1.15, 1.35, 1.6], [1.15, 1.1, -1.2], pushK(f, 1250, 0.003, 0.006, 22), { fov: 34, roll: -0.03 });

// Shot 7 (1407..1534): Wide kerumunan bursa + saham beterbangan -> Medium trader ("three hundred fifteen million shares")
const S7a = (f: number) => dolly([-0.5, 1.9, 6.0], [0, 1.3, -2.0], pushK(f, 1407, 0.0024), { fov: 39, roll: -0.02 });
const S7b = (f: number) => dolly([0.2, 1.5, 3.2], [0, 1.35, -0.6], pushK(f, 1470, 0.0028), { fov: 36, roll: 0.03 });

// Shot 8 (1534..1736): Macro papan harga "$83 / $111.50 / $97" -> Medium trader
const S8a = (f: number) => dolly([-1.5, 1.55, 2.2], [-1.5, 1.4, -2.0], pushK(f, 1534, 0.0018, 0.004, 20), { fov: 36, roll: -0.04 });
const S8b = (f: number) => dolly([-0.4, 1.5, 3.0], [0.1, 1.35, -0.6], pushK(f, 1650, 0.003, 0.006, 22), { fov: 35, roll: 0.04 });

// Shot 9 (1736..1817): CU trader, pertanyaan ("Is two trillion dollars a price or a prayer?")
const S9a = (f: number) => dolly([-0.3, 1.5, 2.4], [0, 1.45, -0.55], pushK(f, 1736, 0.0035, 0.008, 24), { fov: 33, roll: -0.04 });

// Shot 10 (1817..1870): Golden wide aula bursa senja -> Slow push-in trader + bel ("The bell rings again tomorrow.")
const S10a = (f: number) => dolly([0.2, 1.9, 6.0], [0, 1.2, -2.0], pushK(f, 1817, 0.0022), { fov: 39, roll: 0.015 });
const S10b = (f: number) => dolly([-0.3, 1.55, 3.2], [0.05, 1.3, -0.7], pushK(f, 1840, 0.0028, 0.005, 26), { fov: 35, roll: -0.02 });

const CAMS: Record<number, Key[]> = {
  1: [
    { f: 0, s: S1a },
    { f: 150, dur: 18, s: S1b },
  ],
  2: [
    { f: 298, cut: true, s: S2a }, // Hard cut Macro chart
    { f: 400, dur: 20, s: S2b },
  ],
  3: [
    { f: 495, cut: true, s: S3a }, // Hard cut Macro papan rekor
    { f: 580, dur: 20, s: S3b },
  ],
  4: [
    { f: 656, cut: true, s: S4a },
    { f: 710, dur: 20, s: S4b },
  ],
  5: [
    { f: 752, cut: true, s: S5a }, // Kembali wide skala valuasi
    { f: 950, dur: 20, s: S5b },
  ],
  6: [
    { f: 1097, cut: true, s: S6a }, // Hard cut stan limun
    { f: 1250, dur: 22, s: S6b },
  ],
  7: [
    { f: 1407, cut: true, s: S7a }, // Kembali ke bursa
    { f: 1470, dur: 20, s: S7b },
  ],
  8: [
    { f: 1534, cut: true, s: S8a }, // Hard cut Macro papan harga
    { f: 1650, dur: 20, s: S8b },
  ],
  9: [
    { f: 1736, cut: true, s: S9a },
  ],
  10: [
    { f: 1817, cut: true, s: S10a }, // Golden wide penutup
    { f: 1840, dur: 26, s: S10b },
  ],
};

// Impact kicks pada kata penekanan (detik, dari alignment Parakeet nyata ipo_words.json)
const KICKS: [number, number][] = [
  [5.84, 1.2],   // kal1 'trillion'
  [9.36, 1.1],   // kal3 'money.'
  [11.84, 1.1],  // kal4 'billion'
  [17.2, 1.15],  // kal6 'raise?'
  [21.2, 1.2],   // kal9 'record.'
  [23.12, 1.0],  // kal10 'SpaceX.'
  [29.6, 1.2],   // kal14 'trillion'
  [35.36, 1.3],  // kal15 'trillion'
  [44.64, 1.1],  // kal19 'lemonade.'
  [49.76, 1.15], // kal21 'shares'
  [52.0, 1.1],   // kal22 'eighty-three'
  [54.3, 1.15],  // kal23 'eleven'
  [56.83, 1.1],  // kal24 'ninety-seven'
  [59.92, 1.25], // kal25 'prayer?'
  [61.68, 1.0],  // kal26 'tomorrow.'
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
    (s.id === 2 && f < 400) ||
    (s.id === 3 && f < 580) ||
    (s.id === 4 && f < 710) ||
    (s.id === 5 && f >= 950) ||
    (s.id === 6 && f >= 1250) ||
    (s.id === 8 && f < 1650) ||
    s.id === 9 ||
    (s.id === 10 && f >= 1840)
  ) {
    return { cInf: 10.8 };
  }
  return { cInf: 4.5, focus: () => [0.0, 1.35, -0.85] };
};
