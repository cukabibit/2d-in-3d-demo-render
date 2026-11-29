// Render ONE frame range of GunungShort with the EXACT settings of the full render
// (scripts/render-gunung-video.mjs: h264, crf 18, no scale, gl angle), except:
//  - frameRange [start, end] (inclusive, 0-based)
//  - concurrency 1 (halves Chromium memory vs the default 2)
// Usage: node scripts/render-gunung-segment.mjs <startFrame> <endFrame> <outputLocation>
// Example: node scripts/render-gunung-segment.mjs 0 29 /tmp/gunung-seg-test.mp4
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const remTmp = process.env.REMOTION_TMP || "/tmp/remotion-tmp";
fs.mkdirSync(remTmp, { recursive: true });
process.env.TEMP = process.env.TMP = process.env.REMOTION_TMP = remTmp;

const startFrame = parseInt(process.argv[2], 10);
const endFrame = parseInt(process.argv[3], 10);
const outputLocation = path.resolve(process.argv[4] || "out/gunung/segments/seg_01.mp4");
if (Number.isNaN(startFrame) || Number.isNaN(endFrame) || endFrame < startFrame) {
  console.error("Usage: node scripts/render-gunung-segment.mjs <startFrame> <endFrame> <outputLocation>");
  process.exit(2);
}
fs.mkdirSync(path.dirname(outputLocation), { recursive: true });

const localChrome = "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome";
// On CI (GitHub Actions) the local Playwright Chrome does not exist: fall back
// to undefined so Remotion uses its own browser (`npx remotion browser ensure`).
const browserExecutable =
  process.env.CHROME ||
  process.env.CHROME_PATH ||
  (fs.existsSync(localChrome) ? localChrome : undefined);
const chromiumOptions = { gl: "angle" };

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
});

const frameCount = endFrame - startFrame + 1;
const t0 = Date.now();
console.log(`Rendering GunungShort frames ${startFrame}-${endFrame} (${frameCount} frames = ${(frameCount / 30).toFixed(2)}s) -> ${outputLocation}...`);
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  outputLocation,
  frameRange: [startFrame, endFrame],
  crf: 18,
  concurrency: 1,
  browserExecutable,
  chromiumOptions,
  timeoutInMilliseconds: 600000,
  onProgress: ({ renderedFrames, encodedFrames, progress }) => {
    if (renderedFrames % 25 === 0 || progress === 1) {
      console.log(`Progress: ${(progress * 100).toFixed(1)}% (rendered ${renderedFrames}/${frameCount}, encoded ${encodedFrames})`);
    }
  },
});

console.log(`Segment render completed in ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${outputLocation}`);
