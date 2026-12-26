// 7.31 (the owner: «اريد اني اقدر اسوي اكثر من ورد… خليه بس في التثبيت والقراءة»): more than one ورد تثبيت and more than
// one ورد ختمة, each with a name of its own; «إضافة ورد» always offers both; each is started, counted, locked and
// stopped by itself.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const errs = [];
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage(); p.setDefaultTimeout(8000);
p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  const Wk = window.Worker; window.__w = [];
  window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key, pages: [5, 6], reps: {} } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 2, pos: 41, dayKey: key, dayStart: 41, done: 0, startedAt: Date.now() }));
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
let t = 1000;
const hub = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(450); };
const cards = () => p.evaluate(() => [...document.querySelectorAll("#sheet .wcard")].map((c) => ({ f: c.querySelector(".wc-main").dataset.f, name: c.querySelector("b").textContent, go: c.querySelector(".go").textContent.trim(), line: c.querySelector("small")?.textContent ?? "" })));
const st = () => p.evaluate(() => ({ bar: document.getElementById("wird-bar").hidden ? "" : document.getElementById("wird-name").textContent, slides: [...document.querySelectorAll("#pager .slide")].map((x) => +x.dataset.p).join(), page: +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p, sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent, live: document.getElementById("mic").classList.contains("live") }));
const live = async () => { await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(700); };
const idle = async () => { await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 }); await p.waitForTimeout(600); };
const stop = async () => { await p.click("#mic"); await idle(); };
const read = async (pg, wait = 2500) => { const keys = await p.evaluate((pg) => window.pageKeys(pg), pg); for (const k of keys) await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] }); await p.waitForTimeout(wait); };
const store = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), k);
const go = (f) => p.click(`#sheet .wcard:has(.wc-main[data-f="${f}"]) .go`);

// 1. as before with one of each; «إضافة ورد» is always there and offers one more of each
await hub();
let c = await cards();
ok(c.map((x) => x.name).join("|") === "ورد التثبيت|ورد الختمة", "one of each: named as ever: " + c.map((x) => x.name).join("|"));
ok(await p.evaluate(() => !!document.querySelector('#sheet [data-f="addwird"]')), "«إضافة ورد» is there");
await p.click('#sheet [data-f="addwird"]'); await p.waitForTimeout(400);
const rows = await p.evaluate(() => [...document.querySelectorAll("#sheet .frow b")].map((x) => x.textContent));
ok(rows.join("|") === "ورد الحفظ|ورد تثبيت آخر|ورد ختمة آخر", "it offers ورد الحفظ (not kept yet), and one more of each of the others: " + rows.join("|"));
// 2. a second khatma, with a name
await p.click('#sheet [data-f="newkhatm"]'); await p.waitForTimeout(450);
ok((await txt("#sheet-title")) === "ورد الختمة" && await p.evaluate(() => !!document.getElementById("kh-name") && !!document.getElementById("kh-save")), "its setup opens, with a name to give it");
await p.fill("#kh-name", "ختمة التدبر"); await p.fill("#kh-from", "100");
for (let i = 0; i < 25; i++) await p.evaluate(() => document.querySelector('#sheet [data-st="-1"]').click());
await p.click("#kh-save"); await p.waitForTimeout(500);
ok((await txt("#sheet-title")) === "ختمة التدبر" && /ورد اليوم: ٠ من صفحة واحدة/.test(await txt("#sheet-body")), "started: its sheet bears its name: " + (await txt("#sheet-title")));
const more = await store("tasmee.khatms"), first = await store("tasmee.khatm");
ok(more && more["2"]?.enabled && more["2"].pos === 100 && more["2"].name === "ختمة التدبر" && first.pos === 41 && first.enabled, "kept beside the first, which is as it was");
await hub(); c = await cards();
ok(c.map((x) => `${x.f}=${x.name}`).join("|") === "thabit=ورد التثبيت|khatm=ورد الختمة ١|khatm.2=ختمة التدبر", "الأوراد: a card for each: " + c.map((x) => `${x.f}=${x.name}`).join("|"));
await p.screenshot({ path: "/tmp/multi731-hub.png" });
// its card opens its own sheet; the first's opens the first's
await p.click('#sheet .wc-main[data-f="khatm.2"]'); await p.waitForTimeout(400);
ok((await txt("#sheet-title")) === "ختمة التدبر" && /اقرأ من صفحة ١٠٠/.test(await txt("#kh-go")), "its card opens its sheet (from page 100)");
await hub(); await p.click('#sheet .wc-main[data-f="khatm"]'); await p.waitForTimeout(400);
ok((await txt("#sheet-title")) === "ورد الختمة ١" && /اقرأ من صفحة ٤١/.test(await txt("#kh-go")), "the first's card opens the first's (from page 41)");
// 3. «ابدأ» on the second: its page, its lock, its count
await hub(); await go("khatm.2"); await live();
let s = await st();
ok(s.page === 100 && /^ختمة التدبر · ص ١٠٠$/.test(s.bar) && s.slides === "100", "«ابدأ» on it: page 100, the mushaf locked to its page under its name: " + s.bar);
await read(100, 3000);
let m2 = (await store("tasmee.khatms"))["2"], k1 = await store("tasmee.khatm");
s = await st();
ok(m2.pos === 101 && k1.pos === 41 && s.bar === "", "its page read: it moves on to 101, the first stays at 41, and the lock ends: " + JSON.stringify({ second: m2.pos, first: k1.pos }));
await idle(); ok((await txt("#sheet-title")) === "ختمة التدبر", "the take ended by itself (7.59), and its own sheet is open: " + (await txt("#sheet-title")));
await hub(); c = await cards();
ok(c.find((x) => x.f === "khatm.2").go === "تمّ ورد اليوم ✓" && c.find((x) => x.f === "khatm").go === "ابدأ", "its card is done for today; the first's is not");
// the first, started: its own pages
await go("khatm"); await live();
s = await st();
ok(s.page === 41 && /^ورد الختمة ١ · ص ٤١–٤٢$/.test(s.bar), "the first started: its own pages and name: " + s.bar);
await read(41, 2500);
k1 = await store("tasmee.khatm"); m2 = (await store("tasmee.khatms"))["2"];
ok(k1.pos === 42 && m2.pos === 101, "its page counts for it alone");
await stop(); await p.click("#wird-x").catch(() => {}); await p.waitForTimeout(400);
// 4. a second ورد تثبيت
await hub(); await p.click('#sheet [data-f="addwird"]'); await p.waitForTimeout(400); await p.click('#sheet [data-f="newthabit"]'); await p.waitForTimeout(450);
ok(await p.evaluate(() => !!document.getElementById("th-name") && !!document.getElementById("th-save")), "a second ورد تثبيت: its setup, with a name");
await p.fill("#th-name", "تثبيت البقرة");
await p.evaluate(() => document.querySelector('#sheet [data-v="range"]')?.click()); await p.waitForTimeout(150);
await p.fill("#th-a", "10"); await p.fill("#th-b", "12");
await p.click("#th-save"); await p.waitForTimeout(500);
const tm = await store("tasmee.thabits"), t1 = await store("tasmee.thabit");
ok((await txt("#sheet-title")) === "تثبيت البقرة" && tm["2"]?.enabled && tm["2"].day.pages[0] === 10 && t1.day.pages.join() === "5,6", "started under its name, on its own pages (from 10); the first keeps its own (5, 6): " + JSON.stringify(tm["2"].day.pages));
await hub(); c = await cards();
ok(c.map((x) => x.name).join("|") === "ورد التثبيت ١|تثبيت البقرة|ورد الختمة ١|ختمة التدبر", "four cards: " + c.map((x) => x.name).join("|"));
await go("thabit.2"); await live();
s = await st();
const p2 = tm["2"].day.pages;
ok(s.page === 10 && s.bar.startsWith("تثبيت البقرة · ص ١٠") && s.slides === p2.join(), "started: its first page, locked to its pages under its name: " + s.bar);
await read(10, 2500);
const tm2 = (await store("tasmee.thabits"))["2"], t1b = await store("tasmee.thabit");
ok(tm2.day.reps[10] === 1 && !t1b.day.reps[5] && !t1b.day.reps[10], "its page read counts for it, not for the first");
if ((await st()).live) await stop();
await p.evaluate(() => document.getElementById("wird-x")?.click()); await p.waitForTimeout(500);
await p.evaluate(() => document.querySelector('#ask [data-a="yes"]')?.click()); await p.waitForTimeout(400);
// the first one's card still starts the first
await hub(); await go("thabit"); await live();
s = await st();
ok(s.page === 5 && /^ورد التثبيت ١ · ص ٥–٦$/.test(s.bar), "the first's card starts the first (page 5): " + s.bar);
await stop(); await p.evaluate(() => document.getElementById("wird-x")?.click()); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#ask [data-a="yes"]')?.click()); await p.waitForTimeout(400);
// 5. the widget's rows: one for each, each with its own link
await p.evaluate(() => { window.__rem = []; window.Shell = { setReminders: (j) => window.__rem.push(JSON.parse(j)), keepOn() {} }; });
await hub(); await p.click('#sheet .wc-main[data-f="khatm"]'); await p.waitForTimeout(400); await p.click("#kh-mark"); await p.waitForTimeout(500);
const rem = await p.evaluate(() => window.__rem.at(-1));
const rw = (rem?.rows ?? []).map((r) => `${r.t}>${r.go}>${r.k}`);
ok(rw.join("|") === "التثبيت ١>go:thabit>thabit|تثبيت البقرة>go:thabit.2>thabit|الختمة ١>go:khatm>khatm|ختمة التدبر>go:khatm.2>khatm", "the widget: a row for each wird, each with its own link: " + rw.join("|"));
ok(rem.info.khatm && rem.info.khatm.t === 3 && rem.info.thabit && rem.info.thabit.t >= 2, "the day's measure adds the wirds of a kind: " + JSON.stringify({ khatm: [rem.info.khatm.d, rem.info.khatm.t], thabit: [rem.info.thabit.d, rem.info.thabit.t] }));
// a row of the widget tapped: that wird starts
await p.evaluate(() => { window.Shell.takeOpen = () => "go:thabit.2"; window.onOpenFrom(); }); await live();
s = await st();
ok(s.bar.startsWith("تثبيت البقرة"), "the widget's row of the second ورد تثبيت starts it: " + s.bar);
await stop(); await p.evaluate(() => document.getElementById("wird-x")?.click()); await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#ask [data-a="yes"]')?.click()); await p.waitForTimeout(400);
await p.evaluate(() => { delete window.Shell; });
// 6. one added and left without being set up leaves nothing behind
await hub(); await p.click('#sheet [data-f="addwird"]'); await p.waitForTimeout(400); await p.click('#sheet [data-f="newkhatm"]'); await p.waitForTimeout(400);
await p.click("#sheet-back"); await p.waitForTimeout(400);
c = await cards();
ok(c.length === 4 && Object.keys(await store("tasmee.khatms")).join() === "2", "a wird begun and left unset: no card, nothing kept");
// 7. the second khatma stopped: gone for good; the first stopped: only stopped
await p.click('#sheet .wc-main[data-f="khatm.2"]'); await p.waitForTimeout(400); await p.click("#kh-edit"); await p.waitForTimeout(400);
ok((await p.inputValue("#kh-name")) === "ختمة التدبر", "its settings show its name");
await p.fill("#kh-name", "ختمة الفجر"); await p.click("#kh-save"); await p.waitForTimeout(400);
ok((await txt("#sheet-title")) === "ختمة الفجر", "renamed: " + (await txt("#sheet-title")));
await p.click("#kh-edit"); await p.waitForTimeout(400); await p.click("#kh-del"); await p.waitForTimeout(300); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(500);
c = await cards();
ok(c.map((x) => x.name).join("|") === "ورد التثبيت ١|تثبيت البقرة|ورد الختمة" && Object.keys(await store("tasmee.khatms")).length === 0 && (await store("tasmee.khatm")).pos >= 42, "«إيقاف الورد» on the second: gone, and the first is as it was, named plainly again: " + c.map((x) => x.name).join("|"));
// the app opened again: all of it is kept
await p.reload(); await p.waitForTimeout(2500);
await hub(); c = await cards();
ok(c.map((x) => `${x.f}=${x.name}`).join("|") === "thabit=ورد التثبيت ١|thabit.2=تثبيت البقرة|khatm=ورد الختمة", "opened again: the same wirds: " + c.map((x) => x.name).join("|"));
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
