import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.argv[2]}%noloop`] });
const p = await b.newPage();
await p.goto("http://localhost:8765/"); await p.waitForTimeout(1500);
await p.evaluate(() => { const o = MutationObserver; window.__log=[]; new o(ms=>{for(const m of ms){const t=m.target; if(t.classList?.contains("cur")) window.__log.push(t.dataset.k);}}).observe(document.querySelector("#pager"),{subtree:true,attributes:true,attributeFilter:["class"]}); });
await p.click("#mic"); await p.waitForTimeout(46000);
console.log((await p.evaluate(()=>window.__log)).join(" "));
await b.close();
