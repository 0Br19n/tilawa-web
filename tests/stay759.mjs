// 7.59 (the owner: «قدرت أخرج من النصف للنصف اللي بعده، ما أريد هذا», «كل الأوراد… لا تخليني أطلع من الصفحة»): a take of any
// wird is kept to what it reads now: today's half, and the page in hand until it is read to its end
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


const SAID = (h, ks) => h.p.evaluate((ks) => ks.filter((k) => document.querySelector(`#pager .w.said[data-k="${k}"]`) || document.querySelector(`#bl-text .bw[data-k="${k}"]`)).length, ks);
const marks = (h) => h.p.evaluate(() => [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k));
const reps = (h, k = "tasmee.hifz") => h.p.evaluate((k) => JSON.parse(localStorage.getItem(k)).day.reps, k);
const OUT = /^خارج الورد · اقرأ من .+ آية [٠-٩]+$/;
const num = (s) => +(s.match(/[٠-٩]+$/)?.[0] ?? "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const half = (n, x = {}) => ({ ...hifz, start: 453, perDay: 0.5, reps: 2, near: 0, far: 0, memorized: [], cursor: 454, ...x, day: { key: "KEY", newPages: [453], reps: {}, nearDone: [], farPages: [], farDone: [], half: n } });
const parts = (h) => h.p.evaluate(() => { const all = window.pageKeys(453), on = new Set([...document.querySelectorAll('#pager .slide[data-p="453"] .w.in-part')].map((e) => e.dataset.k)); return [all.filter((k) => on.has(k)), all.filter((k) => !on.has(k))]; });
const MODES = [["in view", {}], ["hidden", { veil: true }], ["no mushaf", { veil: true, blind: true }], ["التنقّل", { jump: "follow" }]];

// 1. half a page of الجديد: read to its end, it starts over, and reading on into the other half is not followed
for (const [nm, st] of MODES) {
  const h = await open({ "tasmee.hifz": half(1) }, st);
  await h.go("hifz"); await h.live(); await h.p.waitForTimeout(500);
  const [mine, other] = await parts(h), first = +mine[0].split(":")[1];
  await h.read(mine, 0);
  await h.read(other.slice(0, 14), 700); // (at once, before the half has started over)
  let s = await h.st();
  ok((await reps(h))["453"] === 1 && !(await SAID(h, other)), `${nm}: the first half read, then on into the second: one repetition counted, and nothing of the second followed`);
  await h.p.waitForTimeout(2500); await h.read(other.slice(14, 26), 500); s = await h.st();
  ok(OUT.test(s.chip) && num(s.chip) === first && !(await SAID(h, other)) && s.page === 453, `${nm}: told where to read from, the half's own beginning (ayah ${first}): ${s.chip}`);
  await h.chk("x#1", "suspected", "wrong_word", other[20]); await h.chk("x#1", "confirmed", "wrong_word", other[20]); await h.p.waitForTimeout(300);
  ok(!(await marks(h)).length, `${nm}: nothing read there is a mistake: ` + (await marks(h)));
  if (nm === "in view") await h.p.screenshot({ path: "/tmp/stay759.png" });
  await h.read(mine.slice(0, 6), 700); s = await h.st();
  ok(!/خارج/.test(s.chip) && (await SAID(h, mine)) >= 5, `${nm}: back at its beginning: followed again: ${s.chip}`);
  await h.p.waitForTimeout(3500); // (just after it starts over the old end can be heard again: it is not counted for some seconds)
  await h.read(mine.slice(6), 0); await h.idle(); await h.p.waitForTimeout(400);
  ok((await reps(h))["453"] === 2 && !(await h.isLive()), `${nm}: the last repetition: the wird's reading ends`);
  await h.close();
}
// 2. its last words not reported by the engine, and the reading goes on: the half is counted all the same
{
  const h = await open({ "tasmee.hifz": half(1) });
  await h.go("hifz"); await h.live(); await h.p.waitForTimeout(500);
  const [mine, other] = await parts(h);
  await h.read(mine.slice(0, -2), 0); await h.read(other.slice(1, 12), 900);
  ok((await reps(h))["453"] === 1 && !(await SAID(h, other)), "the half's last two words not reported: counted, and the other half not followed: " + JSON.stringify(await reps(h)));
  await h.close();
}
// 3. the second half: the first is out of it
for (const [nm, st] of MODES.slice(0, 2)) {
  const h = await open({ "tasmee.hifz": half(2) }, st);
  await h.go("hifz"); await h.live(); await h.p.waitForTimeout(500);
  const [mine, other] = await parts(h), first = +mine[0].split(":")[1];
  await h.read(other.slice(0, 12), 600); let s = await h.st();
  ok(OUT.test(s.chip) && num(s.chip) === first && !(await SAID(h, other)), `${nm}: the second half's day, begun at the first: not followed: ${s.chip}`);
  await h.read(mine, 2500); s = await h.st();
  ok((await reps(h))["453"] === 1 && s.page === 453, `${nm}: read itself: counted`);
  await h.close();
}
// 4. ورد التثبيت, two readings a page: the next page is not gone to before the first has had both
for (const [nm, st] of MODES) {
  const h = await open({ "tasmee.thabit": { ...thabit, reps: 2 } }, st);
  await h.go("thabit"); await h.live();
  const a = await h.keys(5), b6 = await h.keys(6);
  await h.read(a, 2600); await h.read(b6.slice(0, 14), 700); let s = await h.st();
  ok(s.page === 5 && OUT.test(s.chip) && num(s.chip) === +a[0].split(":")[1] && !(await SAID(h, b6)), `التثبيت, ${nm}: page 5 read once of twice, then on into 6: not followed: ${s.chip}`);
  await h.p.waitForTimeout(5000); await h.read(a, 2600); await h.read(b6.slice(0, 14), 900); s = await h.st();
  ok(s.page === 6 && !/خارج/.test(s.chip) && (await SAID(h, b6)) >= 12, `التثبيت, ${nm}: read twice: on to page 6, followed: ${s.chip}`);
  await h.close();
}
// 5. الجوار and المراجعة: the take opened on a page, another of the wird's pages read: not gone to
for (const [nm, day, a, c] of [["الجوار", { reps: { 582: 3 }, farPages: [] }, 580, 581], ["المراجعة", { reps: { 582: 3 }, nearDone: [580, 581], farPages: [562, 563] }, 562, 563]]) for (const [m, st] of [MODES[0], MODES[3]]) {
  const h = await open({ "tasmee.hifz": { ...hifz, day: { ...hifz.day, ...day } } }, st);
  await h.go("hifz"); await h.live();
  const ka = await h.keys(a), kc = await h.keys(c); let s = await h.st(); ok(s.page === a, `${nm}, ${m}: opened on ${a} (${s.bar})`);
  await h.read(kc.slice(0, 12), 700); s = await h.st();
  ok(s.page === a && OUT.test(s.chip) && !(await SAID(h, kc)), `${nm}, ${m}: page ${c} read: not gone to: ${s.chip}`);
  await h.read(ka.slice(0, 30), 500); await h.read(kc.slice(40, 52), 900); s = await h.st();
  ok(s.page === a && !(await SAID(h, kc)), `${nm}, ${m}: from the middle of ${a} to the middle of ${c}: still on ${a}: ${s.chip}`);
  if (m !== "in view") { await h.read(ka.slice(30), 1600); await h.read(kc.slice(0, 10), 900); s = await h.st(); ok(s.page === c && (await SAID(h, kc)) >= 8, `${nm}, ${m}: ${a} read to its end: on to ${c}: ${s.chip}`); }
  await h.close();
}
// 6. another page of the wird taken first: turned to by hand, it is followed
{
  const h = await open({ "tasmee.thabit": thabit });
  await h.go("thabit"); await h.live(); const b6 = await h.keys(6);
  await h.swipe(-1); await h.p.waitForTimeout(400); let s = await h.st(); const at = s.page;
  await h.read(b6.slice(0, 12), 700); s = await h.st();
  ok(at === 6 && s.page === 6 && (await SAID(h, b6)) >= 10, `turned by hand to the wird's other page (${at}): read there: ${s.chip}`);
  await h.close();
}
// 7. ورد الختمة: not past the page in hand, and not past the day's pages
for (const [nm, st] of [MODES[0], MODES[1]]) {
  const h = await open({ "tasmee.khatm": khatm }, st);
  await h.go("khatm"); await h.live(); const a = await h.keys(41), c = await h.keys(42), z = await h.keys(43);
  await h.read(c.slice(0, 12), 600); let s = await h.st(); ok(s.page === 41 && OUT.test(s.chip), `الختمة, ${nm}: begun at 42 with 41 open: not followed: ${s.chip}`);
  await h.read(a, 1800); await h.read(c, 0); await h.read(z.slice(0, 12), 500);
  ok(!(await SAID(h, z)), `الختمة, ${nm}: the day's last page read: 43 is not followed`);
  await h.idle(); s = await h.st();
  ok(!s.wird && s.sheet === "ورد الختمة" && (await h.p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.khatm")).pos)) === 43 && !!(await h.p.$("#kh-go")), `الختمة, ${nm}: the take ends and its sheet opens, with «زد على وردك» («${s.sheet}»)`);
  await h.close();
}
// 8. outside a wird nothing is held: ordinary reciting goes on from page to page, and over a half's edge
{
  const h = await open({ "tasmee.hifz": half(1) }); await h.p.evaluate(() => {});
  await h.p.click("#mic"); await h.live(); const a = await h.keys(3), c = await h.keys(4);
  await h.read(a, 1600); await h.read(c.slice(0, 12), 900); const s = await h.st();
  ok(s.page === 4 && (await SAID(h, c)) >= 10 && !/خارج/.test(s.chip), "ordinary reciting: from page 3 on into 4: " + s.chip);
  await h.close();
}
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
