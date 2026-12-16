// 7.13: «أخفِ المصحف / أظهر المصحف» while reciting with the ayahs hidden (opposite «افتح عليّ»), and a line's last
// word on a page-font page is not cut at the edge. node vmode712.mjs
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const p = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 }); const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1)?.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.page", "507");
  localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "dark", mushaf: "app", veil: true }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(4000);
ok(await p.evaluate(() => document.getElementById("vmode").hidden === !document.body.classList.contains("veiled")), "before reciting: shown only while the ayahs are hidden");
// the edge: no word's ink is cut (the body's clip reaches into the margin)
ok(await p.evaluate(() => { const s = [...document.querySelectorAll(".slide")].find((x) => x.querySelector('.w[data-k^="47:3:"]')); const body = s.querySelector(".pg-body").getBoundingClientRect(), txt = s.querySelector(".txt").getBoundingClientRect(); return txt.left - body.left >= 8 && body.right - txt.right >= 8; }), "the page's clip is 8px or more outside the text on both sides");
await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
for (let w = 1; w <= 5; w++) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(47, 1, w), span: { start: W(47, 1, 1), end: W(47, 1, w) } }], location: W(47, 1, w) }); await p.waitForTimeout(120); }
await p.waitForTimeout(500);
ok(await p.evaluate(() => !document.getElementById("vmode").hidden && document.getElementById("vmode").textContent.trim() === "بلا مصحف" && !document.getElementById("hint").hidden), "while reciting hidden: «بلا مصحف» is shown with «افتح عليّ»");
const pos = await p.evaluate(() => { const v = document.getElementById("vmode").getBoundingClientRect(), h = document.getElementById("hint").getBoundingClientRect(); return [Math.round(v.right), Math.round(h.left), Math.round(v.top - h.top)]; });
ok(pos[0] > 300 && pos[1] < 60 && pos[2] === 0, "it is on the right, level with «افتح عليّ» on the left " + pos);
const sz = await p.evaluate(() => ["vmode", "hint"].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
ok(sz[0][0] === sz[1][0] && sz[0][1] === sz[1][1], "the two buttons are one size " + JSON.stringify(sz));
await p.screenshot({ path: "/tmp/vm-veil.png" });
await p.click("#vmode"); await p.waitForTimeout(600);
ok(await p.evaluate(() => document.body.classList.contains("blind") && !document.getElementById("blind").hidden && document.getElementById("mic").classList.contains("live") && document.getElementById("vmode").textContent.trim() === "بالمصحف"), "a tap: no mushaf, still reciting, and the button says «بالمصحف»");
ok(await p.evaluate(() => document.querySelectorAll('#bl-text .bw').length >= 3), "the words already recited are there");
const sz2 = await p.evaluate(() => ["vmode", "hint"].map((i) => Math.round(document.getElementById(i).getBoundingClientRect().width)));
ok(sz2[0] === sz2[1], "and still one size when it says «بالمصحف» " + sz2);
await p.screenshot({ path: "/tmp/vm-blind.png" });
await p.click("#vmode"); await p.waitForTimeout(600);
ok(await p.evaluate(() => !document.body.classList.contains("blind") && document.body.classList.contains("veiled") && document.getElementById("mic").classList.contains("live")), "a second tap: the page again with its ayahs hidden, still reciting");
await p.click("#mic"); await p.waitForTimeout(1500);
await p.evaluate(() => document.getElementById("sheet-x")?.click());
ok(await p.evaluate(() => !document.getElementById("vmode").hidden), "still there when the take ends (the ayahs are still hidden)");
ok(errs.length === 0, "no page errors " + errs.join(" | "));
// 7.22: the same button is there before a take too (no choice at the top any more)
{ const q = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await q.addInitScript(() => { localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); });
  await q.goto("http://127.0.0.1:8766/"); await q.waitForTimeout(2500);
  ok(await q.evaluate(() => document.getElementById("vmode").hidden), "ayahs shown: no button");
  await q.click("#veil"); await q.waitForTimeout(700);
  ok(await q.evaluate(() => !document.getElementById("vmode").hidden && getComputedStyle(document.getElementById("veil-seg")).display === "none" && getComputedStyle(document.getElementById("w-surah")).visibility !== "hidden"), "ayahs hidden, not reciting: the button is below already, nothing at the top, the surah's name stays");
  await q.click("#vmode"); await q.waitForTimeout(700);
  ok(await q.evaluate(() => document.body.classList.contains("blind") && document.getElementById("vmode").textContent.trim() === "بالمصحف"), "a tap: no mushaf");
  await q.screenshot({ path: "/tmp/vm-idle.png" }); await q.close(); }
await b.close();
console.log(fails ? fails + " FAILED" : "all passed");
