import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/full2.wav%noloop`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
const p = await ctx.newPage();
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1500); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(2500);
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(300); await p.screenshot({ path: "h0.png" });
await p.click('[data-f="hifz"]'); await p.waitForTimeout(300); await p.screenshot({ path: "h1.png" });
// reps 10 → 2
for (let i = 0; i < 18; i++) await p.click('[data-st="reps:-1"]'); await p.click('[data-k="perDay"] [data-v="0.5"]');
await p.click('[data-st="before:1"]');
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(400); await p.screenshot({ path: "h2.png", fullPage: false });
console.log("plan:", await p.evaluate(() => localStorage.getItem("tasmee.hifz")));
await p.click("#hz-go"); await p.waitForTimeout(600); await p.screenshot({ path: "hh0.png" });
const toasts = new Set();
for (let i = 0; i < 50; i++) { await p.waitForTimeout(2000); const t = (await p.textContent("#toast")).trim(); if (t) toasts.add(t); }
console.log("toasts:", [...toasts].join(" | "));
console.log("page now:", await p.textContent("#w-meta"));
await p.click("#mic"); await p.waitForTimeout(3000);
console.log("day:", await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("tasmee.hifz")).day)));
await p.click("#keep").catch(()=>{});
await p.click('[data-open="hifzhub"]'); await p.click('[data-f="map"]'); await p.waitForTimeout(400); await p.screenshot({ path: "h3.png" });
await p.click("#sheet-x");
await b.close();
