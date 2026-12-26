// 7.28: a reading that leaves its place stops the follow and gives nothing away (the owner, 12-18), and «وضع القراءة»
// with its three switches (الأخطاء، التجويد، التنقّل) says how a recitation is followed.
//  A  the page in view: words left out → stopped at the word waited for, one mistake on it, nothing else marked or
//     shown; more reading elsewhere adds nothing; back at the word → goes on
//  B  the ayahs hidden: the word is not given away (only its place); «افتح عليّ» has two halves (كلمة / آية) and is
//     not a second mistake
//  C  back at the stop, found a few words late by the engine: taken as back (the stop used to stay for good)
//  D  a far place: stopped, told where التنقّل is; turning it on follows, and the mistake goes
//  E  الأخطاء off: nearby is gone along with, far is not followed, no mistakes either way
//  F  التنقّل on: followed anywhere, the engine's own "skipped" not counted
//  G  with no mushaf: the place of the stop shows in the running text
//  H  the sheet itself, the word above the microphone, and whoever had «قراءة فقط»
//  I  going back: up to half a page is reading again; further is another place
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(settings = {}, page = 562, ls = {}) {
  const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([settings, page, ls]) => {
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
    localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings }));
    for (const [k, v] of Object.entries(ls)) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }
  }, [settings, page, ls]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const keys = await p.evaluate((pg) => window.pageKeys(pg), page);
  let t = 1000;
  const h = {
    b, p, keys,
    // a word heard; `from`: where the engine's evidence for it begins
    pos: (k, from = keys[0]) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(from), end: W(k) } }] }),
    run: async (a, b, from = keys[0]) => { for (let i = a; i <= b; i++) await h.pos(keys[i], from); await p.waitForTimeout(250); },
    chk: (id, state, cls, k) => p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id, timeMs: (t += 10), state, errorClass: cls, location: W(k), expected: "x", confidence: 0.95, occurrence: 1 }),
    page: () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p),
    marks: () => p.evaluate(() => [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].filter((c) => !["w", "m", "said", "cur", "seg-end", "hint", "stop", "in-part"].includes(c) && !/^h\d$/.test(c)).join(",")).join(" ")),
    chip: () => p.evaluate(() => (document.getElementById("live-chip").classList.contains("held") ? "HELD " : "") + document.getElementById("live-txt").textContent),
    count: () => p.evaluate(() => document.getElementById("live-count").textContent.trim()),
    has: (k, cls) => p.evaluate(([k, cls]) => !!document.querySelector(`#pager .w.${cls}[data-k="${k}"]`), [k, cls]),
    toasts: () => p.evaluate(() => [...document.querySelectorAll("#toast .t")].map((x) => x.textContent).join(" | ")),
    settings: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings"))),
    live: async () => { await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500); },
  };
  return h;
}
const other = ["36:3:1", "36:3:2", "36:3:3", "36:4:1", "36:4:2", "36:4:3", "36:5:1", "36:5:2", "36:5:3"];

// A. the page in view
{
  const h = await open();
  await h.live();
  await h.run(0, 19);
  await h.pos(h.keys[30], h.keys[30]); await h.pos(h.keys[31], h.keys[30]); await h.p.waitForTimeout(300);
  ok(/^HELD خطأ · أكمل من/.test(await h.chip()), "ten words left out: stopped, and told it is a mistake: " + (await h.chip()));
  ok((await h.marks()) === `${h.keys[20]}=skipped_passage`, "one mistake, on the word waited for: " + (await h.marks()));
  ok(!(await h.has(h.keys[25], "said")) && !(await h.has(h.keys[30], "said")) && !(await h.has(h.keys[31], "said")), "what was left out and what was read elsewhere is not shown as read");
  ok(!(await h.toasts()).includes("تابع من هنا"), "no «تابع من هنا» any more: " + ((await h.toasts()) || "(no message)"));
  for (let i = 32; i <= 38; i++) await h.pos(h.keys[i], h.keys[30]);
  await h.p.waitForTimeout(300);
  ok(/^HELD/.test(await h.chip()) && (await h.marks()) === `${h.keys[20]}=skipped_passage` && /١/.test(await h.count()), "reading on elsewhere: still stopped, still one mistake: " + (await h.count()));
  await h.pos(h.keys[20], h.keys[20]); await h.pos(h.keys[21], h.keys[20]); await h.p.waitForTimeout(300);
  ok(!/HELD/.test(await h.chip()) && await h.has(h.keys[20], "said") && await h.has(h.keys[21], "said"), "the word waited for is read: the follow goes on: " + (await h.chip()));
  ok((await h.marks()) === `${h.keys[20]}=skipped_passage`, "and its mistake stays on it");
  // a word or two left out is only pointed out by the engine, as before: no stop
  await h.pos(h.keys[24], h.keys[20]); await h.p.waitForTimeout(200);
  ok(!/HELD/.test(await h.chip()), "two words left out do not stop the follow");
  await h.b.close();
}
// B. the ayahs hidden
{
  const h = await open({ veil: true });
  await h.live();
  await h.run(0, 19);
  await h.pos(h.keys[30], h.keys[30]); await h.pos(h.keys[31], h.keys[30]); await h.p.waitForTimeout(300);
  ok(/^HELD خطأ/.test(await h.chip()), "hidden ayahs: stopped: " + (await h.chip()));
  ok(await h.has(h.keys[20], "stop") && !(await h.has(h.keys[20], "m")) && !(await h.has(h.keys[20], "said")) && (await h.marks()) === "", "the word waited for is not given away: only its place is shown");
  const hidden = await h.p.evaluate((k) => getComputedStyle(document.querySelector(`#pager .w[data-k="${k}"]`)).color, h.keys[20]);
  ok(/rgba\(0, 0, 0, 0\)|transparent/.test(hidden), "(its letters stay hidden: " + hidden + ")");
  ok(/١/.test(await h.count()), "counted as one mistake: " + (await h.count()));
  const halves = await h.p.evaluate(() => [...document.querySelectorAll("#hint:not([hidden]) button")].map((b) => b.textContent.trim() + ":" + Math.round(b.getBoundingClientRect().width)));
  ok(halves.length === 2 && halves[0].startsWith("كلمة") && halves[1].startsWith("آية") && Math.abs(+halves[0].split(":")[1] - +halves[1].split(":")[1]) <= 2, "«افتح عليّ» shows its two halves side by side, the same size: " + halves.join(" "));
  await h.p.click('#hint [data-h="word"]'); await h.p.waitForTimeout(200);
  ok(await h.has(h.keys[20], "hint") && (await h.marks()) === `${h.keys[20]}=skipped_passage` && /١/.test(await h.count()), "«كلمة» opens the word; still the one mistake of its place, not a second: " + (await h.marks()) + " · " + (await h.count()));
  ok(/^HELD/.test(await h.chip()), "(still waiting for it to be read)");
  await h.pos(h.keys[20], h.keys[20]); await h.pos(h.keys[21], h.keys[20]); await h.p.waitForTimeout(200);
  ok(!/HELD/.test(await h.chip()), "read: the follow goes on");
  // «آية»: what is left of the ayah
  const [s0, a0] = h.keys[22].split(":").map(Number);
  const rest = h.keys.filter((k, i) => i >= 22 && k.startsWith(`${s0}:${a0}:`));
  await h.p.click('#hint [data-h="ayah"]'); await h.p.waitForTimeout(200);
  const opened = await h.p.evaluate((ks) => ks.filter((k) => document.querySelector(`#pager .w.hint[data-k="${k}"]`)).length, rest);
  ok(opened === rest.length && rest.length >= 1, `«آية» opens what is left of the ayah (${opened} of ${rest.length} words)`);
  await h.b.close();
}
// C. back at the stop, found late
{
  const h = await open({ veil: true });
  await h.live();
  await h.run(0, 19);
  await h.pos(h.keys[40], h.keys[40]); await h.pos(h.keys[41], h.keys[40]); await h.p.waitForTimeout(200);
  ok(/^HELD/.test(await h.chip()), "stopped at word 21");
  // not back: new evidence that begins far from the word waited for
  await h.pos(h.keys[36], h.keys[34]); await h.pos(h.keys[37], h.keys[34]); await h.p.waitForTimeout(200);
  ok(/^HELD/.test(await h.chip()), "evidence that begins fourteen words on is not a return");
  // back: the engine finds the place at its seventh word, with evidence from the fifth
  await h.pos(h.keys[26], h.keys[24]); await h.p.waitForTimeout(900); // (7.56: hidden, what lies between waits a moment)
  ok(!/HELD/.test(await h.chip()), "evidence that begins four words after the word waited for: the reciter is back: " + (await h.chip()));
  ok(await h.has(h.keys[20], "said") && await h.has(h.keys[23], "said") && await h.has(h.keys[26], "said"), "and the words from the one waited for count as read");
  ok((await h.marks()) === `${h.keys[20]}=skipped_passage`, "with the one mistake of the place: " + (await h.marks()));
  await h.b.close();
}
// D. a far place
{
  const h = await open();
  await h.live();
  await h.run(0, 19);
  await h.pos(other[0], other[0]); await h.pos(other[1], other[0]); await h.p.waitForTimeout(300);
  ok(/^HELD خطأ/.test(await h.chip()) && (await h.page()) === 562, "a far place is not followed: " + (await h.chip()));
  ok((await h.marks()) === `${h.keys[20]}=moved`, "a mistake of the place left: " + (await h.marks()));
  ok((await h.toasts()).includes("التنقّل"), "told where التنقّل is: " + (await h.toasts()));
  await h.p.click("#toast [data-roam]"); await h.p.waitForTimeout(400);
  ok((await h.p.textContent("#sheet-title")) === "وضع القراءة", "its word opens «وضع القراءة»");
  await h.p.click('#sheet [data-md="roam"]'); await h.p.waitForTimeout(200);
  await h.p.click("#sheet-x"); await h.p.waitForTimeout(300);
  ok((await h.settings()).jump === "follow", "التنقّل turned on");
  for (const k of other.slice(2, 6)) await h.pos(k, other[0]);
  await h.p.waitForTimeout(900);
  ok(!/HELD/.test(await h.chip()) && (await h.page()) === 440 && (await h.marks()) === "", "now the reading is followed where it is, and the move is no mistake: page " + (await h.page()) + ", marks " + ((await h.marks()) || "(none)"));
  await h.b.close();
}
// E. الأخطاء off
{
  const h = await open({ plain: true });
  await h.live();
  await h.run(0, 19);
  await h.pos(h.keys[30], h.keys[30]); await h.pos(h.keys[31], h.keys[30]); await h.p.waitForTimeout(300);
  ok(!/HELD/.test(await h.chip()) && await h.has(h.keys[25], "said") && (await h.marks()) === "", "الأخطاء off: words left out nearby are gone along with, as read: " + (await h.chip()));
  await h.pos(other[0], other[0]); await h.pos(other[1], other[0]); await h.p.waitForTimeout(300);
  ok(/^HELD للانتقال فعّل «التنقّل»/.test(await h.chip()) && (await h.page()) === 562 && (await h.marks()) === "" && (await h.count()) === "", "a far place is not followed, and is no mistake: " + (await h.chip()));
  await h.pos(h.keys[32], h.keys[32]); await h.pos(h.keys[33], h.keys[32]); await h.p.waitForTimeout(300);
  ok(!/HELD/.test(await h.chip()), "back at the place: goes on");
  await h.b.close();
}
// F. التنقّل on
{
  const h = await open({ jump: "follow" });
  await h.live();
  await h.run(0, 19);
  await h.pos(h.keys[40], h.keys[40]); await h.pos(h.keys[41], h.keys[40]); await h.p.waitForTimeout(300);
  await h.chk("x#1", "suspected", "skipped_passage", h.keys[20]); await h.chk("x#1", "confirmed", "skipped_passage", h.keys[20]);
  await h.p.waitForTimeout(300);
  ok(!/HELD/.test(await h.chip()) && await h.has(h.keys[41], "said") && !(await h.has(h.keys[30], "said")) && (await h.marks()) === "", "التنقّل: followed past twenty words, nothing counted for them: marks " + ((await h.marks()) || "(none)"));
  await h.pos(other[0], other[0]); await h.pos(other[1], other[0]); await h.pos(other[2], other[0]); await h.p.waitForTimeout(900);
  ok((await h.page()) === 440 && !/HELD/.test(await h.chip()), "and to another surah: page " + (await h.page()));
  // (a wrong word at the new place is still a mistake)
  await h.chk("y#2", "confirmed", "wrong_word", other[2]); await h.p.waitForTimeout(200);
  ok((await h.marks()) === `${other[2]}=wrong_word`, "mistakes of reading are still counted: " + (await h.marks()));
  await h.b.close();
}
// G. with no mushaf
{
  const h = await open({ veil: true, blind: true });
  await h.live();
  await h.run(0, 19);
  await h.pos(h.keys[30], h.keys[30]); await h.pos(h.keys[31], h.keys[30]); await h.p.waitForTimeout(400);
  ok(/^HELD خطأ/.test(await h.chip()) && await h.p.evaluate(() => document.querySelectorAll("#bl-text .bw.stop").length === 1 && document.querySelectorAll("#bl-text .bw:not(.stop)").length === 20), "no mushaf: the running text shows the place of the stop after the twenty words read");
  await h.p.click('#hint [data-h="word"]'); await h.p.waitForTimeout(300);
  ok(await h.p.evaluate(() => document.querySelectorAll("#bl-text .bw.stop").length === 0 && document.querySelectorAll("#bl-text .bw").length === 21), "«كلمة» shows the word in its place");
  await h.pos(h.keys[20], h.keys[20]); await h.pos(h.keys[21], h.keys[20]); await h.p.waitForTimeout(900);
  ok(!/HELD/.test(await h.chip()) && await h.p.evaluate(() => document.querySelectorAll("#bl-text .bw").length === 22), "read: goes on");
  await h.b.close();
}
// H. the sheet, the word above the microphone, and «قراءة فقط» of before
{
  const h = await open();
  ok((await h.p.textContent("#pron")).includes("وضع القراءة") && (await h.p.getAttribute("#pron", "aria-pressed")) === "false" && await h.p.locator("#mode-tag").isHidden(), "the bar's button is «وضع القراءة»; nothing on the microphone in the usual mode");
  await h.p.click("#pron"); await h.p.waitForTimeout(300);
  const sw = () => h.p.evaluate(() => [...document.querySelectorAll("#sheet [data-md]")].map((b) => b.dataset.md + "=" + b.getAttribute("aria-checked")).join(" "));
  ok((await h.p.textContent("#sheet-title")) === "وضع القراءة" && (await sw()) === "mistakes=true pron=false roam=false verifier=false", "its switches, as the owner set them (and «مدقّق الكلمات» off): " + (await sw()));
  ok(/قد يخطّئ الصحيح/.test(await h.p.textContent("#sheet")), "«مدقّق الكلمات» carries its one-line note (7.32: shortened)");
  await h.p.click('#sheet [data-md="verifier"]'); await h.p.waitForTimeout(150);
  ok((await h.settings()).verifier === true, "«مدقّق الكلمات» can be turned on from here");
  await h.p.click('#sheet [data-md="verifier"]'); await h.p.waitForTimeout(150);
  await h.p.click('#sheet [data-md="mistakes"]'); await h.p.click('#sheet [data-md="roam"]'); await h.p.waitForTimeout(200);
  const st = await h.settings();
  ok(st.plain === true && st.jump === "follow" && st.verifier === false && (await sw()) === "mistakes=false pron=false roam=true verifier=false", "turned and kept: " + (await sw()));
  await h.p.click("#sheet-x"); await h.p.waitForTimeout(300);
  ok((await h.p.textContent("#mode-tag")) === "قراءة حرّة" && (await h.p.getAttribute("#pron", "aria-pressed")) === "true", "a word on the microphone says the mode is not the usual one: " + (await h.p.textContent("#mode-tag")));
  // a long press on the microphone changes nothing now
  const m = await h.p.locator("#mic").boundingBox();
  await h.p.mouse.move(m.x + m.width / 2, m.y + m.height / 2); await h.p.mouse.down(); await h.p.waitForTimeout(800); await h.p.mouse.up(); await h.p.waitForTimeout(300);
  ok((await h.settings()).plain === true, "a long press on the microphone no longer switches anything");
  await h.p.evaluate(() => { if (document.getElementById("mic").classList.contains("live") || document.body.classList.contains("live")) document.getElementById("mic").click(); });
  // the settings point to it
  await h.p.waitForTimeout(1500);
  await h.p.click("#set-top"); await h.p.waitForTimeout(400);
  ok(await h.p.evaluate(() => !!document.getElementById("mode-open") && !document.querySelector('#sheet [data-sw="plain"]') && !document.querySelector('#sheet [data-seg="jump"]') && !document.querySelector('#sheet [data-seg="hint"]')), "the settings have one row that opens it, in place of «قراءة فقط», «إذا نسيت آية» and «الفتح عليك»");
  await h.b.close();
}
{
  const h = await open({ plain: true }, 562, { "tasmee.modeV": null });
  await h.p.waitForTimeout(1500);
  const st = await h.settings();
  ok(st.plain === true && st.jump === "follow", "whoever had «قراءة فقط» keeps it as الأخطاء off + التنقّل on");
  ok((await h.toasts()).includes("وضع القراءة"), "and is shown once where it is now: " + (await h.toasts()));
  await h.b.close();
}
// I. going back
{
  const h = await open();
  await h.live();
  await h.run(0, 59);
  // thirty words back, read again: followed once three words in a row are heard there
  for (let i = 30; i <= 34; i++) await h.pos(h.keys[i], h.keys[30]);
  await h.p.waitForTimeout(300);
  ok(!/HELD/.test(await h.chip()) && (await h.marks()) === "", "thirty words back is reading again, not a mistake: " + (await h.chip()));
  await h.b.close();
}
{
  const h = await open({}, 563);
  const prev = await h.p.evaluate(() => window.pageKeys(562));
  await h.live();
  await h.run(0, 29);
  // back to the page before, a page away
  for (let i = 5; i <= 8; i++) await h.pos(prev[i], prev[5]);
  await h.p.waitForTimeout(300);
  ok(/^HELD خطأ/.test(await h.chip()) && (await h.page()) === 563, "a page back is another place: not followed: " + (await h.chip()));
  await h.b.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
