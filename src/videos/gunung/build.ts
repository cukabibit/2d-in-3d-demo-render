// Procedural 3D sets & props for "Mendaki Gunung" (Everest)
// Built on the proven two-tone Lambert + InkPass + hand-painted Canvas2D texture pipeline.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, ctex, rep, grassHD, stoneHD, planksHD, beamHD } from "./paint";
import { twoTone } from "./shade";
import { NOINK } from "./ink";

export type Kit = Record<string, THREE.Object3D>;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------- materials (shared, cached, all two-tone shaded) ----------------
const mats = new Map<string, THREE.Material>();
export const lam = (key: string, make: () => THREE.MeshLambertMaterialParameters) => {
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = twoTone(new THREE.MeshLambertMaterial(make()));
    mats.set(key, m);
  }
  return m;
};

const f32 = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return new THREE.Float32BufferAttribute(out, a.itemSize);
};

export class Batch {
  private g = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    const x = new THREE.BufferGeometry();
    x.setAttribute("position", f32(src.attributes.position));
    if (src.attributes.normal) x.setAttribute("normal", f32(src.attributes.normal)); else x.computeVertexNormals();
    x.setAttribute("uv", src.attributes.uv ? f32(src.attributes.uv) : new THREE.Float32BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    if (m) x.applyMatrix4(m);
    const l = this.g.get(mat);
    if (l) l.push(x); else this.g.set(mat, [x]);
  }
  build(parent: THREE.Object3D, cast = true) {
    for (const [mat, list] of this.g) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
      mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.g.clear();
  }
}

// ---------------- cartoon trees ----------------
const LEAF = ["#5aa83c", "#4c9a37", "#69b545", "#55a243", "#3f8f3c"];
const leafTex = (i: number) => ctex("leafS" + i, 256, 128, (g) => {
  const base = new THREE.Color(LEAF[i % LEAF.length]), top = base.clone().offsetHSL(0.01, 0.03, 0.08), bot = base.clone().offsetHSL(-0.01, 0, -0.08);
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, "#" + top.getHexString()); gr.addColorStop(0.5, "#" + base.getHexString()); gr.addColorStop(1, "#" + bot.getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
});
const leafMat = (i: number) => lam("leafS" + i, () => ({ map: leafTex(i) }));
const barkMat = () => lam("barkS", () => ({ color: "#8f5d3b" }));
const SPH = new THREE.SphereGeometry(1, 14, 10);
const TRUNK = new THREE.CylinderGeometry(0.55, 1, 1, 8, 1).translate(0, 0.5, 0);

export const addTree = (b: Batch, x: number, y: number, z: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed * 97 + 13)));
  const leaf = leafMat(Math.floor(r() * 4));
  const tr = 0.07 * h, th = 0.42 * h;
  b.add(TRUNK, barkMat(), new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(tr, th, tr)));
  const cy = y + 0.62 * h;
  const put = (dx: number, dy: number, dz: number, rad: number) =>
    b.add(SPH, leaf, new THREE.Matrix4().compose(V(x + dx, cy + dy, z + dz), new THREE.Quaternion(), V(rad, rad * 0.88, rad)));
  put(0, 0, 0, 0.28 * h);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + r() * 0.5, d = 0.18 * h;
    put(Math.cos(a) * d, -0.05 * h, Math.sin(a) * d, 0.21 * h);
  }
  put(0, 0.16 * h, 0, 0.19 * h);
};

/** Helper to draw auto-fitted text inside Canvas2D textures so it never clips */
const fitText = (
  g: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  startPx: number,
  weight = "900",
  family = "sans-serif"
) => {
  let sz = startPx;
  g.font = `${weight} ${sz}px ${family}`;
  while (g.measureText(text).width > maxW && sz > 16) {
    sz -= 2;
    g.font = `${weight} ${sz}px ${family}`;
  }
  g.fillText(text, cx, cy);
};

// ---------------- Hand-Painted Custom Canvas2D Textures ----------------

/** Polished cream & emerald marble floor tiles for Bursa Efek Hall */
export const marbleTileTex = () => ctex("sahamMarbleTileHD", 1024, 1024, (g, r) => {
  const S = 1024, N = 4, T = S / N;
  g.fillStyle = "#b5aa99"; g.fillRect(0, 0, S, S);
  const cols = ["#f5efe6", "#eee7dc", "#f8f3eb", "#e9e0d2"];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x * T, py = y * T;
    g.fillStyle = cols[(x + y * 3) % cols.length];
    g.fillRect(px + 5, py + 5, T - 10, T - 10);
    g.strokeStyle = "rgba(180, 160, 130, 0.35)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(px + 20, py + 40 + r() * 80);
    g.quadraticCurveTo(px + 128, py + 120, px + 230, py + 60 + r() * 120);
    g.stroke();
    if ((x + y) % 2 === 0) {
      g.fillStyle = "#1f5a4c";
      g.beginPath();
      g.moveTo(px + T / 2, py + T / 2 - 18);
      g.lineTo(px + T / 2 + 18, py + T / 2);
      g.lineTo(px + T / 2, py + T / 2 + 18);
      g.lineTo(px + T / 2 - 18, py + T / 2);
      g.closePath();
      g.fill();
    }
  }
});

/** Dark Cyberpunk Neon Grid Floor for Blockchain Lab & Volatile Room */
export const cyberGridTex = (lineCol = "#00e5ff", bgCol = "#16192b") => ctex("cyberGrid_" + lineCol, 1024, 1024, (g) => {
  g.fillStyle = bgCol; g.fillRect(0, 0, 1024, 1024);
  const N = 4, T = 1024 / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x * T, py = y * T;
    g.fillStyle = (x + y) % 2 === 0 ? "#1d2238" : "#181c30";
    g.fillRect(px + 6, py + 6, T - 12, T - 12);
    g.strokeStyle = lineCol;
    g.lineWidth = 4;
    g.strokeRect(px + 4, py + 4, T - 8, T - 8);
  }
});

/** Warm patterned rug for Auto Rejection & Fundamental Studio */
export const rugTex = (baseCol = "#8f2d38", trimCol = "#e0a84c") => ctex("sahamRug_" + baseCol, 512, 512, (g) => {
  g.fillStyle = baseCol; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = trimCol; g.lineWidth = 18;
  g.strokeRect(28, 28, 456, 456);
  g.strokeStyle = "#fff5dc"; g.lineWidth = 6;
  g.strokeRect(54, 54, 404, 404);
  g.fillStyle = trimCol;
  g.beginPath(); g.ellipse(256, 256, 135, 90, 0, 0, Math.PI * 2); g.fill();
});

/** Plinth Signboard texture (auto-fitted) */
export const plinthSignTex = (title: string, sub: string, bg: string, badgeCol: string) =>
  ctex("sahamSign_" + title + sub, 512, 256, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = "#241726"; g.lineWidth = 14;
    g.strokeRect(8, 8, 496, 240);
    g.fillStyle = "#ffffff"; g.textAlign = "center";
    fitText(g, title, 256, 82, 456, 46);
    g.fillStyle = badgeCol;
    g.fillRect(28, 118, 456, 102);
    g.strokeRect(28, 118, 456, 102);
    g.fillStyle = "#241726";
    fitText(g, sub, 256, 184, 430, 40);
  });

/** Overhead Banner Texture (compact width so it NEVER clips 9:16 edges) */
export const headerBannerTex = (line1: string, line2: string, bg: string, topCol: string) =>
  ctex("sahamHdr_" + line1, 1024, 256, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = "#241726"; g.lineWidth = 16;
    g.strokeRect(12, 12, 1000, 232);
    g.fillStyle = topCol; g.textAlign = "center";
    fitText(g, line1, 512, 110, 940, 68);
    g.fillStyle = "#ffffff";
    fitText(g, line2, 512, 196, 940, 48);
  });

/** Golden Bitcoin 3D Coin Face Texture ("₿") */
export const btcCoinTex = () => ctex("btcCoinTexHD", 512, 512, (g) => {
  g.fillStyle = "#f39c12"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#ffd43b";
  g.strokeStyle = "#241726"; g.lineWidth = 18;
  g.beginPath(); g.arc(256, 256, 220, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = "#f39c12";
  g.beginPath(); g.arc(256, 256, 175, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = "#241726"; g.textAlign = "center";
  g.font = "900 220px 'Segoe UI', Arial, sans-serif";
  g.fillText("₿", 256, 332);
});

/** Bursa Efek Wall Clock & Schedule Board ("09:00 - 16:00 HARI KERJA") */
export const bursaClockTex = () => ctex("bursaClockTexHD", 512, 640, (g) => {
  g.fillStyle = "#1b4d3e"; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = "#e0a84c"; g.lineWidth = 16;
  g.strokeRect(12, 12, 488, 616);
  // Clock face at top
  g.fillStyle = "#fff9eb";
  g.strokeStyle = "#241726"; g.lineWidth = 12;
  g.beginPath(); g.arc(256, 200, 135, 0, Math.PI * 2); g.fill(); g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.beginPath();
    g.moveTo(256 + Math.cos(a) * 105, 200 + Math.sin(a) * 105);
    g.lineTo(256 + Math.cos(a) * 122, 200 + Math.sin(a) * 122);
    g.stroke();
  }
  g.fillStyle = "rgba(46, 204, 113, 0.35)";
  g.beginPath(); g.moveTo(256, 200); g.arc(256, 200, 95, Math.PI, Math.PI * 2.15); g.closePath(); g.fill();
  g.strokeStyle = "#241726"; g.lineWidth = 10;
  g.beginPath(); g.moveTo(256, 200); g.lineTo(175, 200); g.stroke();
  g.beginPath(); g.moveTo(256, 200); g.lineTo(256, 95); g.stroke();
  g.fillStyle = "#d9382e"; g.beginPath(); g.arc(256, 200, 12, 0, Math.PI * 2); g.fill();

  g.fillStyle = "#ffe66d";
  g.fillRect(36, 370, 440, 110);
  g.strokeRect(36, 370, 440, 110);
  g.fillStyle = "#241726"; g.textAlign = "center";
  fitText(g, "09:00 - 16:00 WIB", 256, 442, 410, 48);
  g.fillStyle = "#ffffff";
  fitText(g, "SENIN - JUMAT (HARI KERJA)", 256, 555, 450, 36);
});

/** Crypto 24/7 Widescreen Monitor Candlestick Texture */
export const cryptoMonitorTex = () => ctex("cryptoMonitorTexHD", 512, 320, (g) => {
  g.fillStyle = "#0d1326"; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = "#00e5ff"; g.lineWidth = 10;
  g.strokeRect(6, 6, 500, 308);
  g.strokeStyle = "rgba(0, 229, 255, 0.18)"; g.lineWidth = 2;
  for (let x = 40; x < 500; x += 48) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, 300); g.stroke(); }
  for (let y = 40; y < 300; y += 48) { g.beginPath(); g.moveTo(12, y); g.lineTo(500, y); g.stroke(); }
  const candles = [
    [60, 190, 70, "#2ecc71"],
    [115, 150, 85, "#2ecc71"],
    [170, 175, 65, "#ff4757"],
    [225, 110, 95, "#2ecc71"],
    [280, 130, 80, "#ff4757"],
    [335, 75, 105, "#2ecc71"],
    [390, 50, 90, "#2ecc71"],
    [445, 35, 85, "#00e5ff"],
  ] as const;
  for (const [cx, top, h, col] of candles) {
    g.strokeStyle = col; g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx + 14, top - 18); g.lineTo(cx + 14, top + h + 18); g.stroke();
    g.fillStyle = col;
    g.fillRect(cx, top, 28, h);
  }
  g.fillStyle = "#ffd43b"; g.textAlign = "left";
  fitText(g, "BTC/USD • 24/7 LIVE", 28, 52, 320, 32);
});

/** Auto Rejection (ARA / ARB) Chart Board Texture */
export const araBoardTex = () => ctex("araBoardTexHD", 768, 768, (g) => {
  g.fillStyle = "#142838"; g.fillRect(0, 0, 768, 768);
  g.strokeStyle = "#e0a84c"; g.lineWidth = 14;
  g.strokeRect(10, 10, 748, 748);
  // Top ARA Guardrail Zone
  g.fillStyle = "#1e824c";
  g.fillRect(28, 36, 712, 124);
  g.strokeStyle = "#241726"; g.lineWidth = 8;
  g.strokeRect(28, 36, 712, 124);
  g.fillStyle = "#ffe66d"; g.textAlign = "center";
  fitText(g, "BATAS ARA (+25%)", 384, 116, 650, 54);

  // Bottom ARB Guardrail Zone
  g.fillStyle = "#c0392b";
  g.fillRect(28, 608, 712, 124);
  g.strokeRect(28, 608, 712, 124);
  g.fillStyle = "#ffffff";
  fitText(g, "BATAS ARB (-15%)", 384, 688, 650, 54);

  // Safe controlled price wave in middle
  g.strokeStyle = "rgba(255,255,255,0.2)"; g.lineWidth = 3;
  for (let y = 210; y <= 550; y += 68) { g.beginPath(); g.moveTo(40, y); g.lineTo(728, y); g.stroke(); }

  g.strokeStyle = "#2ecc71"; g.lineWidth = 16;
  g.beginPath();
  g.moveTo(60, 480);
  g.lineTo(210, 390);
  g.lineTo(340, 420);
  g.lineTo(490, 240);
  g.lineTo(660, 175);
  g.stroke();

  g.fillStyle = "#ffffff";
  fitText(g, "TERKENDALI HARIAN", 384, 340, 620, 46);
});

/** Laporan Keuangan (Corporate Fundamental Sheet) on Table */
export const fundamentalTex = () => ctex("fundamentalTexHD", 1024, 768, (g) => {
  g.fillStyle = "#fff9eb"; g.fillRect(0, 0, 1024, 768);
  g.strokeStyle = "#1f5a4c"; g.lineWidth = 14;
  g.strokeRect(20, 20, 984, 728);
  g.fillStyle = "#1f5a4c";
  g.fillRect(44, 44, 936, 130);
  g.fillStyle = "#ffe66d"; g.textAlign = "center";
  fitText(g, "LAPORAN KEUANGAN PERUSAHAAN", 512, 128, 890, 52);

  const bars = [
    [110, 440, 150, "#2980b9", "Q1"],
    [250, 380, 210, "#2980b9", "Q2"],
    [390, 300, 290, "#27ae60", "Q3"],
    [530, 220, 370, "#2ecc71", "Q4"],
  ] as const;
  for (const [bx, top, h, col, lbl] of bars) {
    g.fillStyle = col;
    g.strokeStyle = "#241726"; g.lineWidth = 6;
    g.fillRect(bx, top, 95, h);
    g.strokeRect(bx, top, 95, h);
    g.fillStyle = "#241726";
    fitText(g, lbl, bx + 47, 645, 90, 36);
  }
  g.fillStyle = "#e8f8f5";
  g.fillRect(670, 220, 290, 370);
  g.strokeRect(670, 220, 290, 370);
  g.fillStyle = "#1f5a4c";
  fitText(g, "LABA BERSIH", 815, 310, 250, 38);
  g.fillStyle = "#27ae60";
  fitText(g, "+28.5%", 815, 410, 250, 64);
  g.fillStyle = "#241726";
  fitText(g, "FUNDAMENTAL KUAT", 815, 510, 250, 28);
});

/** Volatile Kripto Board Texture ("FLUKTUATIF TANPA BATAS") */
export const volatileBoardTex = () => ctex("volatileBoardTexHD", 768, 768, (g) => {
  g.fillStyle = "#1a0f2e"; g.fillRect(0, 0, 768, 768);
  g.strokeStyle = "#ff4757"; g.lineWidth = 14;
  g.strokeRect(10, 10, 748, 748);
  g.strokeStyle = "#ffd43b"; g.lineWidth = 8; g.setLineDash([24, 18]);
  g.beginPath(); g.moveTo(30, 110); g.lineTo(738, 110); g.stroke();
  g.beginPath(); g.moveTo(30, 650); g.lineTo(738, 650); g.stroke();
  g.setLineDash([]);

  g.strokeStyle = "#00e5ff"; g.lineWidth = 14;
  g.beginPath();
  g.moveTo(50, 520);
  g.lineTo(170, 160);
  g.lineTo(290, 610);
  g.lineTo(430, 65);
  g.lineTo(570, 680);
  g.lineTo(710, 90);
  g.stroke();

  g.fillStyle = "#ff4757";
  g.fillRect(54, 150, 660, 145);
  g.strokeStyle = "#241726"; g.lineWidth = 8;
  g.strokeRect(54, 150, 660, 145);
  g.fillStyle = "#ffe66d"; g.textAlign = "center";
  fitText(g, "TANPA AUTO REJECTION!", 384, 214, 620, 48);
  g.fillStyle = "#ffffff";
  fitText(g, "NAIK & TURUN DRASTIS", 384, 270, 620, 38);
});

// ===============================================================================================================
// ===============================================================================================================
// GUNUNG SETS — Everest: lereng salju + basecamp (cerita "Mendaki Gunung")
// Semua prosedural, tanpa model eksternal. Dua set: "slope" (lereng + puncak Everest di kejauhan +
// papan termometer) dan "camp" (basecamp: 2 tenda A-frame oranye, kompor + panci, panci presto, ransel,
// bak mandi, tiang bendera). Karakter berdiri di salju datar y=0, z ≈ -0.5; kamera melihat ke -z.
// ===============================================================================================================

/** Matriks transform helper lokal: posisi + rotasi Euler + skala */
const mx = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    V(sx, sy, sz),
  );

/** Tekstur salju: putih dingin dengan bintik biru pucat + bayangan lembut */
const snowTex = () =>
  ctex("gunungSnow", 1024, 1024, (g, r) => {
    g.fillStyle = "#f4f8ff";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 2600; i++) {
      const x = r() * 1024, y = r() * 1024, s = 1 + r() * 3;
      g.fillStyle = r() < 0.5 ? "rgba(190, 210, 235, 0.5)" : "rgba(255,255,255,0.9)";
      g.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 24; i++) {
      g.fillStyle = "rgba(170, 195, 225, 0.18)";
      g.beginPath();
      g.ellipse(r() * 1024, r() * 1024, 40 + r() * 90, 18 + r() * 40, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  });

/** Papan termometer penjelasan tekanan: "AIR MENDIDIH 71°C — BUKAN 100°C" */
const thermoBoardTex = () =>
  ctex("gunungThermo", 768, 512, (g) => {
    g.fillStyle = "#5d4037";
    g.fillRect(0, 0, 768, 512); // bingkai kayu gelap
    g.fillStyle = "#fff8e7";
    g.fillRect(14, 14, 740, 484); // papan krem
    g.strokeStyle = "#241726";
    g.lineWidth = 6;
    g.strokeRect(14, 14, 740, 484);
    g.fillStyle = "#241726";
    g.textAlign = "center";
    fitText(g, "AIR MENDIDIH", 384, 92, 680, 64);
    g.fillStyle = "#d32f2f";
    fitText(g, "71°C", 300, 250, 420, 150);
    // termometer: tabung + kolom merah + bola
    g.fillStyle = "#e8e0d0";
    g.fillRect(560, 130, 60, 220);
    g.strokeStyle = "#241726";
    g.lineWidth = 5;
    g.strokeRect(560, 130, 60, 220);
    g.fillStyle = "#d32f2f";
    g.fillRect(572, 210, 36, 140);
    g.beginPath();
    g.arc(590, 368, 34, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#241726";
    fitText(g, "BUKAN 100°C!", 384, 420, 680, 52);
    g.fillStyle = "#5d4037";
    fitText(g, "TEKANAN 1/3 • 8.848 m", 384, 472, 680, 34);
  });

/** Pinus bersalju: batang + 3 kerucut hijau gelap + ujung putih (salju) */
const addSnowPine = (b: Batch, x: number, z: number, h: number) => {
  const trunk = lam("pineTrunk", () => ({ color: "#4a3421" }));
  const pine = lam("pineGreen", () => ({ color: "#1f4a2e" }));
  const snow = lam("pineSnow", () => ({ color: "#f4f8ff" }));
  const cone = new THREE.ConeGeometry(1, 1, 8);
  b.add(new THREE.CylinderGeometry(0.06 * h, 0.09 * h, 0.3 * h, 8), trunk, mx(x, 0.15 * h, z));
  b.add(cone, pine, mx(x, 0.55 * h, z, 0, 0, 0, 0.34 * h, 0.5 * h, 0.34 * h));
  b.add(cone, pine, mx(x, 0.85 * h, z, 0, 0, 0, 0.26 * h, 0.42 * h, 0.26 * h));
  b.add(cone, snow, mx(x, 1.08 * h, z, 0, 0, 0, 0.16 * h, 0.3 * h, 0.16 * h));
};

/** Tenda A-frame, punggungan sepanjang sumbu Z, pintu segitiga menghadap kamera (+z).
 *  Panel 60°: tinggi punggung H = 0.866 * W, alas = 0.5 * W. */
const aFrameTent = (b: Batch, cx: number, cz: number, color: string, s = 1) => {
  const mat = lam("tent_" + color, () => ({ color }));
  const endMat = lam("tentEnd_" + color, () => ({ color, side: THREE.DoubleSide }));
  const doorMat = lam("tentDoor", () => ({ color: "#3b2f2f", side: THREE.DoubleSide }));
  const poleMat = lam("tentPole", () => ({ color: "#4a3421" }));
  const W = 1.5 * s, L = 1.9 * s, ang = 1.05; // ~60°
  const H = W * Math.sin(ang), base = W * Math.cos(ang);
  const panel = new THREE.BoxGeometry(W, 0.06, L);
  b.add(panel, mat, mx(cx - base / 2, H / 2, cz, 0, 0, ang));
  b.add(panel, mat, mx(cx + base / 2, H / 2, cz, 0, 0, -ang));
  // dinding ujung segitiga (depan + belakang)
  const tri = new THREE.Shape();
  tri.moveTo(-base, 0);
  tri.lineTo(base, 0);
  tri.lineTo(0, H);
  tri.closePath();
  const triGeo = new THREE.ShapeGeometry(tri);
  b.add(triGeo, endMat, mx(cx, 0, cz + L / 2));
  b.add(triGeo, endMat, mx(cx, 0, cz - L / 2));
  // pintu segitiga gelap di ujung depan
  const door = new THREE.Shape();
  door.moveTo(-0.26 * s, 0);
  door.lineTo(0.26 * s, 0);
  door.lineTo(0, 0.85 * s);
  door.closePath();
  b.add(new THREE.ShapeGeometry(door), doorMat, mx(cx, 0, cz + L / 2 + 0.012));
  // tiang punggung
  b.add(new THREE.CylinderGeometry(0.03, 0.03, L + 0.2, 8), poleMat, mx(cx, H, cz, Math.PI / 2, 0, 0));
};

/** Kompor gas kecil + panci + api (api dibuat terpisah sebagai mesh NOINK di builder set) */
const stovePot = (b: Batch, x: number, z: number) => {
  const dark = lam("stoveDark", () => ({ color: "#2b2f38" }));
  const steel = lam("stoveSteel", () => ({ color: "#8a94a6" }));
  const potCol = lam("potCol", () => ({ color: "#3b3f52" }));
  const steam = lam("steamWhite", () => ({ color: "#ffffff" }));
  b.add(new THREE.BoxGeometry(0.38, 0.16, 0.38), dark, mx(x, 0.08, z)); // badan kompor
  b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12), steel, mx(x, 0.18, z)); // ring burner
  b.add(new THREE.CylinderGeometry(0.17, 0.15, 0.24, 14), potCol, mx(x, 0.36, z)); // panci
  b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 14), steel, mx(x + 0.06, 0.5, z, 0, 0, 0.25)); // tutup miring
  b.add(SPH, steam, mx(x - 0.02, 0.62, z, 0, 0, 0, 0.05, 0.05, 0.05)); // uap
  b.add(SPH, steam, mx(x + 0.04, 0.72, z, 0, 0, 0, 0.04, 0.04, 0.04));
};

/** Panci presto di atas batu datar (naik 0,12 m supaya terbaca di shot medium,
 *  bukan cuma tutupnya di pojok bawah frame) */
const pressureCooker = (b: Batch, x: number, z: number) => {
  const steel = lam("cookerSteel", () => ({ color: "#c0c8d0" }));
  const dark = lam("cookerDark", () => ({ color: "#22252c" }));
  const rock = lam("gunungRock", () => ({ color: "#9aa5b1" }));
  b.add(new THREE.BoxGeometry(0.5, 0.12, 0.5), rock, mx(x, 0.06, z)); // batu datar
  b.add(new THREE.CylinderGeometry(0.16, 0.15, 0.26, 14), steel, mx(x, 0.25, z));
  b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 14), steel, mx(x, 0.4, z));
  b.add(SPH, dark, mx(x, 0.45, z, 0, 0, 0, 0.045, 0.045, 0.045)); // kenop
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 8), dark, mx(x + 0.1, 0.42, z)); // katup
  b.add(new THREE.BoxGeometry(0.16, 0.03, 0.05), dark, mx(x + 0.2, 0.32, z)); // gagang
};

/** Ransel hijau tua + matras gulung abu-abu di atasnya */
const backpackProp = (b: Batch, x: number, z: number) => {
  const green = lam("packGreen", () => ({ color: "#2e5a3c" }));
  const grey = lam("packGrey", () => ({ color: "#8a94a6" }));
  const dark = lam("packDark", () => ({ color: "#22252c" }));
  b.add(new THREE.BoxGeometry(0.36, 0.5, 0.22), green, mx(x, 0.25, z));
  b.add(new THREE.BoxGeometry(0.38, 0.12, 0.24), dark, mx(x, 0.54, z)); // tutup atas
  b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10), grey, mx(x, 0.66, z, 0, 0, Math.PI / 2)); // matras gulung
  b.add(new THREE.BoxGeometry(0.05, 0.34, 0.02), dark, mx(x - 0.1, 0.28, z + 0.12)); // tali
  b.add(new THREE.BoxGeometry(0.05, 0.34, 0.02), dark, mx(x + 0.1, 0.28, z + 0.12));
};

/** Bak mandi putih + air biru + bebek karet kuning + uap (prop analogi shot 8) */
const bathtubProp = (b: Batch, x: number, z: number) => {
  const white = lam("tubWhite", () => ({ color: "#f8fafc" }));
  const water = lam("tubWater", () => ({ color: "#7fc4e8" }));
  const yellow = lam("tubDuck", () => ({ color: "#ffd23e" }));
  const steam = lam("steamWhite", () => ({ color: "#ffffff" }));
  b.add(new THREE.BoxGeometry(0.95, 0.5, 0.5), white, mx(x, 0.25, z));
  b.add(new THREE.BoxGeometry(0.85, 0.06, 0.4), water, mx(x, 0.47, z));
  b.add(new THREE.BoxGeometry(0.12, 0.08, 0.08), yellow, mx(x - 0.2, 0.53, z)); // badan bebek
  b.add(SPH, yellow, mx(x - 0.14, 0.58, z, 0, 0, 0, 0.05, 0.05, 0.05)); // kepala bebek
  b.add(SPH, steam, mx(x + 0.2, 0.62, z, 0, 0, 0, 0.05, 0.05, 0.05)); // uap
  b.add(SPH, steam, mx(x + 0.28, 0.74, z, 0, 0, 0, 0.04, 0.04, 0.04));
};

/** Tiang bendera merah */
const flagPole = (b: Batch, x: number, z: number) => {
  const pole = lam("flagPole", () => ({ color: "#8a94a6" }));
  const red = lam("flagRed", () => ({ color: "#d32f2f", side: THREE.DoubleSide }));
  b.add(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 8), pole, mx(x, 1.1, z));
  b.add(new THREE.BoxGeometry(0.55, 0.32, 0.02), red, mx(x + 0.29, 2.0, z));
};

// ===============================================================================================================
// SET 1: SLOPE — lereng salju, puncak Everest di kejauhan, jalur pendakian, papan termometer (shot 1, 2, 7)
// ===============================================================================================================
export const buildSlopeSet = () => {
  const g = new THREE.Group();
  const b = new Batch();
  const snowMat = lam("gunungSnow", () => ({ map: snowTex() }));
  const rockMat = lam("gunungRock", () => ({ color: "#9aa5b1" }));
  const trailMat = lam("gunungTrail", () => ({ color: "#dce6f2" }));
  const printMat = lam("gunungPrint", () => ({ color: "#aebfd6" }));
  const peakMat = lam("gunungPeak", () => ({ color: "#f8fbff" }));
  const woodMat = lam("gunungWood", () => ({ color: "#5d4037" }));

  // salju datar tempat Raka berdiri
  b.add(new THREE.BoxGeometry(20, 0.3, 26), snowMat, mx(0, -0.15, -4));
  // lereng menanjak di belakang (naik ke arah -z)
  b.add(new THREE.BoxGeometry(24, 0.4, 24), snowMat, mx(0, 1.0, -19, 0.22, 0, 0));
  // puncak Everest + dua puncak tetangga di kejauhan
  b.add(new THREE.ConeGeometry(9, 13, 8), peakMat, mx(0, 2.5, -48));
  b.add(new THREE.ConeGeometry(6, 9, 8), peakMat, mx(-17, 1.5, -40));
  b.add(new THREE.ConeGeometry(5, 7, 8), peakMat, mx(16, 1, -42));
  // jalur pendakian (salju padat, sedikit lebih gelap) + tapak kaki
  b.add(new THREE.BoxGeometry(0.9, 0.02, 9), trailMat, mx(0.2, 0.02, -2.5));
  for (let i = 0; i < 8; i++) {
    const z = 1.5 - i * 1.0;
    b.add(new THREE.BoxGeometry(0.09, 0.02, 0.14), printMat, mx(0.2 + (i % 2 === 0 ? -0.15 : 0.15), 0.035, z));
  }
  // pinus bersalju di tepi lereng
  addSnowPine(b, -3.6, -6, 2.2);
  addSnowPine(b, -4.2, -9, 1.8);
  addSnowPine(b, 3.8, -7, 2.4);
  addSnowPine(b, 4.4, -10, 1.9);
  addSnowPine(b, -3.2, -12, 2.0);
  addSnowPine(b, 3.4, -13, 2.2);
  // batu-batu tersebar
  b.add(new THREE.BoxGeometry(0.5, 0.35, 0.4), rockMat, mx(-2.4, 0.17, -3.5, 0, 0.4, 0));
  b.add(new THREE.BoxGeometry(0.35, 0.25, 0.3), rockMat, mx(2.6, 0.12, -4.2, 0, 0.9, 0));
  b.add(new THREE.BoxGeometry(0.7, 0.45, 0.55), rockMat, mx(-3.0, 0.22, -8, 0, 0.2, 0));
  b.add(new THREE.BoxGeometry(0.4, 0.3, 0.35), rockMat, mx(3.1, 0.15, -9.5, 0, 1.2, 0));
  // gundukan salju di tepi
  b.add(SPH, snowMat, mx(-4.5, -0.05, -2, 0, 0, 0, 1.2, 0.35, 0.9));
  b.add(SPH, snowMat, mx(4.6, -0.05, -3, 0, 0, 0, 1.0, 0.3, 0.8));
  // papan termometer di lereng (shot 7) — grup TERPISAH (bukan Batch) supaya
  // world.ts bisa menampilkannya hanya di shot 7; di shot 1/2 papan ini spoiler.
  const boardGroup = new THREE.Group();
  boardGroup.name = "thermoBoard";
  const postGeo = new THREE.BoxGeometry(0.08, 1.5, 0.08);
  const postL = new THREE.Mesh(postGeo, woodMat);
  postL.position.set(-1.4, 0.75, -2.0);
  const postR = new THREE.Mesh(postGeo, woodMat);
  postR.position.set(-0.3, 0.75, -2.0);
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.95, 0.06),
    lam("thermoBoard", () => ({ map: thermoBoardTex() })),
  );
  boardMesh.position.set(-0.85, 1.35, -2.0);
  for (const m of [postL, postR, boardMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    boardGroup.add(m);
  }
  g.add(boardGroup);
  b.build(g);
  return g;
};

// ===============================================================================================================
// SET 2: CAMP — basecamp: 2 tenda A-frame, kompor + panci, panci presto, ransel, bak mandi, bendera (shot 3–6, 8–10)
// ===============================================================================================================
export const buildCampSet = () => {
  const g = new THREE.Group();
  const b = new Batch();
  const snowMat = lam("gunungSnow", () => ({ map: snowTex() }));
  const rockMat = lam("gunungRock", () => ({ color: "#9aa5b1" }));
  const peakMat = lam("gunungPeak", () => ({ color: "#f8fbff" }));

  // salju datar basecamp
  b.add(new THREE.BoxGeometry(16, 0.3, 12), snowMat, mx(0, -0.15, -0.5));
  // siluet puncak Everest di kejauhan (latar wide shot)
  b.add(new THREE.ConeGeometry(7, 10, 8), peakMat, mx(0, 1.5, -30));
  b.add(new THREE.ConeGeometry(4.5, 6.5, 8), peakMat, mx(-13, 1, -26));
  // tenda 1 oranye (kiri) + tenda 2 merah (kanan, lebih kecil)
  aFrameTent(b, -0.85, -2.2, "#e67e22", 1.0);
  aFrameTent(b, 0.95, -2.4, "#c0392b", 0.75);
  // kompor + panci di kanan Raka
  stovePot(b, 0.55, -1.05);
  // panci presto di samping kompor
  pressureCooker(b, 0.98, -0.95);
  // ransel di kiri
  backpackProp(b, -0.35, -1.2);
  // bak mandi (analogi shot 8) di kanan
  bathtubProp(b, 1.15, -1.6);
  // tiang bendera
  flagPole(b, 1.3, -2.6);
  // pinus + batu di tepi camp
  addSnowPine(b, -3.4, -5, 2.0);
  addSnowPine(b, 3.6, -6, 2.2);
  addSnowPine(b, -4.0, -8, 1.8);
  b.add(new THREE.BoxGeometry(0.45, 0.3, 0.4), rockMat, mx(-2.2, 0.15, -3.2, 0, 0.5, 0));
  b.add(new THREE.BoxGeometry(0.35, 0.25, 0.3), rockMat, mx(2.4, 0.12, -3.6, 0, 1.1, 0));
  b.add(SPH, snowMat, mx(-4.2, -0.05, -1.5, 0, 0, 0, 1.1, 0.32, 0.8));
  b.build(g);
  // api kompor: kerucut menyala di layer NOINK (bloom) — di luar Batch agar layer-nya sendiri
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.09, 0.16, 10),
    lam("stoveFlame", () => ({ color: "#ffb347" })),
  );
  flame.position.set(0.55, 0.26, -1.05);
  flame.layers.set(NOINK);
  g.add(flame);
  return g;
};
