import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/skip.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1500);
await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(2000);
const sess = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]").map(s => s.mistakes.length).join(","));
const ws = () => p.evaluate(() => localStorage.getItem("tasmee.wscore"));
async function take(how) {
  await p.click("#mic"); await p.waitForTimeout(46000); await p.click("#mic");
  await p.waitForSelector("#sheet:not([hidden])", { timeout: 10000 }); await p.waitForTimeout(800);
  if (how === "keep") await p.click("#keep");
  else await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); });
  await p.waitForTimeout(400);
}
await take("keep"); await take("keep");
console.log("after 2 takes — sessions:", await sess(), "wscore:", await ws());
await take("hide");
console.log("3rd take, app sent to background with result open — sessions:", await sess(), "wscore:", await ws());
await p.click("#sheet-x").catch(() => {});
await p.locator(".w.m").first().click(); await p.waitForTimeout(300); await p.click("#mk-del"); await p.waitForTimeout(400);
console.log("delete the 3rd take's mistake by tapping — sessions:", await sess(), "wscore:", await ws(), "red words:", await p.locator(".w.m").count());
await b.close();
