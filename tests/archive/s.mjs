import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1800);
for (const q of ["فبأي آلاء", "العالمين", "الله لا إله إلا هو الحي القيوم", "الصلاة"]) {
  await p.click('[data-open="search"]'); await p.fill("#q", q); await p.waitForTimeout(600);
  console.log(q, "→", (await p.textContent("#sr")).replace(/\s+/g," ").slice(0,90)); 
  if (q==="فبأي آلاء") await p.screenshot({path:"u5.png"});
  await p.click("#sheet-x");
}
await b.close();
