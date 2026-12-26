// 7.29 (the owner): a take started from a wird keeps the mushaf to the wird's pages. Paging goes only between them, a
// reading outside them is not followed, a line above the page names the wird and its pages with ✕ to leave it; a place
// outside the wird opens in the ayah's sheet; ✕ shows the take's mistakes first (each removable, one added by a tap),
// and what was read is kept as a take.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const errs = [];
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(seed, settings = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([seed, settings]) => {
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v).replaceAll('"KEY"', JSON.stringify(key)));
  }, [seed, settings]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
  let t = 1000;
  const h = {
    p, txt, close: () => ctx.close(),
    hub: async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(450); },
    go: async (f) => { await h.hub(); await p.click(`#sheet .wcard:has(.wc-main[data-f="${f}"]) .go`); },
    live: async () => { await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(700); },
    isLive: () => p.evaluate(() => document.getElementById("mic").classList.contains("live")),
    idle: async () => { await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 }); await p.waitForTimeout(600); },
    stop: async () => { await p.click("#mic"); await h.idle(); },
    st: () => p.evaluate(() => ({ wird: document.body.classList.contains("wird"), bar: document.getElementById("wird-bar").hidden || getComputedStyle(document.getElementById("wird-bar")).display === "none" ? "" : document.getElementById("wird-name").textContent,
      slides: [...document.querySelectorAll("#pager .slide")].map((x) => +x.dataset.p), page: +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p,
      cue: document.getElementById("cue").hidden ? "" : document.getElementById("cue").textContent.replace(/\s+/g, " "), chip: document.getElementById("live-txt").textContent, sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent })),
    keys: (pg) => p.evaluate((pg) => window.pageKeys(pg), pg),
    pos: (k, first) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(first), end: W(k) } }] }),
    read: async (keys, wait = 900) => { for (const k of keys) await h.pos(k, keys[0]); await p.waitForTimeout(wait); },
    chk: (id, state, cls, k) => p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id, timeMs: (t += 10), state, errorClass: cls, location: W(k), expected: "x", confidence: 0.95, occurrence: 1 }),
    swipe: async (dir) => { await p.evaluate((dir) => { const el = document.getElementById("pager"); el.scrollBy({ left: dir * el.clientWidth, behavior: "auto" }); }, dir); await p.waitForTimeout(400); },
    takes: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]").map((s) => ({ n: s.ayahs.length, m: s.mistakes.map((x) => `${x.s}:${x.a}:${x.w}=${x.cls}`), kind: s.kind }))),
    set: (k, f) => p.evaluate(([k, f]) => { const v = JSON.parse(localStorage.getItem(k)); new Function("v", f)(v); localStorage.setItem(k, JSON.stringify(v)); }, [k, f]),
  };
  return h;
}
const mem = Array.from({ length: 20 }, (_, i) => 562 + i);
const hifz = { enabled: true, start: 582, dir: 1, perDay: 1, reps: 3, near: 2, far: 2, memorized: mem, cursor: 583, lastRev: {}, method: "page", day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } };
const thabit = { enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key: "KEY", pages: [5, 6], reps: {} } };
const khatm = { enabled: true, perDay: 2, pos: 41, dayKey: "KEY", dayStart: 41, done: 0, startedAt: Date.now() };

// 1. ورد الحفظ: the lock, its line, paging, a place outside, ✕
{
  const h = await open({ "tasmee.hifz": hifz, "tasmee.thabit": thabit });
  let s = await h.st();
  ok(!s.wird && s.bar === "" && s.slides.length === 604, "before a wird is started: the whole mushaf, no line");
  await h.go("hifz"); await h.live();
  s = await h.st();
  ok(s.wird && /^ورد الحفظ · الجديد · ص ٥٨٢$/.test(s.bar) && s.slides.join() === "582" && s.page === 582, `started from الأوراد: the mushaf holds the wird's pages alone, with its line: «${s.bar}»`);
  const box = await h.p.evaluate(() => { const b = document.getElementById("wird-bar").getBoundingClientRect(), pg = document.getElementById("pager").getBoundingClientRect(), top = document.getElementById("top").getBoundingClientRect(); return [Math.round(top.bottom), Math.round(b.top), Math.round(b.bottom), Math.round(pg.top)]; });
  ok(box[1] >= box[0] - 1 && box[3] >= box[2] - 1, `the line sits between the top bar and the page, over neither: ${box}`);
  await h.p.screenshot({ path: "/tmp/lock729-live.png" });
  // a reading outside the wird is not followed
  const k582 = await h.keys(582), k590 = await h.keys(590), k580 = await h.keys(580);
  await h.read(k582.slice(0, 6));
  for (const k of k590.slice(0, 6)) await h.pos(k, k590[0]);
  await h.p.waitForTimeout(600);
  s = await h.st();
  ok(/خارج الورد/.test(s.chip) && s.page === 582 && !(await h.p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), k590[2])), "read from a page outside the wird: not followed, «خارج الورد»: " + s.chip);
  await h.read(k582.slice(6, 10));
  ok(!/خارج الورد/.test((await h.st()).chip), "back in the wird: followed again");
  await h.p.waitForTimeout(2500); // (a take of a few seconds: shorter ones are not kept)
  await h.stop();
  s = await h.st();
  ok(s.wird && s.slides.length === 1 && s.page === 582 && (await h.takes()).length === 1, "the microphone stopped: the take is kept, and the mushaf stays on the wird's pages");
  // paging: الجديد is one page, so there is nowhere to page to (the owner, 7.30: each part alone)
  const seen = [];
  for (let i = 0; i < 2; i++) { await h.swipe(1); seen.push((await h.st()).page); }
  for (let i = 0; i < 2; i++) { await h.swipe(-1); seen.push((await h.st()).page); }
  ok(seen.join() === "582,582,582,582", "paging while الجديد is open stays on الجديد's page: " + seen);
  // the strip of pages is not opened
  await h.p.evaluate(() => document.querySelector("#pager .slide:not(:empty) [data-scrub]")?.click()); await h.p.waitForTimeout(300);
  ok(!(await h.p.evaluate(() => document.body.classList.contains("scrubbing"))), "the strip to move by pages does not open while locked");
  // search: a place outside opens in the ayah's sheet; one inside is gone to
  await h.p.click("#search-top"); await h.p.waitForTimeout(400); await h.p.fill("#q", "الصراط المستقيم"); await h.p.waitForTimeout(600);
  const out = await h.p.evaluate(() => { const e = document.querySelector("#sheet [data-go]"); e?.click(); return e?.dataset.go; }); await h.p.waitForTimeout(500);
  s = await h.st();
  ok(!!out && s.page === 582 && s.sheet !== "" && (await h.p.evaluate(() => !!document.querySelector("#sheet .ayah-view, #sheet .av, #sheet-body .qtxt"))), `a search result outside the wird (ayah ${out}): its sheet opens, the mushaf stays on 582 («${s.sheet}»)`);
  await h.p.screenshot({ path: "/tmp/lock729-search.png" });
  await h.p.evaluate(() => document.getElementById("sheet-x")?.click()); await h.p.waitForTimeout(300);
  await h.p.click("#search-top"); await h.p.waitForTimeout(400); await h.p.fill("#q", "عم يتساءلون"); await h.p.waitForTimeout(600);
  await h.p.evaluate(() => document.querySelector("#sheet [data-go]")?.click()); await h.p.waitForTimeout(700);
  s = await h.st();
  ok(s.page === 582 && s.sheet === "", "a result inside the wird: gone to (582)");
  // the index: a surah outside opens in the ayah's sheet too
  await h.p.click("#where"); await h.p.waitForTimeout(400);
  await h.p.evaluate(() => document.querySelector('#sheet [data-page="1"]')?.click()); await h.p.waitForTimeout(500);
  s = await h.st();
  ok(s.page === 582 && s.sheet !== "" && s.sheet !== "الفهرس", `the index: a surah outside the wird opens in the ayah's sheet («${s.sheet}»), the mushaf stays`);
  await h.p.evaluate(() => document.getElementById("sheet-x")?.click()); await h.p.waitForTimeout(300);
  // الجديد done: «أكمل» goes on to الجوار, and the mushaf is on الجوار's pages alone
  await h.set("tasmee.hifz", "v.day.reps[582] = 3");
  await h.go("hifz"); await h.live();
  s = await h.st();
  ok(/^ورد الحفظ · الجوار · ص ٥٨٠–٥٨١$/.test(s.bar) && s.slides.join() === "580,581" && s.page === 580, "الجديد read: «أكمل» opens الجوار, locked to its two pages: " + s.bar);
  for (const k of k582.slice(0, 6)) await h.pos(k, k582[0]);
  await h.p.waitForTimeout(600);
  ok(/خارج الورد/.test((await h.st()).chip), "with الجوار open, a reading from الجديد's page is not followed");
  await h.stop();
  seen.length = 0;
  for (const d of [-1, -1, 1, 1]) { await h.swipe(d); seen.push((await h.st()).page); }
  ok(seen.join() === "581,581,580,580", "paging goes between الجوار's two pages only: " + seen);
  // the microphone while locked: a take of the same part, from the page in view
  await h.p.click("#mic"); await h.live();
  s = await h.st();
  ok(/الجوار · صفحة ٥٨٠/.test(s.cue) && s.wird, "the microphone pressed on a page of الجوار: the take is the wird's: " + s.cue.slice(0, 40));
  // ✕ while reciting: the take's mistakes first
  await h.read(k580.slice(0, 12));
  await h.chk("m1", "suspected", "wrong_word", k580[4]); await h.chk("m1", "confirmed", "wrong_word", k580[4]);
  await h.read(k580.slice(12, 16)); await h.p.waitForTimeout(2000);
  await h.p.click("#wird-x"); await h.idle();
  const win = async () => h.p.evaluate(() => { const a = document.querySelector("#ask .exres"); return a ? { t: a.querySelector("b").textContent, errs: [...a.querySelectorAll(".ex-errs li")].length, no: a.querySelector('[data-a="no"]').textContent, yes: a.querySelector('[data-a="yes"]').textContent, txt: a.textContent.replace(/\s+/g, " ") } : null; });
  let w = await win();
  ok(!(await h.isLive()) && w && /خروج من ورد الحفظ/.test(w.t) && w.errs === 1 && w.no === "ابقَ في الورد" && w.yes === "اخرج من الورد", "✕ while reciting: the take stops and its mistakes are shown first: " + JSON.stringify(w && { t: w.t, errs: w.errs }));
  await h.p.screenshot({ path: "/tmp/lock729-exit.png" });
  await h.p.click("#ask .ex-errs [data-x]"); await h.p.waitForTimeout(300);
  w = await win();
  ok(w.errs === 0 && /لم يسجّل التطبيق أخطاء/.test(w.txt), "a mistake that was not one is removed with its ✕");
  await h.p.click("#ask [data-add]"); await h.p.waitForTimeout(400);
  ok(await h.p.evaluate(() => !!document.getElementById("pick-bar") && document.querySelector("#ask").hidden), "«أضف خطأ»: the window steps aside and a word is picked on the page");
  await h.p.evaluate((k) => document.querySelector(`#pager .w[data-k="${k}"]`).click(), k580[7]); await h.p.waitForTimeout(400);
  w = await win();
  ok(w && w.errs === 1, "the word tapped is added as a mistake");
  await h.p.click('#ask [data-a="no"]'); await h.p.waitForTimeout(400);
  s = await h.st();
  let tk = await h.takes();
  ok(s.wird && s.slides.length === 2 && tk.length === 2 && tk[1].m.join() === `${k580[7]}=manual`, "«ابقَ في الورد»: still locked, and what was read is kept as a take with its one mistake: " + JSON.stringify(tk[1]));
  // ✕ with no take in hand: out at once
  await h.p.click("#wird-x"); await h.p.waitForTimeout(500);
  s = await h.st();
  ok(!s.wird && s.bar === "" && s.slides.length === 604 && s.page === 580 && !(await win()) && /خرجت من الورد/.test(await h.txt("#toast")), "✕ with no take in hand: out of the wird at once, on the same page, the whole mushaf back");
  for (let i = 0; i < 2; i++) await h.swipe(-1);
  ok((await h.st()).page === 582, "paging is free again (580 → 582 through 581)");
  await h.swipe(-1);
  ok((await h.st()).page === 583, "…and on past the wird's last page (583)");
  // «اخرج من الورد» from the window
  await h.go("hifz"); await h.live();
  await h.read(k580.slice(0, 8)); await h.p.waitForTimeout(3500);
  await h.p.click("#wird-x"); await h.idle();
  await h.p.click('#ask [data-a="yes"]'); await h.p.waitForTimeout(500);
  s = await h.st(); tk = await h.takes();
  ok(!s.wird && s.slides.length === 604 && tk.length === 3 && /خرجت من الورد/.test(await h.txt("#toast")), "«اخرج من الورد»: out, and the take is kept (" + tk.length + " takes)");
  // another wird started: the lock is that wird's
  await h.go("hifz"); await h.live(); await h.stop();
  await h.go("thabit"); await h.live();
  s = await h.st();
  ok(/^ورد التثبيت · ص ٥–٦$/.test(s.bar) && s.slides.join() === "5,6" && s.page === 5, "another wird started: the mushaf is on its pages now: " + s.bar);
  await h.stop();
  // a quiz has its own place: the lock ends
  await h.hub(); await h.p.click('[data-f="quiz"]'); await h.p.waitForTimeout(400); await h.p.click("#qz-go"); await h.live();
  s = await h.st();
  ok(!s.wird && s.slides.length === 604, "«اختبرني» started: the mushaf is no longer kept to the wird");
  await h.stop();
  await h.close();
}
// 2. the wird's reading done: the lock ends by itself
{
  const one = { ...hifz, reps: 1, near: 0, far: 0, day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [], farDone: [] } };
  const h = await open({ "tasmee.hifz": one });
  await h.go("hifz"); await h.live();
  let s = await h.st();
  ok(s.wird && s.slides.join() === "582", "a wird of one page: locked to it");
  await h.read(await h.keys(582), 4500);
  await h.idle();
  s = await h.st();
  ok(!s.wird && s.slides.length === 604 && s.sheet === "ورد الحفظ", "the page read to its end, the wird's reading done: the take ends, the lock ends, and the wird's sheet opens");
  await h.close();
}
// 3. ورد التثبيت
{
  const h = await open({ "tasmee.thabit": thabit });
  await h.go("thabit"); await h.live();
  let s = await h.st();
  ok(s.wird && /^ورد التثبيت · ص ٥–٦$/.test(s.bar) && s.slides.join() === "5,6" && s.page === 5 && /التثبيت · صفحة ٥/.test(s.cue), "ورد التثبيت: locked to its two pages: " + s.bar);
  const k7 = await h.keys(7);
  for (const k of k7.slice(0, 6)) await h.pos(k, k7[0]);
  await h.p.waitForTimeout(500);
  ok(/خارج الورد/.test((await h.st()).chip), "a reading outside it is not followed");
  await h.read(await h.keys(5), 2500);
  s = await h.st();
  ok(s.wird && s.page === 6 && (await h.isLive()), "its first page read: on to its second, still reciting");
  await h.read(await h.keys(6), 4500);
  await h.idle();
  s = await h.st();
  ok(!s.wird && s.slides.length === 604 && s.sheet === "ورد التثبيت", "both read: the take ends, the lock ends, and the wird's sheet opens");
  await h.close();
}
// 4. ورد الختمة
{
  const h = await open({ "tasmee.khatm": khatm });
  await h.go("khatm"); await h.live();
  let s = await h.st();
  ok(s.wird && /^ورد الختمة · ص ٤١–٤٢$/.test(s.bar) && s.slides.join() === "41,42" && s.page === 41, "ورد الختمة: locked to today's pages: " + s.bar);
  await h.read(await h.keys(41), 2500);
  s = await h.st();
  ok(s.wird && s.page === 42 && (await h.isLive()), "the first page read: the second, still locked");
  await h.read(await h.keys(42), 3000);
  s = await h.st();
  // (7.59: the take ends there, as with the other wirds; until then it went on freely past the day's pages)
  ok(!s.wird && s.slides.length === 604 && !(await h.isLive()) && s.sheet === "ورد الختمة", `today's pages read: the take ends, the lock ends, and the khatma's sheet opens (${s.sheet})`);
  // «زد على وردك»: no lock
  await h.hub(); await h.p.click('#sheet .wc-main[data-f="khatm"]'); await h.p.waitForTimeout(400);
  await h.p.click("#kh-go"); await h.live();
  s = await h.st();
  ok(!s.wird && s.slides.length === 604 && s.page === 43, "«زد على وردك» after the day's goal: free reading, no lock");
  await h.stop();
  await h.close();
}
// 5. with the ayahs hidden, with no mushaf, and with the bars hidden
{
  const h = await open({ "tasmee.hifz": hifz }, { veil: true });
  await h.go("hifz"); await h.live();
  let s = await h.st();
  ok(s.wird && s.slides.length === 1 && await h.p.evaluate(() => document.body.classList.contains("veiled")), "ayahs hidden: the lock and its line are the same");
  await h.p.screenshot({ path: "/tmp/lock729-veil.png" });
  // no mushaf at all
  await h.p.click("#vmode"); await h.p.waitForTimeout(500);
  const geo = await h.p.evaluate(() => { const b = document.getElementById("wird-bar").getBoundingClientRect(), bl = document.getElementById("blind").getBoundingClientRect(); return { blind: document.body.classList.contains("blind"), barBottom: Math.round(b.bottom), blindTop: Math.round(bl.top) }; });
  ok(geo.blind && geo.blindTop >= geo.barBottom - 1, "with no mushaf: the running text starts under the wird's line: " + JSON.stringify(geo));
  await h.p.screenshot({ path: "/tmp/lock729-blind.png" });
  await h.p.click("#wird-x"); await h.idle();
  s = await h.st();
  ok(!s.wird && s.slides.length === 604, "✕ with no mushaf (nothing read yet): out of the wird");
  // bars hidden: the line goes with them, the lock stays
  await h.go("hifz"); await h.live(); await h.stop();
  await h.p.evaluate(() => document.querySelector("#pager .slide:not(:empty) .pg-body, #pager .slide:not(:empty)")?.click()); await h.p.waitForTimeout(500);
  s = await h.st();
  const bare = await h.p.evaluate(() => document.body.classList.contains("bare"));
  ok(bare ? s.bar === "" && s.wird && s.slides.length === 1 : true, bare ? "the bars hidden: the wird's line goes with them, and the mushaf is still on the wird's pages" : "(the tap did not hide the bars in this view)");
  await h.close();
}
// 6. التنقّل inside a wird: between its own pages only
{
  const h = await open({ "tasmee.hifz": { ...hifz, day: { ...hifz.day, reps: { 582: 3 } } } }, { jump: "follow" });
  await h.go("hifz"); await h.live();
  const k582 = await h.keys(582), k580 = await h.keys(580), k581 = await h.keys(581), k590 = await h.keys(590);
  await h.read(k580.slice(0, 8));
  for (const k of k590.slice(0, 8)) await h.pos(k, k590[0]);
  await h.p.waitForTimeout(600);
  let s = await h.st();
  ok(s.page === 580 && /خارج الورد/.test(s.chip), "التنقّل on: a place outside the wird is still not gone to: " + s.chip);
  for (const k of k582.slice(0, 8)) await h.pos(k, k582[0]);
  await h.p.waitForTimeout(600);
  s = await h.st();
  ok(s.page === 580 && /خارج الورد/.test(s.chip), "nor a page of another part of the wird (الجديد's, with الجوار open)");
  // (7.59: another page of the wird is not gone to from the middle of the one in hand either; it is, once that one is read)
  for (const k of k581.slice(20, 30)) await h.pos(k, k581[20]);
  await h.p.waitForTimeout(600); s = await h.st();
  ok(s.page === 580 && /خارج الورد/.test(s.chip), "nor the next page of the same part, before this one is read: " + s.chip);
  await h.read(k580.slice(8), 1600); await h.read(k581.slice(0, 10), 0);
  await h.p.waitForTimeout(900);
  s = await h.st();
  ok(s.page === 581 && !/خارج الورد/.test(s.chip), `this one read: on to the next (page ${s.page}): ` + s.chip);
  await h.stop();
  await h.close();
}
// 7. with الأخطاء off: nothing to look at, so ✕ leaves at once, and the reading is kept
{
  const h = await open({ "tasmee.hifz": hifz }, { plain: true });
  await h.go("hifz"); await h.live();
  const k582 = await h.keys(582), k590 = await h.keys(590);
  await h.read(k582.slice(0, 10));
  for (const k of k590.slice(0, 6)) await h.pos(k, k590[0]);
  await h.p.waitForTimeout(600);
  let s = await h.st();
  ok(s.wird && s.page === 582 && !(await h.p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), k590[2])), "الأخطاء off: locked the same, and a reading outside the wird is not followed");
  await h.p.waitForTimeout(3000);
  await h.p.click("#wird-x"); await h.idle();
  s = await h.st();
  ok(!s.wird && s.slides.length === 604 && !(await h.p.evaluate(() => !!document.querySelector("#ask"))) && (await h.takes()).length === 1, "✕ with الأخطاء off: no window of mistakes, out at once, and the reading is kept as a take");
  await h.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
