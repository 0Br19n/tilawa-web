// القيود at run time: the new page's recital from memory (limit of mistakes, long-press ones counted), and the review quiz
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message + " @ " + (e.stack || "").split("\n").slice(1, 4).join(" < ")));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 3, dir: 1, perDay: 1, reps: 1, near: 1, far: 0, memorized: [1, 2], cursor: 4, lastRev: {}, method: "page", test: { new: true, near: "quiz", far: "off", maxNew: 1, maxNear: 0, maxFar: 5, qnNear: 2, qlenNear: 1 }, day: { key, newPages: [3], reps: { 3: 1 }, nearDone: [2], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const pos = (s, a, w, from) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from), end: W(s, a, w) } }] });
const L = { 6: 11, 7: 12, 8: 11, 9: 10, 10: 12, 11: 11, 12: 7, 13: 19, 14: 16, 15: 7, 16: 11 };
const page3 = async () => { for (const a of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) for (let w = 1; w <= L[a]; w++) await pos(2, a, w, [2, 6, 1]); await p.waitForTimeout(900); };
const plan = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
const liveOn = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const sheet = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
const idle = () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 });
const txt = (sel) => p.textContent(sel).then((t) => (t ?? "").replace(/\s+/g, " ").trim());
await sheet();
ok(/تمّت القراءة/.test(await txt(".newcard")), "the card says the reading is done");
ok((await p.locator('[data-tasmee="3"]').count()) === 1 && (await p.locator('[data-quiz="near"]').count()) === 1, "rows: تسميع الجديد and اختبار الجوار, each with its button");
await p.screenshot({ path: "/tmp/t1.png" });
await p.click('[data-tasmee="3"]'); await liveOn(); await p.waitForTimeout(700);
ok(await p.evaluate(() => document.body.classList.contains("blind")), "the mushaf is hidden altogether");
ok(/تسميع صفحة ٣/.test(await txt("#cue")) && /ابدأ من «/.test(await txt("#cue")) && (await p.locator("#live-chip").isHidden()), "the cue says where to begin: " + await txt("#cue"));
await p.screenshot({ path: "/tmp/t2.png" });
await p.evaluate(() => { for (const k of ["2:6:3", "2:7:2"]) window.markOwn(k); });
await page3(); await idle(); await p.waitForTimeout(500);
ok((await p.locator("#ask .exres").count()) === 1 && /لم تجتز/.test(await txt(".ex-v")) && (await p.locator(".ex-errs li").count()) === 2, "the result window: two mistakes, limit one: " + await txt(".ex-v"));
await p.screenshot({ path: "/tmp/t3.png" });
await p.click(".ex-errs [data-x]"); await p.waitForTimeout(150);
ok(/اجتزت/.test(await txt(".ex-v")), "one removed as false: passes");
await p.click('.exres [data-m="1"]'); await p.waitForTimeout(150);
ok(/لم تجتز/.test(await txt(".ex-v")), "one the app missed added: fails again");
await p.click(".exres [data-ok]"); await p.waitForTimeout(700);
let pl = await plan();
ok(!pl.day.tested?.includes(3) && pl.day.mustRead?.includes(3) && pl.day.reps[3] === 1, "not passed: page 3 is to be reviewed, its repetitions kept");
ok(!(await p.evaluate(() => document.body.classList.contains("veiled"))) && (await txt("#sheet-title")) === "ورد الحفظ", "the mushaf is shown again and the wird sheet opens");
await p.click('[data-tasmee="3"]'); await p.waitForTimeout(400);
ok(/راجعت/.test(await txt("#ask")), "asked whether it was reviewed first");
await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(700);
await page3(); await idle(); await p.waitForTimeout(500);
ok(/اجتزت/.test(await txt(".ex-v")), "a clean recital passes");
await p.click(".exres [data-ok]"); await p.waitForTimeout(700);
pl = await plan();
ok(pl.day.tested?.includes(3), "tested = " + JSON.stringify(pl.day.tested));
// the quiz: two questions from page 2, one after the other
await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(800);
for (let qn = 0; qn < 2; qn++) {
  ok(new RegExp(`السؤال ${qn ? "٢" : "١"} من ٢`).test(await txt("#cue")), "cue: " + await txt("#cue"));
  const q = await p.evaluate(() => window.quizNow());
  const ks = q.keys.map((k) => k.split(":").map(Number));
  for (const [s, a, w] of ks) await pos(s, a, w, ks[0]);
  await idle(); await p.waitForTimeout(500);
  if (qn === 0) {
    ok(/انتهيت من السؤال ١ من ٢/.test(await txt("#ask")), "a window says the question is done");
    await p.screenshot({ path: "/tmp/t4.png" });
    await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(800);
  }
}
ok(/انتهى اختبار الجوار/.test(await txt("#ask")) && /اجتزت/.test(await txt(".ex-v")), "the quiz's result window");
await p.click(".exres [data-ok]"); await p.waitForTimeout(700);
pl = await plan();
ok(pl.day.quizOk?.join() === "near", "the quiz is passed");
// by hand: a tap on a page counts one reading; «قرأت … كله مرة» a whole round
await p.evaluate(() => { const x = JSON.parse(localStorage.getItem("tasmee.hifz")); x.near = 2; x.nearReps = 2; x.memorized = [1, 2]; x.day.nearDone = []; x.day.rrep = {}; localStorage.setItem("tasmee.hifz", JSON.stringify(x)); });
await sheet();
await p.click('[data-round="1:near"]'); await p.waitForTimeout(300);
pl = await plan(); ok(pl.day.rrep[1] === 1 && pl.day.rrep[2] === 1 && !pl.day.nearDone.length, "a whole round by hand: 1 of 2 each");
await p.evaluate(() => document.querySelectorAll("details.pbp").forEach((d) => (d.open = true))); await p.click('[data-tick="near:2"]'); await p.waitForTimeout(300);
pl = await plan(); ok(pl.day.nearDone.join() === "2" && pl.day.rrep[1] === 1, "a tap on page 2: its second reading, done");
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
