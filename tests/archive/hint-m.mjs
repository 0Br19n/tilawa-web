import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/skip.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1000);
await p.evaluate(() => { localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ veil: true })); });
await p.reload(); await p.waitForTimeout(2500);
await p.click("#mic"); await p.waitForTimeout(12000);
await p.click("#hint"); await p.waitForTimeout(300);
console.log("live count after الفتح:", await p.textContent("#live-count"));
await p.waitForTimeout(32000); await p.click("#mic");
await p.waitForSelector("#sheet:not([hidden])"); await p.waitForTimeout(600);
console.log("summary:", (await p.locator("#sheet-body .row small").allTextContents()).join(" | "));
await p.click("#keep"); await p.waitForTimeout(300);
// go back to page 1 and mark a word myself
await p.evaluate(() => { const el = document.getElementById("pager"); el.scrollTo({ left: 0 }); }); await p.waitForTimeout(800);
await p.locator('.slide[data-p="1"] .w[data-k="1:2:2"]').click(); await p.waitForTimeout(300);
await p.click("#a-err"); await p.waitForTimeout(300);
console.log("marked:", await p.locator('.w.manual').count(), "| last session mistakes:", await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).at(-1).mistakes.map(m => m.cls + "@" + m.a + ":" + m.w).join(",")), "| wscore:", await p.evaluate(() => localStorage.getItem("tasmee.wscore")));
// and take it back
await p.locator('.slide[data-p="1"] .w[data-k="1:2:2"]').click(); await p.waitForTimeout(300); await p.click("#mk-del"); await p.waitForTimeout(300);
console.log("after delete:", await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).at(-1).mistakes.map(m => m.cls).join(",")), await p.evaluate(() => localStorage.getItem("tasmee.wscore")));
await b.close();
