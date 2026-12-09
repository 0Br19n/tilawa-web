import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/full2.wav%noloop`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true });
const p = await ctx.newPage();
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
await p.click('[data-open="features"]'); await p.waitForTimeout(300); await p.screenshot({ path: "h0.png" });
await p.click('[data-f="hifz"]'); await p.waitForTimeout(300); await p.screenshot({ path: "h1.png" });
// reps 10 → 2
for (let i = 0; i < 8; i++) await p.click('[data-st="reps:-1"]');
await p.click('[data-st="before:1"]');
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(400); await p.screenshot({ path: "h2.png", fullPage: false });
console.log("plan:", await p.evaluate(() => localStorage.getItem("tasmee.hifz")));
await p.click("#hz-go");
const toasts = new Set();
for (let i = 0; i < 50; i++) { await p.waitForTimeout(2000); const t = (await p.textContent("#toast")).trim(); if (t) toasts.add(t); }
console.log("toasts:", [...toasts].join(" | "));
console.log("page now:", await p.textContent("#w-meta"));
await p.click("#mic"); await p.waitForTimeout(3000);
console.log("day:", await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("tasmee.hifz")).day)));
await p.click("#keep").catch(()=>{});
await p.click('[data-open="features"]'); await p.click('[data-f="map"]'); await p.waitForTimeout(400); await p.screenshot({ path: "h3.png" });
await p.click("#sheet-x");
// tafsir
await p.locator('.w[data-k="2:2:1"]').click(); await p.waitForTimeout(1200); await p.screenshot({ path: "h4.png" });
await p.click('[data-tf="saadi"]'); await p.waitForTimeout(3000);
console.log("saadi:", (await p.textContent("#tf-body")).slice(0, 80));
await p.click('[data-tf="ibnkathir"]'); await p.waitForTimeout(6000);
console.log("ibnkathir:", (await p.textContent("#tf-body")).slice(0, 80));
await p.click('[data-tf="tabari"]'); await p.waitForTimeout(6000);
console.log("tabari:", (await p.textContent("#tf-body")).slice(0, 80));
await p.screenshot({ path: "h5.png" });
await p.click("#sheet-x");
// backup roundtrip
await p.click('[data-open="settings"]'); await p.waitForTimeout(300);
const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#bk-save")]);
const path = "/home/claude/test/backup.json"; await dl.saveAs(path);
console.log("backup name:", dl.suggestedFilename());
await p.evaluate(() => localStorage.removeItem("tasmee.hifz"));
const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.click("#bk-load")]);
await fc.setFiles(path); await p.waitForTimeout(2500);
console.log("restored hifz:", !!(await p.evaluate(() => localStorage.getItem("tasmee.hifz"))));
await b.close();
