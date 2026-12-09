import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2000);
// 1) "كرر هذه الآية" changes the global repeat
const rep0 = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")||"{}").repeat);
await p.click('.slide[data-p="1"] .w[data-k="1:2:1"]'); await p.waitForTimeout(300);
await p.click("#a-rep"); await p.waitForTimeout(300); await p.click("#pl-close");
const rep1 = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).repeat);
console.log("1) repeat setting before/after كرر:", rep0, rep1);
// 2) tapping the ayah marker opens which sheet when word 1 is marked?
await p.evaluate(() => localStorage.setItem("tasmee.wscore", JSON.stringify({"1:3:1":2})));
await p.evaluate(() => { const s=JSON.parse(localStorage.getItem("tasmee.settings")); s.heat=true; localStorage.setItem("tasmee.settings", JSON.stringify(s)); });
await p.reload(); await p.waitForTimeout(1800);
await p.click('.slide[data-p="1"] .am[data-k="1:3:0"]'); await p.waitForTimeout(300);
console.log("2) tap ayah-3 marker opens:", await p.textContent("#sheet-title"));
await p.click("#sheet-x");
// 3) bad backup file
await p.evaluate(() => window.onBackupFile(JSON.stringify({ app: "tasmee", v: 1, data: { sessions: { x: 1 }, bookmarks: "z" } })));
await p.waitForTimeout(1500); await p.waitForTimeout(1500);
const splash = await p.evaluate(() => document.getElementById("splash")?.innerText ?? "");
console.log("3) after restoring a malformed backup — boot error:", splash.slice(0, 80), "| errors:", errs.slice(-2));
await b.close();
