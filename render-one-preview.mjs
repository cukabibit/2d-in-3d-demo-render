// Render ONLY preview_1_hook (frames 0-104, DemoShortWithCaptions, scale 0.5).
// Run detached (setsid nohup) — takes ~35 min on this VM's software GL.
import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const ROOT = "/home/hatch/workspace/custom-skills/2d-in-3d-animation-agent";
process.chdir(ROOT);
process.env.REMOTION_TMP = "/tmp/remotion-tmp";
fs.mkdirSync("/tmp/remotion-tmp", { recursive: true });
fs.mkdirSync(path.resolve("out/demo/previews"), { recursive: true });

const browserExecutable = "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome";
const chromiumOptions = { gl: "angle" };

console.log("Bundling DemoShortWithCaptions...");
const t0 = Date.now();
const serveUrl = await bundle({
  entryPoint: path.resolve("src/index.ts"),
  publicDir: path.resolve("public"),
});
console.log(`Bundled in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

const composition = await selectComposition({
  serveUrl, id: "DemoShortWithCaptions", browserExecutable, chromiumOptions,
  timeoutInMilliseconds: 180000,
});
console.log(`Composition: ${composition.durationInFrames} frames @ ${composition.fps}fps`);

const r0 = Date.now();
await renderMedia({
  composition, serveUrl, codec: "h264",
  outputLocation: path.resolve("out/demo/previews/preview_1_hook.mp4"),
  frameRange: [0, 104],
  scale: 0.5, crf: 20, concurrency: 2,
  browserExecutable, chromiumOptions,
  timeoutInMilliseconds: 3600000,
  onProgress: ({ renderedFrames }) => {
    if (renderedFrames % 15 === 0 || renderedFrames === 105) {
      console.log(`rendered ${renderedFrames}/105 in ${((Date.now() - r0) / 1000).toFixed(1)}s`);
    }
  },
});
console.log(`DONE preview_1_hook in ${((Date.now() - r0) / 1000).toFixed(1)}s`);
