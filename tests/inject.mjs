// engine events sent by hand (the microphone hears silence): what the page does with each
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
});
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const said = () => p.evaluate(() => [...document.querySelectorAll("#pager .w.said")].map((e) => e.dataset.k));
const cls = (k) => p.evaluate((k) => document.querySelector(`#pager .w[data-k="${k}"]`)?.className ?? "(not on screen)", k);
const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
let t = 1000;
const pos = (state, s, a, w, from, more = {}) => p.evaluate((e) => window.inj(e), { type: "position", state, timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: from ? W(...from) : W(s, a, w), end: W(s, a, w) } }], ...more });
const chk = (state, cls, s, a, w, more = {}) => p.evaluate((e) => window.inj(e), { type: "checker", id: `c-${s}-${a}-${w}-${cls}`, state, errorClass: cls, location: W(s, a, w), timeMs: (t += 100), ...more });
const startMic = async () => { await p.click("#mic"); await p.waitForFunction(() => /ابدأ التلاوة|يبحث|فقد/.test(document.getElementById("live-txt").textContent), null, { timeout: 60000 }); };
const stopMic = async () => { await p.click("#mic"); await p.waitForTimeout(2500); };

// ---- 1. a guess on the open page (the Fatiha), then the first lock on the last page ----
await startMic();
await pos("ambiguous", 1, 7, 3); await pos("ambiguous", 1, 7, 4); await p.waitForTimeout(800); // (the last word shows once the voice stops, 7.60)
const g = await said();
ok(g.includes("1:7:3") && g.includes("1:7:4"), `the guess on the open page is shown: ${g.join(" ")}`);
await pos("locked", 112, 3, 2, [112, 3, 1]); await pos("locked", 112, 4, 1, [112, 3, 1]); await p.waitForTimeout(5000);
const a = await said();
ok(!a.some((k) => k.startsWith("1:")) && a.includes("112:3:2"), `after the lock elsewhere the guess is taken back: ${a.join(" ")}`);
await stopMic();
const s1 = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") || "[]").at(-1));
ok(s1 && !s1.ayahs.includes(7) && s1.ayahs.length === 2, `the saved take holds only what was read: ayah ids ${JSON.stringify(s1?.ayahs)}`);

// ---- 2. a guess that was right: the lock comes in the same place, nothing is taken back ----
await p.evaluate(() => document.getElementById("sheet-x")?.click());
await startMic();
const pg = await p.evaluate(() => +document.querySelector("#pager .w").dataset.k.split(":")[0]);
await pos("ambiguous", 112, 1, 2); await pos("locked", 112, 1, 3, [112, 1, 1]); await pos("locked", 112, 1, 4, [112, 1, 1]); await p.waitForTimeout(800);
const c = await said();
ok(["112:1:1", "112:1:2", "112:1:3", "112:1:4"].every((k) => c.includes(k)), `a right guess stays (page of surah ${pg}): ${c.join(" ")}`);

// ---- 3. engine 2.1: words withdrawn go dark again, and a word still owed is shown, then cleared or confirmed ----
await pos("locked", 112, 2, 1, [112, 1, 1]); await pos("locked", 112, 2, 2, [112, 1, 1]); await p.waitForTimeout(200);
// (as the engine sends it: on the locked event that first shows the run the reader moved to, which does not cover them)
await pos("locked", 112, 4, 2, [112, 4, 1], { withdrawn: [W(112, 2, 1), W(112, 2, 2)] }); await p.waitForTimeout(200);
const d = await said();
ok(!d.includes("112:2:1") && !d.includes("112:2:2") && d.includes("112:1:4") && d.includes("112:4:1") && d.includes("112:4:2") && !d.includes("112:3:1"), `withdrawn words go dark, the place moved to shows, nothing in between is filled: ${d.join(" ")}`);
ok(!(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), "and the move the engine made itself is not taken for the reciter's jump (no stop)");
await pos("locked", 112, 4, 3, [112, 4, 1]); await pos("locked", 112, 4, 4, [112, 4, 1]); await p.waitForTimeout(800);
ok((await said()).includes("112:4:4"), "the follow goes on from the new place");
await chk("suspected", "omitted_word", 113, 1, 2, { due: true }); await p.waitForTimeout(150);
ok(/\bdue\b/.test(await cls("113:1:2")), `a word still owed is shown: "${await cls("113:1:2")}"`);
await chk("resolved", "omitted_word", 113, 1, 2); await p.waitForTimeout(150);
ok(!/\bdue\b/.test(await cls("113:1:2")), `and taken down when the engine resolves it: "${await cls("113:1:2")}"`);
await chk("suspected", "omitted_word", 113, 1, 3, { due: true }); await chk("confirmed", "omitted_word", 113, 1, 3); await p.waitForTimeout(200);
const k3 = await cls("113:1:3");
ok(!/\bdue\b/.test(k3) && /omitted_word/.test(k3), `a confirmed one becomes a mistake, not both: "${k3}"`);
await chk("suspected", "omitted_word", 113, 1, 4, { due: true }); await chk("uncertain", "omitted_word", 113, 1, 4); await p.waitForTimeout(150);
ok(!/\bdue\b/.test(await cls("113:1:4")), "an uncertain one is taken down too");
await chk("suspected", "omitted_word", 113, 2, 1); await p.waitForTimeout(150);
ok(!/\bdue\b/.test(await cls("113:2:1")), "a suspicion without `due` shows nothing");
await stopMic();
ok((await p.evaluate(() => document.querySelectorAll("#pager .w.due").length)) === 0, "nothing owed is left on the page after the take");
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
