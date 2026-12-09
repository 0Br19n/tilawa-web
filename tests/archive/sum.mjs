// the result sheet after a real take: pages line, and "راجع أخطاء اليوم" with this take's mistake plus an earlier one today
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/ms_om.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(5000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "1", start: Date.now() - 3600000, ms: 60000, mode: "free", ayahs: [8, 9], mistakes: [{ s: 2, a: 2, w: 3, text: "رَيْبَ", cls: "wrong_word" }] }]));
});
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
await p.click("#mic"); await p.waitForTimeout(+process.argv[2] * 1000);
await p.click("#mic"); await p.waitForTimeout(3000);
const txt = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim().replace(/\s+/g, " ")).join(" | "), sel);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
console.log("title:", await p.evaluate(() => document.getElementById("sheet-title").textContent), "| head:", await txt("#sheet .result-head"));
const meta = await txt("#sheet .meta-line"); console.log("meta:", meta);
ok(/صفح/.test(meta) && /آية/.test(meta), "the line gives pages, ayahs and duration");
const btn = await txt("#today-err"); ok(/راجع أخطاء اليوم \(٢\)/.test(btn), `button: ${btn}`);
await p.click("#today-err"); await p.waitForTimeout(500);
console.log("after button:", await p.evaluate(() => document.getElementById("sheet-title").textContent), "|", await txt("#rv-tab button.on"), "|", await txt("#sheet .list li small"));
ok((await p.locator("#sheet .list li").count()) === 2, "today's list holds the earlier mistake and this take's");
const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).length); ok(saved === 2, `the take was saved when the result sheet closed (${saved} sessions)`);
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
