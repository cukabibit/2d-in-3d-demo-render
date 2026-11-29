import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const remTmp = process.env.REMOTION_TMP || "/tmp/remotion-tmp";
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const outDir = path.resolve("out/gunung/stills");
fs.mkdirSync(outDir, { recursive: true });

const browserExecutable = process.env.CHROME || process.env.CHROME_PATH || "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome";
const chromiumOptions = { gl: "angle" };

// 5 Key Hero Stills — Gunung (frame DIKOREKSI dari timeline final narasi,
// TOTAL 2053; posisi relatif dalam shot dipertahankan dari stills lama)
// + 2 still verifikasi framing yang diperbaiki (S8a bak mandi, S9b presto medium)
const stills = [
  { frame: 83, name: "hero_f083_lereng" },
  { frame: 479, name: "hero_f479_kompor" },
  { frame: 1206, name: "hero_f1206_papan71" },
  { frame: 1385, name: "check_f1385_bakmandi" },
  { frame: 1711, name: "hero_f1711_presto" },
  { frame: 1761, name: "check_f1761_presto_medium" },
  { frame: 1959, name: "hero_f1959_senja" },
];

console.log("Bundling GunungShort with Remotion...");
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
});

console.log("Selecting composition GunungShort...");
const composition = await selectComposition({
  serveUrl,
  id: "GunungShort",
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 180000,
});

for (const s of stills) {
  const outputLocation = path.join(outDir, `${s.name}.jpg`);
  console.log(`Rendering still frame ${s.frame} -> ${outputLocation}...`);
  await renderStill({
    composition,
    serveUrl,
    output: outputLocation,
    frame: s.frame,
    imageFormat: "jpeg",
    jpegQuality: 95,
    browserExecutable,
    chromiumOptions,
    timeoutInMilliseconds: 180000,
  });
}

console.log("All gunung stills rendered successfully!");
