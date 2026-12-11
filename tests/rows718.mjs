// 7.18: the page's surah by most of the page; the pages of الجوار / المراجعة as wide rows with − and +; المراجعة بالأجزاء
// and the reading order under «متقدمة»; a take of المراجعة going round the pages, or staying on the page
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const open = async (plan, extra = {}) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, ...extra }); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript((plan) => {
    const W = window.Worker; window.__w = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(plan.page ?? 589)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...(plan.light ? { theme: "light" } : {}) })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    localStorage.setItem("tasmee.hifz", JSON.stringify({ ...plan.p, day: { key, ...plan.day } }));
  }, plan);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  return p;
};
const sheet = async (p) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500); };
const plan = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
const base = { enabled: true, start: 10, dir: 1, perDay: 1, reps: 1, near: 2, far: 4, revReps: 3, nearReps: 1, memorized: [1,2,3,4,5,6,7,8,9], lastRev: {} };
const day = { newPages: [10], reps: {}, nearDone: [], farPages: [1,2,3,4], farDone: [], rrep: {} };

// ---- the surah at the top of page 589 (ends المطففين, mostly الانشقاق)
let p = await open({ p: base, day });
ok(/الانشِ?قَ?اق/.test(await p.textContent("#w-surah")), "page 589 is named: " + (await p.textContent("#w-surah")));

// as printed: 604 names its three surahs, 591 its two, and the bar does not run over the buttons beside it
for (const [pg, n] of [[604, 3], [591, 2], [603, 3]]) {
  const q = await open({ p: base, day, page: pg });
  const r = await q.evaluate(() => { const e = document.getElementById("w-surah"), b = e.getBoundingClientRect(); const others = [...e.parentElement.children].filter((x) => x !== e && x.getBoundingClientRect().width > 0).map((x) => x.getBoundingClientRect()); return { t: e.textContent, clip: e.scrollWidth > e.clientWidth + 1, over: others.some((o) => o.left < b.right - 1 && o.right > b.left + 1 && o.top < b.bottom && o.bottom > b.top), l: Math.round(b.left), r: Math.round(b.right) }; });
  r.h = await q.evaluate(() => Math.round(document.getElementById("w-surah").getBoundingClientRect().height));
  ok(r.t.split(" و").length === n && !r.clip && !r.over && r.l >= 0 && r.r <= 390 && r.h < 40, `page ${pg}: ${r.t} (${r.l}–${r.r}, one line: ${r.h}px)`);
  await q.setViewportSize({ width: 320, height: 640 }); await q.waitForTimeout(200); await q.evaluate(() => window.dispatchEvent(new Event("resize"))); await q.reload(); await q.waitForTimeout(2500);
  const s = await q.evaluate(() => { const e = document.getElementById("w-surah"); return { clip: e.scrollWidth > e.clientWidth + 1, h: Math.round(e.getBoundingClientRect().height), fs: getComputedStyle(e).fontSize }; });
  ok(!s.clip && s.h < 40, `and at 320px: one line, whole (${s.fs})`);
  await q.setViewportSize({ width: 390, height: 844 }); await q.reload(); await q.waitForTimeout(2500);
  if (pg === 604) await q.screenshot({ path: "/tmp/top604.png", clip: { x: 0, y: 0, width: 390, height: 120 } });
  await q.close();
}
// ---- wide rows with − and +
await sheet(p);
await p.click('details[data-pbp="far"] > summary'); await p.waitForTimeout(300);
const rows = await p.evaluate(() => [...document.querySelectorAll('details[data-pbp="far"] .pchip')].map((r) => { const c = r.getBoundingClientRect(), s = document.getElementById("sheet-body").getBoundingClientRect(); return { w: Math.round(c.width), sw: Math.round(s.width), h: Math.round(c.height), top: Math.round(c.top), minus: !!r.querySelector("[data-untick]"), plus: !!r.querySelector("[data-tick]"), t: r.innerText.replace(/\s+/g, " ") }; }));
ok(rows.length === 4 && rows.every((r) => r.w > r.sw * 0.85 && r.minus && r.plus) && rows[1].top > rows[0].top + 30, `4 rows, each the sheet's width, one under another: ${rows.map((r) => r.w + "/" + r.sw).join(" ")} | ${rows[0]?.t}`);
const btn = await p.evaluate(() => { const r = document.querySelector('[data-tick="far:2"]').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
ok(btn[0] >= 32 && btn[1] >= 32, "the + is big enough to tap: " + btn);
await p.click('[data-tick="far:2"]'); await p.waitForTimeout(250); await p.click('[data-tick="far:2"]'); await p.waitForTimeout(250);
let pl = await plan(p); ok(pl.day.rrep[2] === 2 && !pl.day.farDone.includes(2), "+ twice: 2 of 3");
await p.click('[data-untick="far:2"]'); await p.waitForTimeout(250);
pl = await plan(p); ok(pl.day.rrep[2] === 1, "−: 1 of 3");
for (let i = 0; i < 2; i++) { await p.click('[data-tick="far:2"]'); await p.waitForTimeout(250); }
pl = await plan(p); ok(pl.day.farDone.includes(2) && await p.evaluate(() => document.querySelector('[data-tick="far:2"]').disabled && document.querySelector('[data-tick="far:2"]').closest(".pchip").classList.contains("done")), "three readings: done, + is off");
await p.click('[data-untick="far:2"]'); await p.waitForTimeout(250);
pl = await plan(p); ok(!pl.day.farDone.includes(2) && pl.day.rrep[2] === 2, "− on a finished page: 2 of 3 again");
ok(await p.evaluate(() => document.querySelector('[data-untick="far:1"]').disabled), "− is off on a page not read");
ok(await p.evaluate(() => !!document.querySelector('details[data-pbp="far"]').open), "the list stays open after the taps");
await p.evaluate(() => document.querySelector('details[data-pbp="far"]').scrollIntoView({ block: "start" })); await p.waitForTimeout(200); await p.screenshot({ path: "/tmp/rows_dark.png" });
await p.close();
p = await open({ p: base, day, light: true }); await sheet(p);
await p.evaluate(() => { document.querySelectorAll("details.pbp").forEach((d) => (d.open = true)); document.querySelector('details[data-pbp="near"]').scrollIntoView({ block: "start" }); }); await p.waitForTimeout(200); await p.screenshot({ path: "/tmp/rows_light.png" });
// narrow phone: nothing runs out of the row
await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(300);
ok(await p.evaluate(() => [...document.querySelectorAll(".pchip")].every((r) => { const c = r.getBoundingClientRect(); return [...r.querySelectorAll("button, output")].every((e) => { const x = e.getBoundingClientRect(); return x.left >= c.left - 1 && x.right <= c.right + 1; }); })), "at 320px everything is inside its row");
await p.setViewportSize({ width: 390, height: 844 });

// ---- the plan: «متقدمة» closed by default, by juz, order
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
await p.click("#hz-edit"); await p.waitForTimeout(700);
const st = await p.evaluate(() => [document.getElementById("sheet-title").textContent, !!document.getElementById("o-radv"), document.getElementById("farby-row")?.hidden, document.getElementById("o-radv")?.open]);
ok(st[1] && st[2] === false, "«متقدمة» is there; the review is by pages as before: " + JSON.stringify(st));
await p.evaluate(() => { const d = document.getElementById("o-radv"); d.closest("details.grp").open = true; d.open = true; d.scrollIntoView({ block: "center" }); }); await p.waitForTimeout(200);
await p.click("#o-byjuz"); await p.waitForTimeout(200);
ok(await p.evaluate(() => document.getElementById("farby-row").hidden && document.getElementById("far-row").hidden && !document.getElementById("juz-row").hidden && document.getElementById("o-juzn").textContent === "١"), "by juz on: the pages/days rows give way to «أجزاء كل يوم» = ١");
for (let i = 0; i < 5; i++) await p.click('[data-st="juzN:1"]');
ok(await p.textContent("#o-juzn") === "٤", "up to four a day");
await p.click('[data-st="juzN:-1"]'); await p.click('[data-st="juzN:-1"]');
await p.click('#o-rord [data-v="round"]'); await p.waitForTimeout(200);
await p.evaluate(() => document.getElementById("o-radv").scrollIntoView({ block: "start" })); await p.waitForTimeout(200); await p.screenshot({ path: "/tmp/adv_light.png" });
await p.click("#hz-save"); await p.waitForTimeout(600);
pl = await plan(p);
ok(pl.farBy === "juz" && pl.farJuz === 2 && pl.revOrder === "round" && pl.day.farPages.join() === "1,2,3,4,5,6,7", `saved: ${pl.farBy} ${pl.farJuz} ${pl.revOrder}; today all of juz 1 that is memorized and not of الجوار: ${pl.day.farPages}`);
await p.close();

// ---- a take of المراجعة (3 readings a page): rounds
const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
const live = async (order, rrep = {}, farDone = []) => {
  const q = await open({ p: { ...base, far: 3, revOrder: order }, day: { ...day, farPages: [1, 2, 3], rrep, farDone } });
  let t = 1000;
  q.pos = (k, from) => { const [s, a, w] = k.split(":").map(Number); return q.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from.split(":").map(Number)), end: W(s, a, w) } }] }); };
  q.recite = async (pg) => { const keys = await q.evaluate((n) => window.pageKeys(n), pg); for (const k of keys) await q.pos(k, keys[0]); await q.waitForTimeout(1200); };
  q.liveOn = () => q.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  q.pg = () => q.evaluate(() => Number(localStorage.getItem("tasmee.page")));
  await sheet(q); await q.click('[data-go3="far"]'); await q.liveOn(); await q.waitForTimeout(800);
  return q;
};
let q = await live("round");
ok(await q.pg() === 1, "rounds: starts at page 1");
await q.recite(1); await q.waitForTimeout(1500);
pl = await plan(q); ok(pl.day.rrep[1] === 1 && await q.pg() === 2, `page 1 read once → on page ${await q.pg()} (not started over)`);
await q.recite(2); await q.waitForTimeout(1500);
pl = await plan(q); ok(pl.day.rrep[2] === 1 && await q.pg() === 3, `page 2 once → page ${await q.pg()}`);
await q.recite(3); await q.liveOn(); await q.waitForTimeout(5000); await q.liveOn();
pl = await plan(q); ok(pl.day.rrep[3] === 1 && await q.pg() === 1, `page 3 once → back to page ${await q.pg()} for the second round`);
await q.close();
// «أكمل»: where the round stopped
q = await live("round", { 1: 2, 2: 2, 3: 1 }); ok(await q.pg() === 3, `rounds, counts 2,2,1: continues at page ${await q.pg()}`); await q.close();
// page by page
q = await live("page");
await q.recite(1); await q.waitForTimeout(1500);
pl = await plan(q); ok(pl.day.rrep[1] === 1 && await q.pg() === 1, `page by page: page 1 once → stays on page ${await q.pg()}`);
await q.close();
q = await live("page", { 1: 3, 2: 1 }, [1]); ok(await q.pg() === 2, `page by page, counts 3,1,0: continues at page ${await q.pg()}`); await q.close();
// automatic, nothing read yet: rounds
q = await live("auto");
await q.recite(1); await q.waitForTimeout(1500);
pl = await plan(q); ok(pl.day.rrep[1] === 1 && await q.pg() === 2, `automatic, nothing seen yet: page 1 once → page ${await q.pg()} (rounds are the default)`);
await q.close();
// automatic: as read
q = await live("auto", { 1: 1, 2: 1 }); ok(await q.pg() === 3, `automatic, counts 1,1,0 (a round begun): continues at page ${await q.pg()}`);
await q.recite(3); await q.liveOn(); await q.waitForTimeout(5000);
pl = await plan(q); ok(pl.revSeen === "round" && await q.pg() === 1, `and after page 3 goes back to page ${await q.pg()}`);
await q.close();
q = await live("auto", { 1: 2 }); ok(await q.pg() === 1, `automatic, counts 2,0,0 (a page repeated): continues at page ${await q.pg()}`);
await q.recite(1); await q.waitForTimeout(3000); await q.liveOn(); await q.waitForTimeout(1500);
pl = await plan(q); ok(pl.day.farDone.includes(1) && await q.pg() === 2, `its third reading done → page ${await q.pg()}`);
await q.close();
ok(!errs.length, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
console.log(fails ? `${fails} FAILED` : "all passed"); await b.close(); process.exit(fails ? 1 : 0);
