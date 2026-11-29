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

// ---------------- IPO Textures ----------------

/** ANT candlestick chart monitor ("ANT • NASDAQ LIVE", rising green candles) */
export const antChartTex = () => ctex("ipoAntChartHD", 512, 320, (g) => {
  g.fillStyle = "#0d1326"; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = "#00e5ff"; g.lineWidth = 10;
  g.strokeRect(6, 6, 500, 308);
  g.strokeStyle = "rgba(0, 229, 255, 0.18)"; g.lineWidth = 2;
  for (let x = 40; x < 500; x += 48) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, 300); g.stroke(); }
  for (let y = 40; y < 300; y += 48) { g.beginPath(); g.moveTo(12, y); g.lineTo(500, y); g.stroke(); }
  const candles = [
    [60, 210, 60, "#2ecc71"],
    [115, 180, 70, "#2ecc71"],
    [170, 190, 55, "#ff4757"],
    [225, 140, 80, "#2ecc71"],
    [280, 120, 75, "#2ecc71"],
    [335, 90, 85, "#2ecc71"],
    [390, 60, 80, "#2ecc71"],
    [445, 35, 75, "#00e5ff"],
  ] as const;
  for (const [cx, top, h, col] of candles) {
    g.strokeStyle = col; g.lineWidth = 4;
    g.beginPath(); g.moveTo(cx + 14, top - 18); g.lineTo(cx + 14, top + h + 18); g.stroke();
    g.fillStyle = col;
    g.fillRect(cx, top, 28, h);
  }
  g.fillStyle = "#ffd43b"; g.textAlign = "left";
  fitText(g, "ANT • NASDAQ LIVE", 28, 52, 340, 30);
});

/** NASDAQ opening-bell wall clock (09:30 ET) */
export const nasdaqClockTex = () => ctex("ipoClockHD", 512, 640, (g) => {
  g.fillStyle = "#1b4d3e"; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = "#e0a84c"; g.lineWidth = 16;
  g.strokeRect(12, 12, 488, 616);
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
  g.strokeStyle = "#241726"; g.lineWidth = 10;
  g.beginPath(); g.moveTo(256, 200); g.lineTo(185, 165); g.stroke(); // jarum jam 9:30
  g.beginPath(); g.moveTo(256, 200); g.lineTo(256, 95); g.stroke();
  g.fillStyle = "#d9382e"; g.beginPath(); g.arc(256, 200, 12, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffe66d";
  g.fillRect(36, 370, 440, 110);
  g.strokeRect(36, 370, 440, 110);
  g.fillStyle = "#241726"; g.textAlign = "center";
  fitText(g, "OPENING BELL 09:30 ET", 256, 442, 410, 44);
  g.fillStyle = "#ffffff";
  fitText(g, "THURSDAY • NOV 19, 2026", 256, 555, 450, 34);
});

/** Papan rekor IPO: "$81 BILLION — LARGEST IPO EVER", rekor lama SpaceX $75B Juni 2026 */
export const recordBoardTex = () => ctex("ipoRecordHD", 768, 768, (g) => {
  g.fillStyle = "#142838"; g.fillRect(0, 0, 768, 768);
  g.strokeStyle = "#e0a84c"; g.lineWidth = 14;
  g.strokeRect(10, 10, 748, 748);
  g.fillStyle = "#1e824c";
  g.fillRect(28, 36, 712, 150);
  g.strokeStyle = "#241726"; g.lineWidth = 8;
  g.strokeRect(28, 36, 712, 150);
  g.fillStyle = "#ffe66d"; g.textAlign = "center";
  fitText(g, "LARGEST IPO EVER", 384, 116, 650, 54);
  fitText(g, "$81 BILLION", 384, 176, 650, 58);
  g.fillStyle = "#ffffff";
  fitText(g, "RAISED IN ONE DAY", 384, 268, 660, 44);
  // bar perbandingan: Anthropic vs SpaceX
  g.fillStyle = "#2ecc71";
  g.fillRect(80, 330, 560, 70);
  g.strokeRect(80, 330, 560, 70);
  g.fillStyle = "#241726";
  fitText(g, "ANTHROPIC  $81B", 384, 380, 540, 40);
  g.fillStyle = "#8a94a6";
  g.fillRect(80, 430, 480, 70);
  g.strokeRect(80, 430, 480, 70);
  g.fillStyle = "#ffffff";
  fitText(g, "SPACEX  $75B", 384, 480, 460, 40);
  g.fillStyle = "#ffe66d";
  fitText(g, "OLD RECORD: JUNE 2026", 384, 580, 660, 40);
  g.fillStyle = "#ffffff";
  fitText(g, "BEATEN BY $6 BILLION", 384, 650, 660, 38);
});

/** Papan harga ANT: PRICED $83 / OPENED $111.50 / CLOSED $97.17 */
export const priceBoardTex = () => ctex("ipoPriceHD", 768, 768, (g) => {
  g.fillStyle = "#0d1326"; g.fillRect(0, 0, 768, 768);
  g.strokeStyle = "#e0a84c"; g.lineWidth = 14;
  g.strokeRect(10, 10, 748, 748);
  g.fillStyle = "#ffffff"; g.textAlign = "center";
  fitText(g, "ANT • NASDAQ", 384, 92, 660, 58);
  const rows = [
    [150, "PRICED", "$83", "#ffffff", "#1e824c"],
    [330, "OPENED", "$111.50", "#2ecc71", "#1e824c"],
    [510, "CLOSED", "$97.17", "#2ecc71", "#c0392b"],
  ] as const;
  for (const [y, lbl, val, valCol, band] of rows) {
    g.fillStyle = band;
    g.fillRect(28, y, 712, 150);
    g.strokeStyle = "#241726"; g.lineWidth = 8;
    g.strokeRect(28, y, 712, 150);
    g.fillStyle = "#ffe66d";
    fitText(g, lbl, 200, y + 62, 300, 44);
    g.fillStyle = valCol;
    fitText(g, val, 520, y + 66, 340, 52);
  }
  g.fillStyle = "#ffffff";
  fitText(g, "+34% OPEN  •  -13% CLOSE", 384, 716, 660, 34);
});

/** Skala valuasi: $2T hanya di pembukaan (fully diluted); pricing ~$1,5T, tutup ~$1,8T */
export const valuationBoardTex = () => ctex("ipoValuationHD", 768, 768, (g) => {
  g.fillStyle = "#fff8e7"; g.fillRect(0, 0, 768, 768);
  g.strokeStyle = "#241726"; g.lineWidth = 14;
  g.strokeRect(10, 10, 748, 748);
  g.fillStyle = "#241726"; g.textAlign = "center";
  fitText(g, "VALUATION", 384, 92, 660, 58);
  const bars = [
    [170, 300, "#8a94a6", "PRICING", "$1.5 T"],
    [300, 380, "#e0a84c", "AT CLOSE", "$1.8 T"],
    [430, 460, "#2ecc71", "AT THE OPEN", "$2 T"],
  ] as const;
  for (const [y, w, col, lbl, val] of bars) {
    g.fillStyle = col;
    g.fillRect(60, y, w, 72);
    g.strokeStyle = "#241726"; g.lineWidth = 6;
    g.strokeRect(60, y, w, 72);
    g.fillStyle = "#241726";
    g.textAlign = "left";
    fitText(g, lbl, 60, y + 118, 300, 32);
    g.textAlign = "right";
    fitText(g, val, 730, y + 52, 200, 44);
    g.textAlign = "center";
  }
  g.fillStyle = "#241726";
  fitText(g, "$2 TRILLION ONLY AT THE OPEN", 384, 620, 680, 36);
  fitText(g, "FULLY DILUTED", 384, 676, 680, 32);
});

/** Papan stan limun: "LEMONADE — $1 A CUP" */
export const lemonadeSignTex = () => ctex("ipoLemonadeHD", 512, 320, (g) => {
  g.fillStyle = "#ffe66d"; g.fillRect(0, 0, 512, 320);
  g.strokeStyle = "#241726"; g.lineWidth = 12;
  g.strokeRect(8, 8, 496, 304);
  g.fillStyle = "#241726"; g.textAlign = "center";
  fitText(g, "LEMONADE", 256, 130, 460, 84);
  g.fillStyle = "#d32f2f";
  fitText(g, "$1 A CUP", 256, 230, 460, 64);
});


// ===============================================================================================================
// ===============================================================================================================
// IPO SETS — aula bursa NASDAQ (exchange) + stan limun jalanan (lemonade)
// Semua prosedural, tanpa model eksternal, tanpa logo perusahaan.
// Karakter berdiri di lantai y=0, z ≈ -0,5; kamera melihat ke -z (sama seperti gunung).
// ===============================================================================================================

/** Matriks transform helper lokal: posisi + rotasi Euler + skala */
const mx = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(
    V(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    V(sx, sy, sz),
  );

/** Bel pembukaan NASDAQ: kubah emas + dasar + gagang (primitif, tanpa logo) */
const openingBell = (g: THREE.Group, x: number, z: number) => {
  const gold = lam("ipoBellGold", () => ({ color: "#e0a84c" }));
  const dark = lam("ipoBellDark", () => ({ color: "#5d4037" }));
  const bell = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), dark);
  base.position.set(0, 0.45, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  dome.position.set(0, 1.02, 0);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 16), gold);
  rim.position.set(0, 1.02, 0);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), gold);
  knob.position.set(0, 1.3, 0);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), dark);
  clapper.position.set(0, 0.98, 0);
  for (const m of [base, dome, rim, knob, clapper]) {
    m.castShadow = true; m.receiveShadow = true;
    bell.add(m);
  }
  bell.position.set(x, 0, z);
  bell.name = "openingBell";
  g.add(bell);
};

/** Papan berdiri (tiang + panel tekstur), grup TERPISAH supaya world.ts bisa
 *  menampilkannya hanya di shot yang relevan — seperti thermoBoard gunung. */
const standingBoard = (
  g: THREE.Group, name: string, tex: THREE.CanvasTexture, x: number, z: number, w = 1.3, h = 1.3, y = 1.35,
) => {
  const woodMat = lam("ipoWood", () => ({ color: "#5d4037" }));
  const group = new THREE.Group();
  group.name = name;
  const postGeo = new THREE.BoxGeometry(0.08, 1.5, 0.08);
  const postL = new THREE.Mesh(postGeo, woodMat);
  postL.position.set(-w / 2 - 0.08, 0.75, -0.02);
  const postR = new THREE.Mesh(postGeo, woodMat);
  postR.position.set(w / 2 + 0.08, 0.75, -0.02);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.06),
    lam("board_" + name, () => ({ map: tex })),
  );
  panel.position.set(0, y, 0);
  for (const m of [postL, postR, panel]) {
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  group.position.set(x, 0, z);
  g.add(group);
  return group;
};

// ===============================================================================================================
// SET 1: EXCHANGE — aula bursa: lantai marmer, spanduk NASDAQ, jam bel, monitor ANT,
// bel pembukaan, papan rekor (shot 3-4), papan harga (shot 8), skala valuasi (shot 5)
// ===============================================================================================================
export const buildExchangeSet = () => {
  const g = new THREE.Group();
  const b = new Batch();
  const marbleMat = lam("ipoMarble", () => ({ map: marbleTileTex() }));
  const columnMat = lam("ipoColumn", () => ({ color: "#e9e0d2" }));
  const goldMat = lam("ipoGold", () => ({ color: "#e0a84c" }));
  const darkMat = lam("ipoDark", () => ({ color: "#2b3442" }));

  // lantai marmer aula bursa
  b.add(new THREE.BoxGeometry(20, 0.3, 26), marbleMat, mx(0, -0.15, -4));
  // kolom-kolom aula di tepi
  for (const [cx, cz] of [[-3.4, -3.2], [3.4, -3.2], [-3.4, -7], [3.4, -7]] as const) {
    b.add(new THREE.CylinderGeometry(0.28, 0.32, 4.2, 12), columnMat, mx(cx, 2.1, cz));
    b.add(new THREE.BoxGeometry(0.8, 0.25, 0.8), goldMat, mx(cx, 4.3, cz));
    b.add(new THREE.BoxGeometry(0.8, 0.25, 0.8), columnMat, mx(cx, 0.12, cz));
  }
  // spanduk NASDAQ di atas (latar wide shot)
  b.add(new THREE.BoxGeometry(2.6, 0.65, 0.06), lam("ipoBanner", () => ({ map: headerBannerTex("NASDAQ", "OPENING BELL • THURSDAY", "#1b4d3e", "#ffd43b") })), mx(0, 3.6, -3.4));
  // jam bel di dinding kiri
  b.add(new THREE.BoxGeometry(0.9, 1.15, 0.06), lam("ipoClock", () => ({ map: nasdaqClockTex() })), mx(-2.6, 1.7, -3.3));
  // monitor chart ANT di tengah belakang
  b.add(new THREE.BoxGeometry(1.5, 0.95, 0.08), darkMat, mx(0.85, 1.55, -2.7));
  b.add(new THREE.BoxGeometry(1.35, 0.8, 0.06), lam("ipoAntChart", () => ({ map: antChartTex() })), mx(0.85, 1.55, -2.64));
  // meja podium kecil di bawah monitor
  b.add(new THREE.BoxGeometry(1.2, 0.08, 0.5), darkMat, mx(0.85, 0.75, -2.55));
  b.add(new THREE.BoxGeometry(0.08, 0.75, 0.4), darkMat, mx(0.45, 0.38, -2.55));
  b.add(new THREE.BoxGeometry(0.08, 0.75, 0.4), darkMat, mx(1.25, 0.38, -2.55));
  b.build(g);
  // bel pembukaan di kiri (prop hero shot 1 & 10)
  openingBell(g, -2.3, -2.6); // di belakang-kiri papan harga, supaya tidak menutupi papan
  // papan-papan (grup terpisah, visibilitas diatur world.ts)
  standingBoard(g, "recordBoard", recordBoardTex(), 1.5, -2.0, 1.3, 1.3, 1.35);
  standingBoard(g, "priceBoard", priceBoardTex(), -1.5, -2.0, 1.3, 1.3, 1.35);
  standingBoard(g, "valuationBoard", valuationBoardTex(), -0.9, -2.0, 1.3, 1.3, 1.35);
  return g;
};

// ===============================================================================================================
// SET 2: LEMONADE — stan limun jalanan: trotoar, meja kayu + kendi + gelas, papan harga,
// rumah latar + pohon (shot 6, citra sentral)
// ===============================================================================================================
export const buildLemonadeSet = () => {
  const g = new THREE.Group();
  const b = new Batch();
  const walkMat = lam("ipoWalk", () => ({ map: stoneHD("ipoWalk", ["#d6c4a8", "#cbb89c", "#decfb5", "#c2ae91", "#d0bea2"], "#a08e76") }));
  const grassMat = lam("ipoGrass", () => ({ map: grassHD() }));
  const woodMat = lam("ipoStandWood", () => ({ color: "#8b5a2b" }));
  const woodDark = lam("ipoStandWoodDark", () => ({ color: "#5d4037" }));
  const yellowMat = lam("ipoLemonYellow", () => ({ color: "#ffd23e" }));
  const glassMat = lam("ipoGlass", () => ({ color: "#ffe66d" }));
  const houseMat = lam("ipoHouse", () => ({ color: "#e8dcc8" }));
  const roofMat = lam("ipoRoof", () => ({ color: "#c0392b" }));

  // trotoar + strip rumput
  b.add(new THREE.BoxGeometry(16, 0.3, 12), walkMat, mx(0, -0.15, -0.5));
  b.add(new THREE.BoxGeometry(16, 0.28, 3), grassMat, mx(0, -0.14, -7.5));
  // rumah latar (kiri + kanan)
  b.add(new THREE.BoxGeometry(2.2, 1.6, 1.6), houseMat, mx(-3.4, 0.8, -5.5));
  b.add(new THREE.ConeGeometry(1.7, 1.0, 4), roofMat, mx(-3.4, 2.1, -5.5, 0, Math.PI / 4, 0));
  b.add(new THREE.BoxGeometry(2.0, 1.5, 1.5), houseMat, mx(3.6, 0.75, -6));
  b.add(new THREE.ConeGeometry(1.6, 0.9, 4), roofMat, mx(3.6, 1.95, -6, 0, Math.PI / 4, 0));
  // meja stan limun (di depan anak penjual, z -1.0)
  b.add(new THREE.BoxGeometry(1.3, 0.08, 0.6), woodMat, mx(0.2, 0.78, -1.0));
  for (const [lx, lz] of [[-0.35, -1.22], [0.75, -1.22], [-0.35, -0.78], [0.75, -0.78]] as const) {
    b.add(new THREE.BoxGeometry(0.07, 0.78, 0.07), woodDark, mx(lx, 0.39, lz));
  }
  // kendi limun kuning + gelas-gelas di atas meja
  b.add(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 12), yellowMat, mx(-0.1, 0.93, -1.0));
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), yellowMat, mx(-0.1, 1.08, -1.0));
  for (const [gx] of [[0.35], [0.55], [0.72]] as const) {
    b.add(new THREE.CylinderGeometry(0.05, 0.04, 0.12, 10), glassMat, mx(gx, 0.88, -1.0));
  }
  // papan harga limun di depan meja
  b.add(new THREE.BoxGeometry(0.7, 0.45, 0.05), lam("ipoLemonSign", () => ({ map: lemonadeSignTex() })), mx(0.2, 0.45, -0.66));
  b.add(new THREE.BoxGeometry(0.06, 0.45, 0.06), woodDark, mx(0.2, 0.12, -0.66));
  // pohon di tepi jalan
  addTree(b, -3.2, 0, -4.5, 2.4, 3);
  addTree(b, 3.4, 0, -5, 2.0, 7);
  b.build(g);
  return g;
};
