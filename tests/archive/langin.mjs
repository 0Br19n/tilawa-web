import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await (await b.newContext({ viewport: { width: 420, height: 260 }, deviceScaleFactor: 2, locale: "ar-AE" })).newPage();
await p.setContent(`<html lang="ar" dir="rtl"><body style="font:20px sans-serif;background:#fff"><p>ar: <input type="number" value="128"></p><p>ar-SA: <input type="number" lang="ar-SA" value="128"></p><p>ar-EG: <input type="number" lang="ar-EG" value="582"></p><p>en: <input type="number" lang="en" value="128"></p></body></html>`);
await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/langin.png" });
const el = p.locator("input").nth(1); await el.fill(""); await el.type("٤٥"); console.log("typed arabic →", await el.inputValue(), "| valueAsNumber", await el.evaluate((e) => e.valueAsNumber));
await b.close();
