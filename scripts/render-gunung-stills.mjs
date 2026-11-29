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

// 5 Key Hero Stills — Gunung (frame provisional, tengah shot)
// + 2 still verifikasi framing yang diperbaiki (S8a bak mandi, S9b presto medium)
const stills = [
  { frame: 85, name: "hero_f085_lereng" },
  { frame: 520, name: "hero_f520_kompor" },
  { frame: 1360, name: "hero_f1360_papan71" },
  { frame: 1600, name: "check_f1600_bakmandi" },
  { frame: 1950, name: "hero_f1950_presto" },
  { frame: 2000, name: "check_f2000_presto_medium" },
  { frame: 2250, name: "hero_f2250_senja" },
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
