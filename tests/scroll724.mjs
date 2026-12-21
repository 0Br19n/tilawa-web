// 7.24: on an enlarged page, removing a mistake (long press) keeps the place one was reading at (marking already did)
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
for (const heat of [false, true]) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript((heat) => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.page", "50"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, fontScale: 1.6, mushaf: "app", heat })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); }, heat);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  const body = `[...document.querySelectorAll(".pg-body.scroll")].find((x) => x.getBoundingClientRect().left >= -5 && x.getBoundingClientRect().left < 50)`;
  const k = await p.evaluate(`(() => { const b = ${body}; const ws = [...b.querySelectorAll(".w")]; return ws[Math.floor(ws.length * 0.7)].dataset.k; })()`);
  await p.evaluate((k) => window.markOwn(k), k); await p.waitForTimeout(400);
  const y0 = await p.evaluate(`(() => { const b = ${body}; b.querySelector('.w[data-k="${k}"]').scrollIntoView({ block: "center" }); return b.scrollTop; })()`);
  await p.waitForTimeout(200);
  const r = await p.evaluate((k) => { const e = [...document.querySelectorAll(`.pg-body.scroll .w[data-k="${k}"]`)].find((x) => x.getBoundingClientRect().left >= -5 && x.getBoundingClientRect().left < 400).getBoundingClientRect(); return [r0(e), 0]; function r0(q) { return [q.left + q.width / 2, q.top + q.height / 2]; } }, k);
  await p.mouse.move(r[0][0], r[0][1]); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up();
  await p.waitForTimeout(900);
  const [y1, still] = await p.evaluate(`(() => { const b = ${body}; return [b.scrollTop, !!b.querySelector('.w.m[data-k="${k}"]')]; })()`);
  ok(y0 > 100 && !still && Math.abs(y1 - y0) < 4, `${heat ? "with" : "without"} the colours: scrolled to ${y0}, the mistake removed, still at ${y1}`);
  await p.close();
}
// while reciting on an enlarged page: it follows the word read, until the reciter touches the page
{
  const b2 = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
  const p = await b2.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(() => {
    const W = window.Worker; window.__w = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.page", "50"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, fontScale: 1.6, mushaf: "app" })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); });
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
  const body = `[...document.querySelectorAll(".pg-body.scroll")].find((x) => x.getBoundingClientRect().left >= -5 && x.getBoundingClientRect().left < 50)`;
  const keys = await p.evaluate(`[...(${body}).querySelectorAll(".w")].map((e) => e.dataset.k)`);
  let t = 1000; const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
  const pos = (k) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] });
  const top = () => p.evaluate(`(${body}).scrollTop`);
  for (const k of keys.slice(0, Math.floor(keys.length * 0.6))) await pos(k);
  await p.waitForTimeout(900);
  const y0 = await top();
  ok(y0 > 100, "the enlarged page follows the reading: scrolled to " + y0);
  // (a finger kept on the page for a moment; a short tap no longer holds the follow back: touch727)
  await p.mouse.move(200, 400); await p.mouse.down(); await p.waitForTimeout(430); await p.mouse.up(); await p.waitForTimeout(300);
  const y1 = await top();
  for (const k of keys.slice(Math.floor(keys.length * 0.6), Math.floor(keys.length * 0.9))) await pos(k);
  await p.waitForTimeout(900);
  const y2 = await top();
  ok(Math.abs(y2 - y1) < 4, `touched: the reading goes on and the page stays for a while (${y1} → ${y2})`);
  await p.waitForTimeout(4300);
  for (const k of keys.slice(Math.floor(keys.length * 0.9))) await pos(k);
  await p.waitForTimeout(900);
  const y3 = await top();
  ok(y3 > y2 + 20, `a few seconds after the finger is lifted it follows the reading again (${y2} → ${y3})`);
  await b2.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
