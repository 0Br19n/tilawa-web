import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
for (const [w,h,m] of [[390,844,"madina"],[844,390,"madina"],[390,844,"app"]]) {
const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage(); const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.addInitScript((m) => { localStorage.setItem("tasmee.v4","true"); localStorage.setItem("tasmee.tour","1"); localStorage.setItem("tasmee.page","300"); localStorage.setItem("tasmee.settings", JSON.stringify({ mushaf: m })); }, m);
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
const rect = () => p.evaluate(() => { const e = document.querySelector('#pager .slide[data-p="300"] .qlines, #pager .slide[data-p="300"] .txt'); const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width), Math.round(r.height)]; });
const r0 = await rect(); await p.mouse.click(w/2, h/2); const frames=[]; for (let i=0;i<6;i++){ await p.waitForTimeout(50); frames.push((await rect()).join("/")); } await p.waitForTimeout(400);
console.log(m, w+"x"+h, "before", r0.join("/"), "frames", frames.join(" "), "after", (await rect()).join("/"), errs.length?errs:"");
await ctx.close(); }
await b.close();
