import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
for (const [w, h, n] of [[390, 844, "m"], [1200, 800, "d"]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  await p.goto("http://127.0.0.1:8790/"); await p.waitForTimeout(1200);
  const el = p.locator(".widget"); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(900);
  await el.screenshot({ path: `/tmp/wsec-${n}.png` });
  console.log(n, await p.evaluate(() => { const i = document.querySelector(".widget img"); return [i.naturalWidth, i.clientWidth, document.documentElement.scrollWidth]; }));
}
await b.close();
