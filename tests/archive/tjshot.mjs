import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
for (const theme of ["light", "dark"]) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((theme) => { localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.tjKey", "1"); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ mushaf: "tajweed", theme })); }, theme);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(6000);
  await p.screenshot({ path: `/tmp/tj/page-${theme}.png` });
  await p.click('[data-open="features"]'); await p.waitForTimeout(400); await p.click('[data-f="tajweed"]'); await p.waitForTimeout(500);
  await p.screenshot({ path: `/tmp/tj/key-${theme}.png` });
  console.log(theme, "rows", await p.locator(".tjk li").count(), errs.join("|") || "no errors");
}
await b.close();
