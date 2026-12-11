// the quiz asks like an examiner: a unique opening, no surah, no stated end; finished questions are kept
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: false, near: "quiz", far: "off", maxNew: 1, maxNear: -1, maxFar: 5, qnNear: 3, qlenNear: 1 }, day: { key, newPages: [540], reps: {}, nearDone: [531, 532, 533], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const pr = (s, a) => p.evaluate(([s, a]) => window.quizPromptOf(s, a), [s, a]);
for (const [s, a] of [[1, 2], [55, 13], [55, 16], [2, 1], [3, 1], [2, 5], [77, 15], [26, 9], [26, 68], [45, 1], [46, 1], [40, 1], [55, 1], [112, 1], [54, 17], [2, 255]]) { const x = await pr(s, a); console.log(`  ${s}:${a} →`, x.ctx ? `[بعد: ${x.ctx}] ` : "", x.say); }
const a = await pr(55, 13), c = await pr(55, 16), d = await pr(2, 1), e = await pr(3, 1), f = await pr(26, 9), g = await pr(26, 68);
ok(a.ctx && c.ctx && a.ctx !== c.ctx, "فبأي آلاء: given with the ayah before it, different each time");
ok(!d.ctx && d.say !== e.say && d.say.includes("۝"), "الٓمٓ at the head of a surah: told apart by what follows");
ok(f.ctx && g.ctx && f.ctx !== g.ctx, "a repeated pair in الشعراء: more of what comes before, until it differs");
ok(!(await pr(2, 255)).ctx && (await pr(2, 255)).say.endsWith("…"), "an ordinary ayah: only its opening words");
// the quiz itself
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const recite = async (keys) => { for (const k of keys) { const [s, a, w] = k.split(":").map(Number); await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...keys[0].split(":").map(Number)), end: W(s, a, w) } }] }); } await p.waitForTimeout(700); };
const liveOn = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const idle = () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 });
const sheet = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const SUR = /الرحمن|الرَّحمَن|القمر|القَمَر|الواقعة|الوَاقِعَة|آية [٠-٩]/;
await sheet(); await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(600);
let q = await p.evaluate(() => window.quizNow()); const q1 = q.keys.join();
let cue = await txt("#cue");
ok(/السؤال ١ من ٣/.test(cue) && /ابدأ من «/.test(cue) && !SUR.test(cue) && !/إلى آخر/.test(cue), "the question: no surah, no end: " + cue.slice(0, 110));
ok(await p.evaluate(() => getComputedStyle(document.getElementById("w-surah")).visibility === "hidden"), "the surah's name at the top is hidden");
// 7.21: a message appearing does not take the question away, nor cover it
const cueBox = () => p.evaluate(() => { const c = document.getElementById("cue"), r = c.getBoundingClientRect(), tt = document.getElementById("toast").getBoundingClientRect(); return { shown: getComputedStyle(c).display !== "none" && r.height > 20, top: Math.round(r.top), toastBottom: Math.round(tt.bottom), toasting: document.body.classList.contains("toasting") }; });
const c0 = await cueBox();
await p.evaluate(() => { const d = document.createElement("div"); d.className = "t"; d.id = "t-test"; d.innerHTML = "رسالة تجريبية<br><small>سطر ثانٍ</small>"; document.getElementById("toast").appendChild(d); }); await p.waitForTimeout(300);
const c1 = await cueBox();
ok(c0.shown && c1.toasting && c1.shown && c1.top - c0.top < 30 && c1.toastBottom < c1.top, `a two-line message shows: the question stays, just under it (question top ${c0.top} → ${c1.top}, message bottom ${c1.toastBottom})`);
await p.evaluate(() => { document.getElementById("t-test").innerHTML = "رسالة قصيرة"; }); await p.evaluate(() => { const d = document.getElementById("t-test"); d.remove(); document.getElementById("toast").appendChild(d); }); await p.waitForTimeout(300);
await p.screenshot({ path: "/tmp/cue_toast.png", clip: { x: 0, y: 0, width: 390, height: 330 } });
const c2 = await cueBox(); ok(c2.shown && c2.top === c0.top && c2.toastBottom < c2.top, `a one-line message: the question does not move (${c2.top}, message bottom ${c2.toastBottom})`);
await p.evaluate(() => document.getElementById("t-test").remove()); await p.waitForTimeout(300);
ok((await cueBox()).top === c0.top, "the message gone: the question back in its place");
await recite(q.keys.slice(0, 8));
ok(!SUR.test(await txt("#live-chip")) && !SUR.test(await txt("#bl-where")), "the place is not named while reciting: " + (await txt("#bl-where")));
await recite(q.keys.slice(8)); await idle(); await p.waitForTimeout(700);
ok(/حسبك/.test(await txt("#ask")), "at the end: «حسبك»: " + (await txt("#ask")).slice(0, 40));
await p.click('#ask [data-a="no"]'); await p.waitForTimeout(500);
ok(/ما أنهيته محفوظ/.test(await p.evaluate(() => document.body.innerText)), "stopped after question 1: said to be kept");
ok(await p.evaluate(() => getComputedStyle(document.getElementById("w-surah")).visibility !== "hidden"), "the surah's name is back");
// later (the app even reopened): it goes on from question 2
await p.reload(); await p.waitForTimeout(2500);
await sheet(); await p.click('[data-quiz="near"]'); await p.waitForTimeout(500);
ok(/اختبار لم يكتمل/.test(await txt("#ask")) && /السؤال ٢ من ٣/.test(await txt("#ask")), "a quiz left midway: asked whether to go on or start anew: " + (await txt("#ask")).slice(0, 90));
await p.click('#ask [data-a="no"]'); await liveOn(); await p.waitForTimeout(600);
q = await p.evaluate(() => window.quizNow());
ok(q.i === 1 && /السؤال ٢ من ٣/.test(await txt("#cue")), "goes on from question 2: " + (await txt("#cue")).slice(0, 40));
await recite(q.keys.slice(0, 5)); await p.click("#mic"); await idle();
// (the take is closed a moment after the mic goes idle, sooner or later by how busy the machine is: wait for its word)
ok(await p.waitForFunction(() => /ما أنهيته من الأسئلة محفوظ/.test(document.body.innerText), null, { timeout: 10000 }).then(() => true, () => false), "stopped by the mic in question 2: question 1 still kept");
await sheet(); await p.click('[data-quiz="near"]'); await p.waitForTimeout(500); await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(600);
q = await p.evaluate(() => window.quizNow()); ok(q.i === 0 && /السؤال ١ من ٣/.test(await txt("#cue")), "«اختبار جديد»: the old run dropped, from question 1");
for (let n = 0; n < 2; n++) { await recite(q.keys); await idle(); await p.waitForTimeout(700); await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(600); q = await p.evaluate(() => window.quizNow()); }
ok(q.i === 2, "on to its third question");
await recite(q.keys); await idle(); await p.waitForTimeout(700);
ok(/حسبك · انتهى اختبار الجوار/.test(await txt(".exres")) && /اجتزت/.test(await txt(".ex-v")), "the end: «حسبك», passed");
await p.click(".exres [data-ok]"); await p.waitForTimeout(600);
ok((await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.quizOk))?.includes("near") && (await p.evaluate(() => localStorage.getItem("tasmee.quizrun"))) === null, "passed, and nothing kept of the run");
// 7.20: once passed, it can be taken again to try oneself, and the day's pass stands whatever comes of it
const hz = () => p.evaluate(() => { const h = JSON.parse(localStorage.getItem("tasmee.hifz")); return JSON.stringify([h.day.quizOk, h.mustRead ?? [], h.day.nearDone]); });
await sheet(); const before = await hz();
ok(await p.evaluate(() => { const b = document.querySelector('[data-quiz="near"]'); return !!b && b.dataset.again === "1" && /أعد/.test(b.textContent) && /اجتزته ✓/.test(b.closest(".set").textContent); }), "after passing: the row says passed, with «أعد»");
await p.screenshot({ path: "/tmp/requiz.png" });
await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(600);
q = await p.evaluate(() => window.quizNow());
ok(/تجربة/.test(await txt("#cue")) && /السؤال ١ من ٣/.test(await txt("#cue")) && q.i === 0, "the retake: a trial, from question 1: " + (await txt("#cue")).slice(0, 60));
await recite(q.keys.slice(0, 4)); await p.click("#mic"); await idle();
await p.waitForFunction(() => /أُوقف/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(300);
ok(await hz() === before && (await p.evaluate(() => localStorage.getItem("tasmee.quizrun"))) === null, "left midway: nothing kept of it, the pass as it was");
await sheet(); await p.click('[data-quiz="near"]'); await p.waitForTimeout(500);
ok(!/اختبار لم يكتمل/.test(await p.evaluate(() => document.getElementById("ask")?.hidden === false ? document.getElementById("ask").textContent : "")), "again: starts fresh, no «لم يكتمل»");
await liveOn(); await p.waitForTimeout(600); q = await p.evaluate(() => window.quizNow());
// a retake with mistakes over the limit: said so, and nothing of the day changes
await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(...q.keys[0].split(":").map(Number)), span: { start: W(...q.keys[0].split(":").map(Number)), end: W(...q.keys[0].split(":").map(Number)) } }] });
for (let n = 0; n < 3; n++) { await recite(q.keys); await idle(); await p.waitForTimeout(700); if (n < 2) { await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(600); q = await p.evaluate(() => window.quizNow()); } }
ok(/اجتزت/.test(await txt(".ex-v")), "the retake to its end: " + (await txt(".ex-v")).slice(0, 40));
await p.click(".exres [data-ok]"); await p.waitForTimeout(600);
ok(await hz() === before && /اجتزت التجربة/.test(await p.evaluate(() => document.body.innerText)), "after it: «اجتزت التجربة», the day unchanged");
// 7.20: hiding the page is one cross-fade; the state is there at once and nothing is left behind
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(500);
const was = await p.evaluate(() => document.body.classList.contains("veiled"));
await p.click("#veil"); await p.waitForTimeout(150);
ok(await p.evaluate((w) => document.body.classList.contains("veiled") !== w, was), "«إخفاء»: the page's state changes at once");
await p.waitForTimeout(700);
ok(await p.evaluate(() => !document.body.classList.contains("veil-x") && typeof document.startViewTransition === "function"), "and the cross-fade is over, nothing left of it");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
