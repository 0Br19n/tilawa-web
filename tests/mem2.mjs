import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  // (7.51: by the day and not by hours back from now: run in the first two hours after midnight, «26 hours ago» was the
  // day before yesterday and the grouping «اليوم | أمس» failed)
  const now = Date.now(), H = 3600000, D = 86400000, day0 = new Date(now).setHours(0, 0, 0, 0);
  const m = (s, a, w, text, cls = "wrong_word") => ({ s, a, w, text, cls });
  localStorage.setItem("tasmee.sessions", JSON.stringify([
    { id: "a", start: day0 - 2 * D + 10 * H, ms: 420000, mode: "free", ayahs: [8, 9, 10, 11, 12], mistakes: [], kind: "read" },
    { id: "b", start: day0 - D + 10 * H, ms: 900000, mode: "free", ayahs: [8, 9, 10], mistakes: [m(2, 2, 3, "رَيْبَ")], kind: "hifz", passes: 3, hints: 1 },
    { id: "c", start: Math.max(day0 + 1000, now - H), ms: 300000, mode: "free", ayahs: [5700, 5701], mistakes: [m(78, 12, 2, "فَوْقَكُمْ", "omitted_word"), m(78, 13, 1, "وَجَعَلْنَا")], kind: "quiz" },
    { id: "d", start: Math.max(day0 + 2000, now - 600000), ms: 0, mode: "free", ayahs: [], mistakes: [m(1, 2, 1, "ٱلْحَمْدُ")] },
  ]));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim().replace(/\s+/g, " ")).join(" | "), sel);
const hub = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); };
const mem = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz") || "{}").memorized ?? []);
// 1. المحفوظ: name, add a surah, a juz, a page range; remove
await hub();
ok(/المحفوظ/.test(await txt('[data-f="map"]')) && !/خريطة/.test(await txt("#sheet")), "hub tile: " + await txt('[data-f="map"]'));
ok(/السجل/.test(await txt('[data-f="history"]')) && !(await p.locator('[data-f="progress"]').count()), "hub: السجل in place of تقدّمي: " + await txt('[data-f="history"]'));
await p.click('[data-f="map"]'); await p.waitForTimeout(400); await p.click("#mp-open");
ok((await txt("#sheet-title")) === "المحفوظ", "title: " + await txt("#sheet-title"));
await p.click('#mp-pick .mpk-by [data-v="s"]'); await p.click('[data-s="67"]'); await p.waitForTimeout(100);
console.log("     ", await txt("#mpk-sum"));
await p.click("#mpk-add"); await p.waitForTimeout(250); await p.click('#ask [data-a="yes"]').catch(() => {}); await p.waitForTimeout(200);
let m = await mem();
ok(JSON.stringify([...m].sort((a, b) => a - b)) === "[562,563,564]", "سورة الملك → pages 562–564: " + JSON.stringify(m) + " | " + await txt("#toast .t"));
ok(await p.evaluate(() => document.querySelector('#map [data-page="563"]').className.includes("c-mem")), "the map shows it");
await p.click('#mp-pick .mpk-by [data-v="j"]'); await p.click('[data-j="30"]'); await p.click("#mpk-add"); await p.waitForTimeout(250); await p.click('#ask [data-a="yes"]').catch(() => {}); await p.waitForTimeout(200);
m = await mem(); ok(m.length === 3 + 23 && m.includes(582) && m.includes(604), "juz 30 added (582–604): " + m.length + " pages");
await p.click('#mp-pick .mpk-by [data-v="p"]'); await p.fill("#mpk-a", "1"); await p.fill("#mpk-b", "5"); await p.waitForTimeout(100);
console.log("     ", await txt("#mpk-sum"));
await p.click("#mpk-add"); await p.waitForTimeout(250); await p.click('#ask [data-a="yes"]').catch(() => {}); await p.waitForTimeout(200); m = await mem(); ok(m.length === 31 && m.includes(1) && m.includes(5), "pages 1–5: " + m.length);
await p.click('#mp-pick .mpk-by [data-v="s"]'); await p.click('[data-s="67"]'); await p.click("#mpk-rm"); await p.waitForTimeout(250); await p.click('#ask [data-a="yes"]').catch(() => {}); await p.waitForTimeout(200);
m = await mem(); ok(m.length === 28 && !m.includes(563), "سورة الملك removed: " + m.length);
ok(/محفوظ/.test(await txt("#mp-n").then(() => "محفوظ")) && (await txt("#mp-n")) === "٢٨", "count updates: " + await txt("#mp-n"));
await p.screenshot({ path: "/tmp/m1.png" });
// 2. السجل
await hub(); await p.click('[data-f="history"]'); await p.waitForTimeout(400);
ok((await txt("#sheet-title")) === "السجل", "title: " + await txt("#sheet-title"));
const days = await txt(".hs-day"); ok(/^اليوم \| أمس \| /.test(days), "grouped by day: " + days);
ok((await p.locator(".hs").count()) === 3, "three takes (the hand-marked record is not a take)");
const kinds = await txt(".hs-kind"); ok(kinds === "اختبرني | ورد الحفظ | قراءة", "kinds: " + kinds);
console.log("      first:", await txt(".hs-head small"));
await p.click(".hs-head >> nth=0"); await p.waitForTimeout(300);
ok((await p.locator(".hs.open .list li").count()) === 2, "opened: its two mistakes listed");
await p.screenshot({ path: "/tmp/m2.png" });
await p.click(".hs-head >> nth=1"); await p.waitForTimeout(300);
ok(/فُتح عليك/.test(await txt(".hs.open .meta-line")) && /صفحات أتممتها/.test(await txt(".hs.open .meta-line")), "wird take: " + await txt(".hs.open .meta-line"));
await p.click(".hs.open [data-del]"); await p.click(".hs.open [data-del]"); await p.waitForTimeout(300);
ok((await p.locator(".hs").count()) === 2 && !(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).some((s) => s.id === "b"))), "deleted after the second tap");
// 3. settings: no daily-minutes goal
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
ok(!(await p.locator("[data-goal]").count()) && !/هدف اليوم/.test(await txt("#sheet")), "settings: the minutes goal is gone");
// 4. review repetitions in the plan wizard and on the wird screen
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await hub(); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
for (let i = 0; i < 4; i++) { if (await p.locator("#o-rrev").isVisible()) break; await p.click("#wz-next"); await p.waitForTimeout(200); }
ok((await txt("#o-rrev")) === "مرة", "review readings start at once");
await p.click('[data-st="revReps:1"]'); await p.click('[data-st="revReps:1"]');
ok((await txt("#o-rrev")) === "٣", "set to 3");
ok((await txt("#o-nrev")) === "مرة", "الجوار has its own count, still once");
await p.click('[data-st="nearReps:1"]'); ok((await txt("#o-nrev")) === "٢", "الجوار set to 2");
await p.locator("#o-rrev").scrollIntoViewIfNeeded(); await p.screenshot({ path: "/tmp/m3.png" });
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(500);
{ const pl = JSON.parse(await p.evaluate(() => localStorage.getItem("tasmee.hifz"))); ok(pl.revReps === 3 && pl.nearReps === 2, "saved in the plan: far 3, near 2"); }
const chips = await txt(".newcard output"); ok(/٠\/٣/.test(chips) && /٠\/٢/.test(chips), "chips: الجوار 0/2, المراجعة 0/3: " + chips.slice(0, 120));
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
