import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" }); const p = await ctx.newPage(); const errs=[]; p.on("pageerror",e=>errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x","1"); localStorage.clear(); localStorage.setItem("tasmee.v4","true"); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
const titles=[]; for (let k=0;k<5;k++){ titles.push(await p.textContent(".tour-card h2")); if(k===3) await p.screenshot({path:"walk/tourcard.png"}); await p.click("#tour-next"); await p.waitForTimeout(300);} 
console.log(titles.join(" | ")); console.log("closed:", await p.locator("#tour-ov").count()===0);
await p.reload(); await p.waitForTimeout(3000); console.log("again on reload:", await p.locator("#tour-ov").count());
await p.click('[data-open="settings"]'); await p.waitForTimeout(400); await p.click("#tour"); await p.waitForTimeout(400); console.log("from settings:", await p.locator("#tour-ov").count(), "sheet hidden:", await p.evaluate(()=>document.getElementById("sheet").hidden));
console.log("from settings: the list:", await p.textContent("#sheet-title")); await p.evaluate(()=>document.getElementById("sheet-back").click()); await p.waitForTimeout(400); console.log("back → settings:", await p.textContent("#sheet-title"));
await p.setViewportSize({width:844,height:390}); await p.evaluate(()=>document.getElementById("sheet-x").click()); await p.waitForTimeout(500); await p.evaluate(()=>localStorage.removeItem("tasmee.tour")); await p.reload(); await p.waitForTimeout(3500); await p.screenshot({path:"walk/tourcard-land.png"});
console.log(errs.length?errs:"no errors"); await b.close();
