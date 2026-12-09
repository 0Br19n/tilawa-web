// what the review of 6.52 fixed at run time: recitals from memory with «قراءة فقط» on, the eye button, the saved view,
// a recital cut short, a false mistake taken out of the record, quiz questions inside their pages
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message + " @ " + (e.stack || "").split("\n").slice(1, 4).join(" < ")));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, plain: true })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 3, dir: 1, perDay: 1, reps: 1, near: 1, far: 0, memorized: [1, 2], cursor: 4, lastRev: {}, method: "page", test: { new: true, near: "quiz", far: "off", maxNew: 1, maxNear: 0, maxFar: 5, qnNear: 2, qlenNear: 6 }, day: { key, newPages: [3], reps: { 3: 1 }, nearDone: [2], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const pos = (k, from) => { const [s, a, w] = k.split(":").map(Number); return p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from.split(":").map(Number)), end: W(s, a, w) } }] }); };
const recite = async (keys, upTo = keys.length) => { for (const k of keys.slice(0, upTo)) await pos(k, keys[0]); await p.waitForTimeout(900); };
const liveOn = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const idle = () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 });
const sheet = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")));
const plan = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
const sessions = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]"));
const page3 = await p.evaluate(() => window.pageKeys(3));

await sheet();
await p.click('[data-tasmee="3"]'); await liveOn(); await p.waitForTimeout(700);
ok(await p.evaluate(() => document.body.classList.contains("blind") && !document.body.classList.contains("plain-take")), "«قراءة فقط» is on, yet the recital is judged and the mushaf hidden");
await p.evaluate(() => document.getElementById("veil").click()); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.body.classList.contains("blind")) && /مخفي حتى ينتهي/.test(await p.evaluate(() => document.body.innerText)), "the eye button does not show the mushaf during a recital");
// something saves the settings meanwhile (the repeat button of the player does)
await p.evaluate(() => document.getElementById("pl-rep").click()); await p.waitForTimeout(200);
let sv = await saved();
ok(sv.veil === false && sv.blind === false && sv.repeat === 3, "settings saved during the recital keep the reciter's own view: " + JSON.stringify([sv.veil, sv.blind, sv.repeat]));
await p.waitForTimeout(4200); // (a take shorter than four seconds is not kept in the history)
await p.evaluate(() => { for (const k of ["2:6:3", "2:7:2"]) window.markOwn(k); });
await recite(page3); await idle(); await p.waitForTimeout(600);
ok((await p.locator("#ask .exres").count()) === 1 && /لم تجتز/.test(await txt(".ex-v")) && (await p.locator(".ex-errs li").count()) === 2, "with «قراءة فقط» on the mistakes are counted: " + await txt(".ex-v"));
let ss = await sessions();
ok(ss.length === 1 && ss[0].mistakes.length === 2 && ss[0].kind === "hifz", "the take is in the history with its two mistakes");
await p.click(".ex-errs [data-x]"); await p.waitForTimeout(200);
ss = await sessions();
ok(/اجتزت/.test(await txt(".ex-v")) && ss[0].mistakes.length === 1, "a mistake removed as false leaves the take's record too: " + ss[0].mistakes.length);
await p.click(".exres [data-ok]"); await p.waitForTimeout(600);
ok((await plan()).day.tested?.includes(3), "passed: page 3 is tested");
ok(await p.evaluate(() => !document.body.classList.contains("blind") && !document.body.classList.contains("veiled")), "the mushaf is shown again");
sv = await saved(); ok(sv.veil === false && sv.blind === false, "and nothing of the hidden view was saved");

// the quiz of الجوار (page 2 only, questions of a page and a half): every question stays on page 2
await p.evaluate(() => document.getElementById("ask")?.querySelector('[data-a="no"]')?.click()); await p.waitForTimeout(200);
await sheet();
await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(600);
const page2 = new Set(await p.evaluate(() => window.pageKeys(2)));
let q = await p.evaluate(() => window.quizNow());
ok(q.keys.length > 20 && q.keys.every((k) => page2.has(k)), `question 1 is inside page 2 (${q.keys.length} words, from ${q.keys[0]} to ${q.keys.at(-1)})`);
// stopped by the mic in the middle: said, and not counted
await recite(q.keys, 5);
await p.click("#mic"); await idle(); await p.waitForTimeout(900);
ok(/قبل نهايته، فلم يُحسب/.test(await p.evaluate(() => document.body.innerText)), "a quiz stopped by the mic says it was not counted");
ok(!(await plan()).day.quizOk?.includes("near") && await p.evaluate(() => !document.body.classList.contains("blind")), "nothing passed, the mushaf shown again");
// run again to its end: the last word not reported by the engine, the word before it and then silence end the part
await sheet();
await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(600);
q = await p.evaluate(() => window.quizNow());
await recite(q.keys, q.keys.length - 1);
ok(await p.evaluate(() => document.getElementById("mic").classList.contains("live")), "at the word before the last the take is still on");
await idle(); await p.waitForTimeout(700);
ok((await p.locator("#ask").count()) === 1 && /انتهيت من السؤال ١/.test(await txt("#ask")), "a few seconds of silence there end the question: " + (await txt("#ask")).slice(0, 40));
await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(600);
q = await p.evaluate(() => window.quizNow());
ok(q.i === 1 && q.keys.every((k) => page2.has(k)), "question 2 is inside page 2 too");
await recite(q.keys); await idle(); await p.waitForTimeout(700);
ok((await p.locator("#ask .exres").count()) === 1 && /اجتزت/.test(await txt(".ex-v")), "the quiz's result: passed");
await p.click(".exres [data-ok]"); await p.waitForTimeout(600);
ok((await plan()).day.quizOk?.includes("near"), "اختبار الجوار is passed");
ss = await sessions();
ok(ss.every((x) => x.kind === "hifz"), "the quiz's takes are the wird's in the history: " + ss.map((x) => x.kind).join());
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
