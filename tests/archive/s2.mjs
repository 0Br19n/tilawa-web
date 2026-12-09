import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2000);
await p.screenshot({ path: "n1.png" });
for (const q of ["الكهف", "سورة يس", "١٨", "صفحة ٢٩٣", "جزء ٣٠", "الصراط المستقيم", ""]) {
  await p.click("#search-top"); await p.fill("#q", q); await p.waitForTimeout(500);
  console.log(JSON.stringify(q), "→", (await p.textContent("#sr")).replace(/\s+/g," ").slice(0,110));
  if (q === "١٨") await p.screenshot({ path: "n2.png" });
  await p.click("#sheet-x");
}
await p.click("#veil"); await p.waitForTimeout(300); await p.screenshot({ path: "n3.png" });
await p.click('[data-open="index"]'); await p.waitForTimeout(300); await p.screenshot({ path: "n4.png" });
await b.close();
