import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
for (const scheme of ["light", "dark"]) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, colorScheme: scheme }); const p = await ctx.newPage();
  await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); });
  await p.goto("http://127.0.0.1:8766/"); await p.waitForSelector("#tour-ov", { timeout: 20000 }); await p.waitForTimeout(600);
  for (let k = 1; k <= 5; k++) { await p.waitForTimeout(k === 4 ? 4200 : 3300); await p.screenshot({ path: `/tmp/tour_${scheme}_${k}.png` }); await p.click("#tour-next"); }
  if (scheme === "light") { await p.waitForTimeout(500); await p.evaluate(() => document.getElementById("set-top").click()); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById("tour").click()); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector("details.guide summary").click()); await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/tour_guide.png" }); }
  await ctx.close();
}
await b.close();
