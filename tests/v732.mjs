// 7.32 (the owner): the pages of a wird already read are not shown when the wird is entered (only those left are paged
// through); the note under «مدقّق الكلمات» is one short line; a wird named as another of its kind gets a number.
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
// 1. ورد التثبيت: three pages, the first read
{
  const thabit = { enabled: true, perDay: 3, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 3, rounds: 0, day: { key: "KEY", pages: [5, 6, 7], reps: { 5: 1 } } };
  const h = await open({ "tasmee.thabit": thabit });
  await h.go("thabit"); await h.live();
  let s = await h.st();
  ok(s.slides.join() === "6,7" && s.page === 6 && /ص ٦.*٧/.test(s.bar), `ورد التثبيت with its first page read: only the two left are shown: ${s.slides} «${s.bar}»`);
  // the page read now stays in view until the wird is entered again
  const k6 = await h.keys(6);
  await h.read(k6, 1500);
  s = await h.st();
  ok(s.slides.includes(6) && s.slides.includes(7), "a page read in this take is still there while the take goes on: " + s.slides);
  await h.p.waitForTimeout(1500);
  if (await h.isLive()) await h.stop();
  await h.p.click("#wird-x").catch(() => {}); await h.p.waitForTimeout(500);
  await h.p.evaluate(() => document.querySelector('#ask [data-a="yes"]')?.click()); await h.p.waitForTimeout(500);
  const reps = await h.p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.thabit")).day.reps);
  if (reps[6]) { await h.go("thabit"); await h.live(); s = await h.st(); ok(s.slides.join() === "7" && s.page === 7, "entered again: the page read is gone too: " + s.slides); await h.stop(); }
  else ok(false, "page 6 was not counted as read: " + JSON.stringify(reps));
  await h.close();
}
// 2. ورد الختمة: four pages a day, two read
{
  const khatm = { enabled: true, perDay: 4, pos: 43, dayKey: "KEY", dayStart: 41, done: 0, startedAt: Date.now() };
  const h = await open({ "tasmee.khatm": khatm });
  await h.go("khatm"); await h.live();
  const s = await h.st();
  ok(s.slides.join() === "43,44" && s.page === 43, `ورد الختمة, two of four read: the two left: ${s.slides} «${s.bar}»`);
  await h.stop(); await h.close();
}
// 3. ورد الحفظ · المراجعة: one of two read
{
  const hifz = { enabled: true, start: 582, dir: 1, perDay: 0, reps: 3, near: 0, far: 2, memorized: mem, cursor: 582, lastRev: {}, method: "page", day: { key: "KEY", newPages: [], reps: {}, nearDone: [], farPages: [562, 563], farDone: [562] } };
  const h = await open({ "tasmee.hifz": hifz });
  await h.go("hifz"); await h.live();
  const s = await h.st();
  ok(s.slides.join() === "563" && s.page === 563 && /المراجعة · ص ٥٦٣$/.test(s.bar), `ورد الحفظ, المراجعة with a page read: the other alone: ${s.slides} «${s.bar}»`);
  await h.stop(); await h.close();
}
// 4. the note under «مدقّق الكلمات»
{
  const h = await open({});
  await h.p.click("#pron"); await h.p.waitForTimeout(450);
  const note = await h.p.evaluate(() => [...document.querySelectorAll("#sheet .set")].find((x) => /مدقّق الكلمات/.test(x.textContent))?.querySelector("small")?.textContent ?? "");
  // (7.50: engine 3.0.0 has no switch for it; its verifier is always on)
  ok(note === "", "«مدقّق الكلمات» is gone from «وضع القراءة» (the engine's verifier is always on)");
  await h.p.screenshot({ path: "/tmp/v732-mode.png" });
  await h.close();
}
// 5. two khatmas given the same name: the second gets a number
{
  const khatm = { enabled: true, perDay: 2, pos: 41, dayKey: "KEY", dayStart: 41, done: 0, startedAt: Date.now(), name: "ختمة" };
  const h = await open({ "tasmee.khatm": khatm });
  await h.hub();
  await h.p.click('#sheet [data-f="addwird"]').catch(() => {}); await h.p.waitForTimeout(400);
  await h.p.click('#sheet [data-f="newkhatm"]').catch(() => {}); await h.p.waitForTimeout(400);
  if (await h.p.evaluate(() => !!document.getElementById("kh-name"))) {
    await h.p.fill("#kh-name", "ختمة"); await h.p.fill("#kh-from", "100"); await h.p.click("#kh-save"); await h.p.waitForTimeout(500);
    const names = await h.p.evaluate(() => [JSON.parse(localStorage.getItem("tasmee.khatm")).name, ...Object.values(JSON.parse(localStorage.getItem("tasmee.khatms") ?? "{}")).map((k) => k.name)]);
    ok(names.join("|") === "ختمة|ختمة ٢", "a second khatma named as the first: " + names.join(" | "));
  } else ok(false, "the second khatma's setup did not open");
  await h.close();
}
ok(!errs.length, "no page errors: " + errs.join(" | "));
console.log(fails ? `FAILED ${fails}` : "ALL PASSED");
await b.close(); process.exit(fails ? 1 : 0);
