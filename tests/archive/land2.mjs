import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
for (const w of [390, 1200]) { const p = await b.newPage({ viewport: { width: w, height: w === 390 ? 1600 : 900 } });
await p.goto("http://127.0.0.1:8772/index.html"); await p.waitForTimeout(1200);
await p.evaluate(() => { const g = document.querySelector(".gallery"); window.scrollTo(0, g.getBoundingClientRect().top + scrollY - 80); }); await p.waitForTimeout(800);
await p.screenshot({ path: `/tmp/gal-${w}.png` }); console.log(w, await p.evaluate(() => [document.documentElement.scrollWidth, [...document.querySelectorAll(".gallery img")].map(i => i.complete && i.naturalWidth).join()])); }
await b.close();
