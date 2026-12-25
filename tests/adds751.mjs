// 7.51 (the owner, 12-25: «اضبطه كأنه جديد ثم اذكر لي إضافاتنا عليه»): the app as it comes follows the engine as it is;
// what the app had laid over the engine's judgement is a list of switches (src/adds.ts), all off, turned on one by one
// in الإعدادات ← إعدادات متقدمة ← «إضافات التطبيق على المحرك».
//  A  as it comes, the page in view: a reading that leaves its place is followed, nothing stopped, nothing made up
//  B  a far place is gone to at its first word
//  C  the engine's suspicion of a word left out stops nothing and hides nothing; its confirmation is shown
//  D  the engine's own «skipped» is shown (also for whoever had «التنقّل» on), and stops nothing
//  E  a basmala after a surah's end is a place like another
//  F  what the engine says of a word not reached, or of a shadda that is not there, is shown
//  G  what is asked of the engine: nothing but «التجويد» when it is on
//  H  the sheets: no «التنقّل», no «متى يُحسب الخطأ» (7.52: and no sheet of switches)
//  K  (7.52) the app as it comes: three of them on, the owner's choice
//  L  (7.52) a page that goes on into the next surah is declared to the engine as a range
//  I  each addition alone does its own work
//  J  the ayahs hidden, no mushaf, and a wird: the same; the wird still keeps to its pages
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
// (7.52: three of the additions are on as the app comes, the owner's choice. `adds`: the ones on, the rest kept off;
// "default": nothing kept, the app as it comes)
const NONE = { stopJump: false, stopOmit: false, settle: false, seam: false, ignore: false, pageEnd: false, lahn: false, confirm: false, confirmOmit: false };
async function open({ adds = {}, settings = {}, page = 562, ls = {} } = {}) {
  adds = adds === "default" ? null : { ...NONE, ...adds };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([settings, page, ls, adds]) => {
    window.__tilawaAdds = undefined; // (the app as it comes: tests/preload.mjs turns every addition on for the other tests)
    const Wk = window.Worker; window.__w = []; window.__posted = [];
    window.Worker = class extends Wk {
      constructor(...a) { super(...a); window.__w.push(this); }
      postMessage(...a) { if (a[0] && a[0].t === "start") { window.__posted.push(JSON.parse(JSON.stringify(a[0].policy ?? null))); window.__passage = JSON.parse(JSON.stringify(a[0].passage ?? null)); } return super.postMessage(...a); }
    };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
    localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings }));
    if (adds) localStorage.setItem("tasmee.adds", JSON.stringify(adds));
    for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v);
  }, [settings, page, ls, adds]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const keys = await p.evaluate((pg) => window.pageKeys(pg), page);
  let t = 1000;
  const h = {
    p, keys, close: () => ctx.close(),
    pos: (k, from = keys[0]) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(from), end: W(k) } }] }),
    run: async (a, z, from = keys[0]) => { for (let i = a; i <= z; i++) await h.pos(keys[i], from); await p.waitForTimeout(250); },
    chk: (id, state, cls, k, more = {}) => p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id, timeMs: (t += 10), state, errorClass: cls, location: W(k), expected: "x", confidence: 0.95, occurrence: 1, ...more }),
    page: () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p),
    marks: () => p.evaluate(() => [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].filter((c) => !["w", "m", "said", "cur", "seg-end", "hint", "stop", "in-part"].includes(c) && !/^h\d$/.test(c)).join(",")).join(" ")),
    chip: () => p.evaluate(() => (document.getElementById("live-chip").classList.contains("held") ? "HELD " : "") + document.getElementById("live-txt").textContent),
    held: () => p.evaluate(() => document.getElementById("live-chip").classList.contains("held")),
    count: () => p.evaluate(() => document.getElementById("live-count").textContent.trim()),
    has: (k, cls) => p.evaluate(([k, cls]) => !!document.querySelector(`#pager .w.${cls}[data-k="${k}"]`), [k, cls]),
    cur: () => p.evaluate(() => document.querySelector("#pager .w.cur")?.dataset.k ?? ""),
    toasts: () => p.evaluate(() => [...document.querySelectorAll("#toast .t")].map((x) => x.textContent).join(" | ")),
    policy: () => p.evaluate(() => window.__posted.at(-1)),
    passage: () => p.evaluate(() => window.__passage),
    stored: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.adds") ?? "null")),
    live: async () => { await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500); },
    stop: async () => { await p.click("#mic"); await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 }); await p.waitForTimeout(400); },
    sheetClose: async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); },
    settingsOpen: async () => { await p.click('[data-open="settings"]'); await p.waitForTimeout(400); await p.evaluate(() => document.querySelectorAll("#sheet details").forEach((d) => (d.open = true))); await p.waitForTimeout(150); },
    rows: () => p.evaluate(() => [...document.querySelectorAll("#sheet .set > span")].map((x) => x.childNodes[0]?.textContent?.trim() ?? "")),
  };
  return h;
}
const none = (m) => m === "";
// (ten words left out: the reading goes on at the thirty-first word of the page, its evidence beginning there)
const leave = async (h) => { await h.run(0, 19); await h.pos(h.keys[30], h.keys[30]); await h.pos(h.keys[31], h.keys[30]); await h.p.waitForTimeout(350); };

// A. as it comes, the page in view
{
  const h = await open();
  await h.live();
  ok(JSON.stringify(await h.policy()) === "{}", "G: the engine is asked for nothing of the app's: its own policy: " + JSON.stringify(await h.policy()));
  await leave(h);
  ok(!(await h.held()) && (await h.cur()) === h.keys[31], "A: ten words left out: not stopped, the follow is where the reading is: " + (await h.chip()) + " · " + (await h.cur()));
  ok(none(await h.marks()) && !/[١-٩]/.test(await h.count()), "nothing is made a mistake by the app: «" + (await h.marks()) + "» count «" + (await h.count()) + "»");
  ok(!(await h.has(h.keys[25], "said")) && (await h.has(h.keys[30], "said")) && (await h.has(h.keys[31], "said")) && (await h.has(h.keys[19], "said")), "the words passed over are not shown as read; those heard are");
  // B. a far place, at its first word
  await h.pos("36:3:1", "36:3:1"); await h.p.waitForTimeout(700);
  ok((await h.page()) === 440 && (await h.cur()) === "36:3:1" && !(await h.held()), "B: a far place is gone to at its first word: page " + (await h.page()) + " · " + (await h.cur()));
  ok(!/انتقلت/.test(await h.toasts()) && none(await h.marks()), "and nothing is said of it, nothing marked: «" + (await h.toasts()) + "»");
  await h.stop();
  await h.close();
}
// C. the engine's suspicion of a word left out
{
  const h = await open();
  await h.live();
  await h.run(0, 10);
  await h.chk("o1", "suspected", "omitted_word", h.keys[12]);
  for (const i of [13, 14, 15, 16, 17]) await h.pos(h.keys[i]);
  await h.p.waitForTimeout(900);
  ok(!(await h.held()) && (await h.cur()) === h.keys[17], "C: a word the engine suspects was left out: not stopped: " + (await h.chip()));
  ok((await h.has(h.keys[15], "said")) && (await h.has(h.keys[17], "said")), "what is read after it shows as it is read (nothing waits hidden)");
  await h.chk("o1", "confirmed", "omitted_word", h.keys[12]); await h.p.waitForTimeout(300);
  ok((await h.marks()) === `${h.keys[12]}=omitted_word` && /١/.test(await h.count()) && !(await h.held()), "confirmed by the engine: its mistake, shown in its place: " + (await h.marks()));
  // F. a word not reached, and a shadda that is not there
  await h.chk("f1", "confirmed", "wrong_word", h.keys[40]); await h.p.waitForTimeout(200);
  ok((await h.marks()).includes(`${h.keys[40]}=wrong_word`), "F: the engine's mistake on a word not reached is shown as the engine gives it");
  await h.chk("f2", "confirmed", "missing_shadda", h.keys[2]); await h.p.waitForTimeout(200);
  ok((await h.marks()).includes(`${h.keys[2]}=missing_shadda`), "and its «ترك الشدّة» on a word with none: " + (await h.marks()));
  await h.stop();
  await h.close();
}
// D. the engine's «skipped», and whoever had «التنقّل» on
for (const jump of ["hold", "follow"]) {
  const h = await open({ settings: { jump } });
  await h.live();
  await h.run(0, 10);
  for (const i of [20, 21, 22, 23, 24]) await h.pos(h.keys[i], h.keys[20]);
  await h.p.waitForTimeout(300);
  await h.chk("s1", "confirmed", "skipped_passage", h.keys[11]); await h.p.waitForTimeout(300);
  const m = await h.marks();
  ok(!(await h.held()) && m.startsWith(`${h.keys[11]}=skipped_passage`) && m.includes(`${h.keys[19]}=skipped_passage`) && !m.includes(h.keys[20] + "="), `D (${jump}): the engine's skip is shown over the words left out, and stops nothing: ${m.split(" ").length} words marked`);
  ok(/١/.test(await h.count()), "counted once: " + (await h.count()));
  await h.stop();
  await h.close();
}
// E. a basmala after a surah's end (page 604: الإخلاص، الفلق، الناس)
{
  const h = await open({ page: 604 });
  await h.live();
  const end = h.keys.findIndex((k) => k.startsWith("113:")) - 1; // the last word of الإخلاص
  await h.run(0, end);
  await h.pos("1:1:1", "1:1:1"); await h.pos("1:1:2", "1:1:1"); await h.p.waitForTimeout(700);
  ok((await h.page()) === 1 && (await h.cur()) === "1:1:2", "E: a basmala after a surah's end is where the engine says it is, الفاتحة: page " + (await h.page()));
  await h.stop();
  await h.close();
}
// G. what is asked of the engine
{
  let h = await open({ settings: { pron: true } });
  await h.live();
  ok(JSON.stringify(await h.policy()) === '{"pronunciation":true}', "G: «التجويد» on: every class is asked for, and nothing else: " + JSON.stringify(await h.policy()));
  await h.stop(); await h.close();
  h = await open({ adds: { lahn: true, confirm: true, confirmOmit: true } });
  await h.live();
  let po = await h.policy();
  ok(po.confirm?.after === "next-word" && po.confirmOmission?.afterWords === 2 && Array.isArray(po.pronunciation?.classes) && po.pronunciation.classes.includes("short_vowel") && !po.pronunciation.classes.includes("consonant_other") && !po.pronunciation.classes.includes("tafkheem"),
    "the three additions of the policy on: the next word, two words for a word left out, and the classes of the word itself: " + JSON.stringify(po).slice(0, 120));
  await h.stop(); await h.close();
  h = await open({ adds: { confirm: true }, settings: { confirm: "delay" } });
  await h.live();
  po = await h.policy();
  ok(po.confirm?.after === "delay" && po.confirm.ms === 2500 && !("pronunciation" in po) && !("confirmOmission" in po), "«متى يُحسب الخطأ» alone, on «بمهلة»: " + JSON.stringify(po));
  await h.stop(); await h.close();
}
// H. the sheets
{
  const h = await open();
  await h.p.click("#pron"); await h.p.waitForTimeout(350);
  let rows = await h.rows();
  ok(rows.join("|") === "الأخطاء|التجويد", "H: «وضع القراءة» as the app comes: no «التنقّل» (there is no stop to turn off): " + rows.join("|"));
  await h.sheetClose();
  await h.settingsOpen();
  rows = await h.rows();
  // (7.52: the sheet of switches is gone, the owner having left the rest to be decided by measuring)
  ok(!rows.includes("متى يُحسب الخطأ") && !rows.includes("إضافات التطبيق على المحرك") && !(await h.p.$("#adds-open")), "the settings: no «متى يُحسب الخطأ» without its addition, and no sheet of switches");
  await h.sheetClose();
  await h.close();
}
// I. each addition alone
{
  // the stop at a reading from elsewhere
  let h = await open({ adds: { stopJump: true } });
  await h.live(); await leave(h);
  ok(/^HELD خطأ · أكمل من/.test(await h.chip()) && (await h.marks()) === `${h.keys[20]}=skipped_passage`, "I: «الوقوف عند القراءة من غير الموضع» alone: stopped, one mistake at the word waited for: " + (await h.chip()));
  await h.stop(); await h.close();
  // … and whoever turns «التنقّل» on with it is followed
  h = await open({ adds: { stopJump: true }, settings: { jump: "follow" } });
  await h.live(); await leave(h);
  ok(!(await h.held()) && none(await h.marks()), "with «التنقّل» on over it: followed, nothing counted");
  await h.stop(); await h.close();
  // the stop at a word left out (the engine's suspicion, two words on)
  h = await open({ adds: { stopJump: true, stopOmit: true } });
  await h.live(); await h.run(0, 10);
  await h.chk("o1", "suspected", "omitted_word", h.keys[12]);
  for (const i of [13, 14, 15]) await h.pos(h.keys[i]);
  await h.p.waitForTimeout(900);
  ok(await h.held(), "«الوقوف عند الكلمة المتروكة»: stopped at the engine's suspicion: " + (await h.chip()));
  await h.stop(); await h.close();
  // without it, the same suspicion with only the other stop on: nothing
  h = await open({ adds: { stopJump: true } });
  await h.live(); await h.run(0, 10);
  await h.chk("o1", "suspected", "omitted_word", h.keys[12]);
  for (const i of [13, 14, 15]) await h.pos(h.keys[i]);
  await h.p.waitForTimeout(900);
  ok(!(await h.held()) && (await h.has(h.keys[15], "said")), "and with only the other stop on, a suspicion stops nothing");
  await h.stop(); await h.close();
  // the place made sure of
  h = await open({ adds: { settle: true } });
  await h.live(); await h.run(0, 19);
  await h.pos("36:3:1", "36:3:1"); await h.p.waitForTimeout(500);
  ok((await h.page()) === 562 && (await h.cur()) === h.keys[19], "«التثبّت قبل تغيير الموضع»: one word of a far place moves nothing");
  await h.pos("36:3:2", "36:3:1"); await h.p.waitForTimeout(700);
  ok((await h.page()) === 440 && /انتقلت إلى/.test(await h.toasts()) && !(await h.held()), "its second word does, and says where: " + (await h.toasts()));
  await h.stop(); await h.close();
  // the basmala between surahs
  h = await open({ adds: { seam: true }, page: 604 });
  await h.live();
  const end = h.keys.findIndex((k) => k.startsWith("113:")) - 1;
  await h.run(0, end);
  await h.pos("1:1:1", "1:1:1"); await h.pos("1:1:2", "1:1:1"); await h.p.waitForTimeout(700);
  ok((await h.page()) === 604 && (await h.cur()) === h.keys[end], "«البسملة بين السور»: not gone to: page " + (await h.page()));
  await h.stop(); await h.close();
  // what is not the reader's mistake
  h = await open({ adds: { ignore: true } });
  await h.live(); await h.run(0, 10);
  await h.chk("f1", "confirmed", "wrong_word", h.keys[40]); await h.chk("f2", "confirmed", "missing_shadda", h.keys[2]); await h.p.waitForTimeout(300);
  ok(none(await h.marks()), "«إهمال أخطاء في غير موضع القراءة»: neither the word not reached nor the shadda that is not there: «" + (await h.marks()) + "»");
  await h.chk("f3", "confirmed", "wrong_word", h.keys[9]); await h.p.waitForTimeout(200);
  ok((await h.marks()) === `${h.keys[9]}=wrong_word`, "a mistake where the reading is, is shown");
  await h.stop(); await h.close();
}
// J. the ayahs hidden, no mushaf, a wird
for (const [name, settings] of [["the ayahs hidden", { veil: true }], ["no mushaf", { veil: true, blind: true }]]) {
  const h = await open({ settings });
  await h.live(); await leave(h);
  ok(!(await h.held()) && none(await h.marks()) && !/[١-٩]/.test(await h.count()), `J: ${name}: a reading that leaves its place is followed, nothing counted: ${await h.chip()}`);
  await h.chk("o1", "suspected", "omitted_word", h.keys[33]);
  for (const i of [34, 35, 36]) await h.pos(h.keys[i], h.keys[30]);
  await h.p.waitForTimeout(900);
  ok(!(await h.held()), `${name}: a suspicion stops nothing`);
  await h.stop(); await h.close();
}
{
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const hifz = { enabled: true, start: 562, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: [], cursor: 563, lastRev: {}, method: "page", day: { key, newPages: [562], reps: {}, nearDone: [], farPages: [], farDone: [] } };
  const h = await open({ ls: { "tasmee.hifz": JSON.stringify(hifz) } });
  await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(400); await h.p.click('[data-f="hifz"]'); await h.p.waitForTimeout(400); await h.p.click("#hz-go");
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await h.p.waitForTimeout(500);
  await leave(h);
  ok(!(await h.held()) && (await h.cur()) === h.keys[31] && none(await h.marks()), "J: ورد الحفظ: a reading that leaves its place on the page is followed: " + (await h.chip()));
  // (the wird keeps to its pages: that is the wird's own, not an addition)
  for (const k of ["36:3:1", "36:3:2", "36:3:3", "36:4:1", "36:4:2"]) await h.pos(k, "36:3:1");
  await h.p.waitForTimeout(500);
  ok((await h.page()) === 562 && /خارج الورد/.test(await h.chip()), "a reading outside the wird's pages is not followed, as before: " + (await h.chip()));
  await h.stop(); await h.close();
}
// K. (7.52) the app as it comes: the owner's three on
{
  const h = await open({ adds: "default" });
  ok((await h.stored()) === null, "K: as the app comes, nothing is kept of the additions");
  await h.settingsOpen();
  ok((await h.rows()).includes("متى يُحسب الخطأ"), "«متى يُحسب الخطأ» is in the settings");
  await h.sheetClose();
  await h.p.click("#pron"); await h.p.waitForTimeout(350);
  ok((await h.rows()).join("|") === "الأخطاء|التجويد|التنقّل", "«التنقّل» is in «وضع القراءة»");
  await h.sheetClose();
  await h.live();
  ok(JSON.stringify(await h.policy()) === '{"confirm":{"after":"next-word"}}', "the engine is asked for the next word, and nothing else: " + JSON.stringify(await h.policy()));
  ok((await h.passage()) === null, "a take from the microphone declares nothing");
  await leave(h);
  ok(/^HELD خطأ · أكمل من/.test(await h.chip()), "a reading from elsewhere stops the follow: " + (await h.chip()));
  await h.stop();
  // a word the engine suspects was left out stops nothing
  await h.live(); await h.run(0, 10);
  await h.chk("o1", "suspected", "omitted_word", h.keys[12]);
  for (const i of [13, 14, 15]) await h.pos(h.keys[i]);
  await h.p.waitForTimeout(900);
  ok(!(await h.held()) && (await h.has(h.keys[15], "said")), "the engine's suspicion of a word left out stops nothing");
  await h.stop(); await h.close();
}
// L. (7.52) what is declared to the engine: a page in one surah, and a page that goes on into the next ones
{
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const plan = (pg) => JSON.stringify({ enabled: true, start: pg, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: [], cursor: pg + 1, lastRev: {}, method: "page", day: { key, newPages: [pg], reps: {}, nearDone: [], farPages: [], farDone: [] } });
  const wird = async (h) => { await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(400); await h.p.click('[data-f="hifz"]'); await h.p.waitForTimeout(400); await h.p.click("#hz-go"); await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await h.p.waitForTimeout(500); };
  let h = await open({ adds: "default", page: 562, ls: { "tasmee.hifz": plan(562) } });
  await wird(h);
  ok(JSON.stringify(await h.passage()) === '{"surah":67,"fromAyah":1,"toAyah":30}', "L: the wird's page inside one surah: that surah from the page's first ayah: " + JSON.stringify(await h.passage()));
  await h.stop(); await h.close();
  h = await open({ adds: "default", page: 604, ls: { "tasmee.hifz": plan(604) } });
  await wird(h);
  ok(JSON.stringify(await h.passage()) === '{"from":{"surah":112,"ayah":1},"to":{"surah":114,"ayah":6}}', "a page of three surahs is declared as a range to the end of the last: " + JSON.stringify(await h.passage()));
  await h.run(0, h.keys.length - 1);
  ok(!(await h.held()) && !/خارج الورد/.test(await h.chip()), "read through from surah to surah: followed: " + (await h.chip()));
  await h.stop(); await h.close();
}
await b.close();
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
process.exit(fails || errs.length ? 1 : 0);
