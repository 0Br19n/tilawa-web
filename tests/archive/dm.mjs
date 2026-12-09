import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/skip.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("pageerror:", e.message));
p.setDefaultTimeout(8000);
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1500);
await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(2000);
await p.screenshot({ path: "dm0.png" });
// take 1: dismiss the mistake in the summary, then save
await p.click("#mic"); await p.waitForTimeout(46000); await p.click("#mic");
await p.waitForSelector("#sheet:not([hidden])", { timeout: 10000 }); await p.waitForTimeout(800);
await p.screenshot({ path: "dm1.png" });
const n1 = await p.locator("[data-dismiss]").count();
await p.click("[data-dismiss]"); await p.waitForTimeout(400);
console.log("mistakes in summary before/after ✕:", n1, await p.locator("[data-dismiss]").count());
await p.click("#keep"); await p.waitForTimeout(400);
console.log("saved session mistakes:", await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions"))[0].mistakes.length), "| marks on page:", await p.locator(".w.m").count(), "| wscore:", await p.evaluate(() => localStorage.getItem("tasmee.wscore")));
// take 2: keep the mistake, then remove it by tapping the red word
await p.click("#mic"); await p.waitForTimeout(46000); await p.click("#mic");
await p.waitForSelector("#sheet:not([hidden])"); await p.waitForTimeout(800); await p.click("#keep"); await p.waitForTimeout(400);
console.log("after take 2 — marks:", await p.locator(".w.m").count(), "sessions w/ mistakes:", await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).map(s => s.mistakes.length).join(",")));
await p.locator(".w.m").first().click(); await p.waitForTimeout(400); await p.screenshot({ path: "dm2.png" });
await p.click("#mk-del"); await p.waitForTimeout(400);
console.log("after tap-delete — marks:", await p.locator(".w.m").count(), "sessions w/ mistakes:", await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).map(s => s.mistakes.length).join(",")), "wscore:", await p.evaluate(() => localStorage.getItem("tasmee.wscore")));
// dock + top
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); console.log("dock hub opens:", await p.textContent("#sheet-title")); await p.click("#sheet-x");
await p.click('#where'); await p.waitForTimeout(300); console.log("top index opens:", await p.textContent("#sheet-title")); await p.click("#sheet-x");
await p.screenshot({ path: "dm3.png" });
await b.close();
