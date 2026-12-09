import { chromium } from "playwright-core"; import fs from "fs";
const jobs = JSON.parse(process.argv[2]);
const b = await chromium.launch({ executablePath: process.env.CH });
for (const [src, size, out, round] of jobs) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  const svg = fs.readFileSync(src, "utf8");
  await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px;${round?`border-radius:${size*0.22}px;overflow:hidden`:""}">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</div></body></html>`);
  await p.screenshot({ path: out, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  await p.close();
}
await b.close();
