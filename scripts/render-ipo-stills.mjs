import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const remTmp = process.env.REMOTION_TMP || path.resolve(".remotion-tmp");
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const outDir = path.resolve("out/ipo/stills");
fs.mkdirSync(outDir, { recursive: true });

const browserExecutable = process.env.CHROME || process.env.CHROME_PATH || "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome";
const chromiumOptions = { gl: "angle" };

// 7 Key Hero Stills — IPO (TOTAL 1870; satu per set/beat kunci)
const stills = [
  { frame: 83, name: "hero_f083_bursa" },
  { frame: 350, name: "hero_f350_chart" },
  { frame: 560, name: "hero_f560_rekor" },
  { frame: 850, name: "hero_f850_valuasi" },
  { frame: 1200, name: "hero_f1200_limun" },
  { frame: 1600, name: "hero_f1600_harga" },
  { frame: 1850, name: "hero_f1850_penutup" },
];

console.log("Bundling IpoShort with Remotion...");
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
});

console.log("Selecting composition IpoShort...");
const composition = await selectComposition({
  serveUrl,
  id: "IpoShort",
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

console.log("All ipo stills rendered successfully!");
