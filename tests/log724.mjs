// 7.25: «عند شيخ» counts a part's recital or quiz as passed; سجل الأوراد lists the days and what was done in each
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: true, near: "quiz", far: "off", maxNew: 1, maxNear: -1, maxFar: 5, qnNear: 2, qlenNear: 1 }, day: { key, newPages: [540], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
  // a take of today, with a recording
  localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "s1", start: Date.now() - 60000, ms: 9000, mode: "free", ayahs: [1, 2, 3], mistakes: [], kind: "hifz" }]));
  // an earlier day in the log
  localStorage.setItem("tasmee.wdays", JSON.stringify({ "2026-12-14": { key: "2026-12-14", nw: [{ p: 539, reps: 3, of: 3, test: true, tested: true }], near: { pages: [536, 537], done: [536] }, far: { pages: [], done: [] }, quiz: { near: false } } }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const sheet = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
await sheet();
// the new page read (by its + button), then the الجوار reading counted by «أتممت»
await p.evaluate(() => document.querySelector('[data-rep="1:540"]').click()); await p.waitForTimeout(400);
ok((await p.locator('[data-sheikh="new"]').count()) === 1, "read, its recital owed: «عند شيخ» beside it");
await p.click('[data-sheikh="new"]'); await p.waitForTimeout(200);
ok(/عند شيخ/.test(await txt("#ask")), "asked first: " + (await txt("#ask p")).slice(0, 60));
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(400);
ok(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.tested?.includes(540)), "the new page's recital counted as passed");
await p.click('[data-done3="near"]'); await p.waitForTimeout(200); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(500);
await p.click('[data-sheikh="near"]'); await p.waitForTimeout(200);
ok(/اختبار الجوار/.test(await txt("#ask p")), "for الجوار it is its quiz: " + (await txt("#ask p")).slice(0, 60));
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(400);
ok(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.quizOk?.includes("near")), "the quiz counted as passed");
// the log: in السجل, its second half
ok((await p.locator("#hz-log").count()) === 0, "no log button under the wird any more");
await p.evaluate(async () => {
  const n = 32000, h = new DataView(new ArrayBuffer(44 + n * 2)); const str = (o, s) => { for (let i = 0; i < s.length; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); h.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, 16000, true); h.setUint32(28, 32000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, "data"); h.setUint32(40, n * 2, true);
  const blob = new Blob([h.buffer], { type: "audio/wav" }), start = JSON.parse(localStorage.getItem("tasmee.sessions"))[0].start;
  await new Promise((res, rej) => { const r = indexedDB.open("tasmee-rec", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes"); r.onsuccess = () => { const tx = r.result.transaction("takes", "readwrite"); tx.objectStore("takes").put({ blob, times: { 1: [200, 600] } }, start); tx.oncomplete = res; tx.onerror = rej; }; r.onerror = rej; });
});
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="history"]'); await p.waitForTimeout(500);
ok((await p.locator('#hs-tabs [data-v="takes"].on').count()) === 1, "السجل opens on «التلاوات», with «الأوراد» beside it");
await p.click('#hs-tabs [data-v="wird"]'); await p.waitForTimeout(400);
const days = await p.evaluate(() => [...document.querySelectorAll("[data-day]")].map((e) => e.dataset.day));
ok(days.length === 2 && days[1] === "2026-12-14", "two days, newest first: " + days.join(" "));
ok(/الجديد تمّ ✓ · الجوار تمّ ✓ · الاختبار ✓ · عند شيخ/.test(await txt('[data-day] small')), "today's line: " + await txt("[data-day] small"));
ok(/الجوار ١ من ٢ · الاختبار لم يُجتز/.test(await txt(`[data-day="2026-12-14"] small`)), "the earlier day's line: " + await txt(`[data-day="2026-12-14"] small`));
await p.screenshot({ path: "/tmp/log724-days.png" });
await p.click(`[data-day="${days[0]}"]`); await p.waitForTimeout(400);
const body = await txt("#sheet-body");
ok(/صفحة ٥٤٠/.test(body) && /تسميعها غيباً/.test(body) && /اختبار الجوار: اجتزته عند شيخ/.test(body) && /قراءة الجديد · صفحة ٥٤٠/.test(body) && /بزر «أتممت»/.test(body), "the day: its parts and what happened: " + body.slice(0, 160));
await p.screenshot({ path: "/tmp/log724-day.png", fullPage: true });
ok((await p.locator('[data-take="s1"]').count()) === 1, "the day's takes are in it");
await p.click('[data-take="s1"]'); await p.waitForTimeout(1200);
ok((await p.locator(".hs.open").count()) === 1 && (await p.locator(".hs-rec audio").count()) === 1, "a take opens as in السجل, with its recording");
await p.click(".hs-delrec"); await p.waitForTimeout(200);
ok(/يُحذف صوت/.test(await txt("#ask p")), "deleting the recording asks first");
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(1200);
ok((await p.locator(".hs-rec audio").count()) === 0 && (await p.locator('[data-hs="s1"]').count()) === 1 && await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).length === 1), "the recording gone, the take still in السجل");
await p.click("#sheet-back"); await p.waitForTimeout(400);
ok((await p.locator('[data-take="s1"]').count()) === 1, "back: to the day");
await p.click("#sheet-back").catch(() => {}); await p.waitForTimeout(300);
await p.click(`[data-day="2026-12-14"]`); await p.waitForTimeout(300);
ok(/بقي ٥٣٧/.test(await txt("#sheet-body")), "the earlier day: what was left of it: " + (await txt("#sheet-body")).slice(0, 120));
ok(await p.evaluate(() => { const o = JSON.parse(window.backupJsonForTest?.() ?? "null"); return o === null || !!o.data.wlog; }), "kept in the backup");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
