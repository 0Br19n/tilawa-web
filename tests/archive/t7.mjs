import { chromium } from "playwright-core";
const [wav, secs, name, veil] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${wav}%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://localhost:8765/");
await p.waitForTimeout(2000);
// start on a different page to prove auto-follow
await p.evaluate(() => document.querySelector("#pager").scrollTo({left: -Number(window.__s||0)*document.querySelector("#pager").clientWidth}));
await p.waitForTimeout(600);
if (veil === "1") await p.click("#veil");
await p.click("#mic");
for (let i=0;i<Number(secs)/4;i++){ await p.waitForTimeout(4000);
  const t = await p.evaluate(()=>[document.querySelector("#w-meta").textContent, document.querySelector("#live-txt").textContent, document.querySelector("#live-count").textContent].join(" | "));
  console.log((i+1)*4, t);
  if (i===4) await p.screenshot({ path: name+"-live.png" });
}
await p.click("#mic"); await p.waitForTimeout(2000);
await p.screenshot({ path: name+"-sum.png" });
console.log("SUM:", (await p.textContent("#sheet-body")).replace(/\s+/g," ").slice(0,300));
await p.click("#keep"); await p.waitForTimeout(300);
await p.screenshot({ path: name+"-after.png" });
await p.click('[data-open="progress"]'); await p.waitForTimeout(400);
await p.screenshot({ path: name+"-prog.png" });
await b.close();
