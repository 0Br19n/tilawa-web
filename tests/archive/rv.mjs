import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/full.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
// search checks
for (const q of ["البقرة ٢٥٥", "سورة ١٨", "١٨", "الكهف"]) {
  await p.click("#search-top"); await p.fill("#q", q); await p.waitForTimeout(400);
  console.log(JSON.stringify(q), "→", (await p.textContent("#sr")).replace(/\s+/g," ").slice(0,90)); await p.click("#sheet-x");
}
// take 1, stop, immediately try take 2 (race), then a clean take 2
await p.click("#mic"); await p.waitForFunction(() => document.querySelector("#mic").classList.contains("live"), null, {timeout:60000});
await p.waitForTimeout(12000);
await p.click("#mic"); await p.click("#mic");
console.log("toast while stopping:", await p.textContent("#toast"));
await p.waitForSelector("#sheet:not([hidden])", {timeout: 10000});
console.log("take1:", (await p.textContent("#sheet-body")).replace(/\s+/g," ").slice(0,70));
await p.click("#again");
await p.waitForFunction(() => document.querySelector("#mic").classList.contains("live"), null, {timeout:60000});
await p.waitForTimeout(12000);
console.log("take2 live:", await p.textContent("#live-txt"));
await p.click("#mic"); await p.waitForSelector("#sheet:not([hidden])", {timeout: 10000});
console.log("take2:", (await p.textContent("#sheet-body")).replace(/\s+/g," ").slice(0,70));
// wipe keeps settings
await p.click("#sheet-x"); await p.click('[data-open="settings"]'); await p.click('[data-seg="theme"] [data-v="light"]');
await p.click("#wipe"); await p.click("#wipe");
console.log("after wipe settings:", await p.evaluate(()=>JSON.parse(localStorage.getItem("tasmee.settings")).theme), "sessions:", await p.evaluate(()=>localStorage.getItem("tasmee.sessions")));
await b.close();
