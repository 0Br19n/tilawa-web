// older versions kept a copy of the models in the browser's cache: the Android app frees it once; the web version keeps it
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
for (const app of [true, false]) {
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto("http://127.0.0.1:8777/icon.svg");
  await p.evaluate(async () => { await (await caches.open("tilawa-models")).put("https://tilawa.models/x", new Response(new Uint8Array(1000))); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); });
  if (app) await p.addInitScript(() => { window.Shell = { setReminders() {}, takeOpen: () => "", night: () => true, theme() {} }; });
  await p.goto("http://127.0.0.1:8777/"); await p.waitForTimeout(7000);
  const keys = await p.evaluate(async () => (await caches.has("tilawa-models")) ? (await (await caches.open("tilawa-models")).keys()).map((r) => new URL(r.url).pathname) : []);
  const n = keys.length;
  ok(app ? n === 0 : keys.includes("/x"), app ? "the app frees the old copy: " + n : "the web version keeps its cache: " + keys.join(" "));
  if (app) ok((await p.evaluate(() => localStorage.getItem("tasmee.modelCacheFreed"))) === "1", "and only once");
  await ctx.close();
}
console.log(fails ? fails + " FAILED" : "all passed");
await b.close();
