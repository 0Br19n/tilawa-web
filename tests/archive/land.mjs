import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs=[]; p.on("pageerror", e=>errs.push(e.message));
await p.goto("http://127.0.0.1:8772/index.html"); await p.waitForTimeout(1500);
await p.evaluate(() => document.querySelectorAll("details")[0].open = true);
for (const [i, sel] of [["news", ".news"], ["faq", ".faq"], ["gallery", ".gallery"]].entries()) { await p.locator(sel[1]).scrollIntoViewIfNeeded(); await p.screenshot({ path: `/tmp/land-${sel[0]}.png` }); }
console.log(errs.length ? errs : "ok", await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
await b.close();
