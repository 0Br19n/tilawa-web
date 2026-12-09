// the widget's rows as the app sends them, and a tap on each starting its part
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
async function open(go) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((go) => {
    window.__rem = []; let open = go;
    window.Shell = { night: () => true, theme() {}, setReminders: (j) => window.__rem.push(JSON.parse(j)), takeOpen: () => { const o = open; open = ""; return o; }, takeDone: () => { const o = window.__done || ""; window.__done = ""; return o; } };
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 10, dir: 1, perDay: 1, reps: 3, near: 2, far: 3, memorized: [1, 2, 3, 4, 5, 6, 7, 8, 9], cursor: 11, lastRev: {}, method: "page", test: { new: true, near: "tasmee", far: "quiz", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [10], reps: { 10: 1 }, nearDone: [8, 9], farPages: [1, 2, 3], farDone: [] } }));
    localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 0, rounds: 0, day: { key, pages: [4, 5], reps: { 4: 1, 5: 1 } } }));
    localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, pos: 41, dayKey: key, dayStart: 30, done: 0, startedAt: Date.now() }));
  }, go);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3000);
  return p;
}
const st = (q) => q.evaluate(() => ({ h: JSON.parse(localStorage.getItem("tasmee.hifz")), t: JSON.parse(localStorage.getItem("tasmee.thabit")), k: JSON.parse(localStorage.getItem("tasmee.khatm")), rows: window.__rem.at(-1)?.rows, sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent, live: document.getElementById("mic").classList.contains("live") }));
for (const [g, test, msg] of [
  ["done:new", (s) => s.h.day.reps[10] === 3 && !s.h.day.tested?.includes(10) && !s.rows[0].done && s.rows[0].a === "سمّع" && s.rows[0].x === false, "«أتممت» الجديد: its three readings only, its تسميع still owed"],
  ["done:far", (s) => s.h.day.farDone.length === 3 && !s.h.day.quizOk?.includes("far") && !s.rows[2].done && s.rows[2].a === "اختبار" && s.rows[2].x === false, "«أتممت» المراجعة: read, its quiz still owed"],
  ["done:khatm", (s) => s.k.pos === 50 && s.rows[4].done, "«أتممت» الختمة: the day's pages counted (41 → 50)"],
]) {
  const q = await open(g); await q.waitForTimeout(1200);
  const pre = await st(q);
  if (!/أتممت .*؟/.test(await q.textContent("#ask"))) { fails++; console.log("FAIL: no confirmation for", g); }
  if (JSON.stringify(pre.h.day) !== JSON.stringify((await st(q)).h.day) || (g === "done:far" && pre.h.day.farDone.length)) { fails++; console.log("FAIL: counted before the answer"); }
  await q.click('#ask [data-a="yes"]'); await q.waitForTimeout(600);
  const s = await st(q);
  ok(test(s) && !s.live && s.sheet === "الأوراد" && /حُسب.*(منتهياً اليوم|قراءة)/.test(await q.evaluate(() => document.body.innerText)), msg);
  if (g === "done:far") {
    await q.click(".undo"); await q.waitForTimeout(500);
    const u = await st(q);
    ok(u.h.day.farDone.length === 0 && !u.h.day.quizOk?.includes("far") && !u.rows[2].done, "«تراجع» puts it back");
  }
  await q.context().close();
}
{ // الجوار is read already and only its تسميع is left: the widget's «أتممت» counts nothing of it
  const q = await open("done:near"); await q.waitForTimeout(1200);
  const s = await st(q);
  ok(!(await q.evaluate(() => { const a = document.getElementById("ask"); return a && !a.hidden && a.textContent.includes("أتممت"); })) && !s.h.day.tested?.includes(8) && !s.rows[1].done && s.rows[1].x === false && /قراءة الجوار منتهية/.test(await q.evaluate(() => document.body.innerText)), "«أتممت» on a part already read: nothing counted, its تسميع stays");
  await q.context().close();
}
{ // the khatma: a page counted by hand is taken back, down to the start of today's reading
  const q = await open(""); await q.waitForTimeout(500);
  await q.click('[data-open="hifzhub"]'); await q.waitForTimeout(400); await q.click('[data-f="khatm"]'); await q.waitForTimeout(500);
  await q.click("#kh-mark"); await q.waitForTimeout(400); await q.click("#kh-mark"); await q.waitForTimeout(400);
  let s = await st(q); const up = s.k.pos;
  await q.click("#kh-back"); await q.waitForTimeout(300); await q.click("#kh-back"); await q.waitForTimeout(300); await q.click("#kh-back"); await q.waitForTimeout(300);
  s = await st(q);
  ok(up === 43 && s.k.pos === 40 && /١٠ من ٢٠/.test(await q.textContent("#sheet")), "«تراجع عن صفحة»: 43 → 40, the day's count follows");
  await q.evaluate(() => { const k = JSON.parse(localStorage.getItem("tasmee.khatm")); k.pos = k.dayStart; localStorage.setItem("tasmee.khatm", JSON.stringify(k)); });
  await q.click("#kh-edit"); await q.waitForTimeout(300); await q.click("#sheet-back").catch(() => {}); await q.waitForTimeout(400);
  ok(await q.$eval("#kh-back", (b) => b.disabled), "nothing read today: «−» is off");
  await q.context().close();
}
{ // counted on the home screen: the app says beforehand what each row becomes, and counts it when it next runs
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const q = await open(""); await q.waitForTimeout(500);
  ok(!(await st(q)).rows[2].r, "while the app is open the rows carry no «after» (it is worked out only when the app is left)");
  await q.evaluate(() => window.onAppHide()); await q.waitForTimeout(200);
  let s = await st(q);
  const far = s.rows[2], nw = s.rows[0], kh = s.rows[4], info = await q.evaluate(() => window.__rem.at(-1).info);
  ok(far.x && far.r && far.r.a === "اختبار" && far.r.done === false && far.dd === 3 && far.k === "hifz", "المراجعة: after its reading the row says «اختبار», three more on the bar · " + JSON.stringify([far.r, far.dd]));
  ok(nw.r && nw.r.a === "سمّع" && nw.dd === 2 && kh.r && kh.r.done === true && kh.dd === 9 && kh.k === "khatm" && !s.rows[1].r, "الجديد and الختمة too; nothing for a part already read · " + JSON.stringify([nw.r, nw.dd, kh.r, kh.dd]));
  ok(s.h.day.farDone.length === 0 && s.h.day.reps[10] === 1 && s.k.pos === 41, "working it out counted nothing in the records");
  // the widget counted المراجعة and الختمة while the app was in the background
  await q.evaluate((key) => { window.__done = `far@${key},khatm@${key},near@2020-1-1`; window.onWidgetDone(); }, key); await q.waitForTimeout(500);
  s = await st(q);
  const info2 = await q.evaluate(() => window.__rem.at(-1).info);
  ok(s.h.day.farDone.length === 3 && !s.h.day.quizOk?.includes("far") && s.k.pos === 50 && s.rows[2].a === "اختبار" && s.rows[4].done && info2.hifz.d === info.hifz.d + far.dd && info2.khatm.d === info.khatm.d + kh.dd, "the app counted them when it came back, as the widget had shown (and not another day's)");
  await q.evaluate(() => window.onWidgetDone()); await q.waitForTimeout(300);
  ok((await st(q)).k.pos === 50, "taken once only");
  await q.context().close();
}
{ // a tap from another day's widget counts nothing; a tap stamped with today does; previewing tomorrow saves nothing
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  let q = await open("done:far@2020-1-1"); await q.waitForTimeout(1200);
  let s = await st(q);
  ok(s.h.day.farDone.length === 0 && /لم يُحسب شيء/.test(await q.evaluate(() => document.body.innerText)), "«أتممت» from a widget of another day counts nothing");
  ok(s.h.day.key === key && s.h.day.newPages.join() === "10" && s.t.day.key === key && s.k.dayKey === key, "working out tomorrow's rows left today's wirds as they are");
  await q.context().close();
  q = await open("done:far@" + key); await q.waitForTimeout(1200);
  await q.click('#ask [data-a="no"]'); await q.waitForTimeout(400); s = await st(q);
  ok(s.h.day.farDone.length === 0, "answered «لا»: nothing counted");
  await q.context().close();
  q = await open("done:far@" + key); await q.waitForTimeout(1200); await q.click('#ask [data-a="yes"]'); await q.waitForTimeout(600); s = await st(q);
  ok(s.h.day.farDone.length === 3, "stamped with today: counted");
  await q.context().close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
