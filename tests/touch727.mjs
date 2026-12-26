// 7.27: a short tap (hiding or showing the bars) does not hold the follow back (the owner: «أضغط أخفي الشريط،
// بعدين ما يتحرك معي»); scrolling or a long press does, until a few seconds after the finger is lifted.
// The same in the running text with no mushaf; and a reciter looking at another page is not pulled back at once.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(settings, page = 50, seed = {}) {
  const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
  // (a phone's screen: a finger that scrolls is not a mouse that drags, and gives no click when it is lifted)
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([settings, page, seed]) => {
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, mushaf: "app", ...settings })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
  }, [settings, page, seed]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y]) => ({ x, y })) });
  const keys = await p.evaluate((pg) => window.pageKeys(pg), page);
  let t = 1000;
  const h = {
    b, p, keys,
    pos: (k) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] }),
    read: async (from, to) => { for (const k of keys.slice(Math.floor(keys.length * from), Math.floor(keys.length * to))) await h.pos(k); await p.waitForTimeout(900); },
    page: () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p),
    bare: () => p.evaluate(() => document.body.classList.contains("bare")),
    live: async () => { await p.tap("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500); },
    tap: async (x, y) => { await touch("touchStart", [[x, y]]); await p.waitForTimeout(60); await touch("touchEnd", []); await p.waitForTimeout(500); },
    // a finger moved over the screen: dx, dy is how far it goes (up the screen = further down the page)
    swipe: async (x, y, dx, dy) => { await touch("touchStart", [[x, y]]); for (let i = 1; i <= 8; i++) { await touch("touchMove", [[x + (dx * i) / 8, y + (dy * i) / 8]]); await p.waitForTimeout(25); } await touch("touchEnd", []); await p.waitForTimeout(500); },
    touch,
    hold: async (x, y, ms) => { await touch("touchStart", [[x, y]]); await p.waitForTimeout(ms); await touch("touchEnd", []); await p.waitForTimeout(300); },
  };
  return h;
}
// 1. the enlarged page: the word being read is kept in view
{
  const h = await open({ fontScale: 1.6 });
  // is the word being read inside what shows of the page?
  const inView = () => h.p.evaluate(() => { const w = document.querySelector("#pager .w.cur"); if (!w) return null; const b = w.closest(".pg-body").getBoundingClientRect(), r = w.getBoundingClientRect(), y = r.top + r.height / 2; return y > b.top + 4 && y < Math.min(b.bottom, innerHeight) - 4; });
  await h.live();
  await h.read(0, 0.4);
  ok(await inView(), "the enlarged page follows the reading");
  const b0 = await h.bare();
  await h.tap(200, 300);
  ok((await h.bare()) !== b0, "a short tap hides the bars");
  await h.read(0.4, 0.62);
  ok(await inView(), "after a short tap the page still follows the reading");
  await h.tap(200, 300);
  await h.read(0.62, 0.66);
  ok(await inView() && (await h.bare()) === b0, "and after the tap that brings the bars back");
  // a finger that scrolls the page back a little, to look at what was read
  await h.swipe(200, 300, 0, 160);
  await h.read(0.66, 0.88);
  ok((await inView()) === false, "scrolled by hand: the reading goes on and the page stays where the reciter put it");
  await h.tap(200, 300); await h.tap(200, 300);
  await h.read(0.88, 0.93);
  ok((await inView()) === false, "short taps meanwhile do not bring the follow back early");
  await h.p.waitForTimeout(4200);
  await h.read(0.93, 1);
  ok(await inView(), "a few seconds after the last scroll it follows again");
  await h.b.close();
}
// (a finger kept on a word, as when marking a mistake, holds the page too)
{
  const h = await open({ fontScale: 1.6 });
  const inView = () => h.p.evaluate(() => { const w = document.querySelector("#pager .w.cur"); if (!w) return null; const b = w.closest(".pg-body").getBoundingClientRect(), r = w.getBoundingClientRect(), y = r.top + r.height / 2; return y > b.top + 4 && y < Math.min(b.bottom, innerHeight) - 4; });
  await h.live();
  await h.read(0, 0.4);
  await h.hold(200, 300, 430);
  await h.read(0.4, 0.7);
  ok((await inView()) === false, "a finger kept on the page for a moment: it stays");
  await h.p.waitForTimeout(4200);
  await h.read(0.7, 0.75);
  ok(await inView(), "and follows again a few seconds later");
  await h.b.close();
}
// (7.28: the same with the ayahs hidden, where a recital from memory is read)
{
  const h = await open({ fontScale: 1.6, veil: true });
  const inView = () => h.p.evaluate(() => { const w = document.querySelector("#pager .w.cur"); if (!w) return null; const b = w.closest(".pg-body").getBoundingClientRect(), r = w.getBoundingClientRect(), y = r.top + r.height / 2; return y > b.top + 4 && y < Math.min(b.bottom, innerHeight) - 4; });
  await h.live();
  await h.read(0, 0.4);
  ok(await inView(), "ayahs hidden: the page follows the reading");
  await h.tap(200, 300);
  await h.read(0.4, 0.6);
  ok(await inView(), "a short tap: it still follows");
  await h.tap(200, 300);
  await h.swipe(200, 300, 0, 160);
  await h.read(0.6, 0.85);
  ok((await inView()) === false, "scrolled by hand: it stays");
  await h.p.waitForTimeout(4200);
  await h.read(0.85, 0.95);
  ok(await inView(), "and follows again a few seconds later");
  await h.b.close();
}
// 2. the running text with no mushaf
{
  const h = await open({ veil: true, blind: true, fontScale: 1.6 }, 50);
  await h.live();
  const at = () => h.p.evaluate(() => { const b = document.getElementById("bl-text"); return [Math.round(b.scrollTop), b.scrollHeight - b.clientHeight, b.querySelectorAll(".bw").length]; });
  ok(await h.p.evaluate(() => document.body.classList.contains("blind")), "reciting with no mushaf");
  await h.read(0, 0.7);
  const [y0, max0, n0] = await at();
  ok(max0 > 40 && max0 - y0 < 4, `the running text keeps to its last word: ${y0} of ${max0}`);
  const box = await h.p.evaluate(() => { const r = document.getElementById("bl-text").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await h.tap(box[0], box[1]);
  await h.read(0.7, 0.8);
  const [y1, max1, n1] = await at();
  ok(n1 > n0 && max1 - y1 < 4, `a short tap: it still keeps to the last word (${y1} of ${max1})`);
  // a finger moving down the screen shows what was read before
  await h.swipe(box[0], box[1], 0, 180);
  const [y2] = await at();
  await h.read(0.8, 0.9);
  const [y3, max3, n3] = await at();
  ok(y2 < max1 - 60 && Math.abs(y3 - y2) < 4 && n3 > n1 && max3 - y3 > 60, `scrolled back by hand: it stays where the reciter put it (${y3} of ${max3})`);
  await h.p.waitForTimeout(4200);
  await h.read(0.9, 1);
  const [y4, max4] = await at();
  ok(max4 - y4 < 4, `a few seconds later it keeps to the last word again (${y4} of ${max4})`);
  await h.b.close();
}
// 2b. (7.57, the owner: «لو لمست الشاشة تبدأ تنزل والشاشة ما تنزل معي، ولو حركت شوي فوق ما يرجع»: a touch, a finger left on
// it or a small slip changes nothing; pulled up clearly, it comes back by itself, with nothing more read; and the line
// being read stands at about two thirds of the height)
for (const bare of [false, true]) {
  const nm = bare ? "full screen: " : "";
  const h = await open({ veil: true, blind: true }, 50);
  await h.live();
  const g = () => h.p.evaluate(() => { const b = document.getElementById("bl-text"), r = b.getBoundingClientRect(), w = [...b.querySelectorAll(".bw")].at(-1).getBoundingClientRect(); return { off: Math.round(b.scrollHeight - b.clientHeight - b.scrollTop), at: +(((w.top + w.bottom) / 2 - r.top) / r.height).toFixed(2), top: Math.round(b.scrollTop), n: b.querySelectorAll(".bw").length }; });
  if (bare) { await h.p.evaluate(() => document.body.classList.add("bare")); await h.p.waitForTimeout(400); }
  await h.read(0, 0.6);
  const box = await h.p.evaluate(() => { const r = document.getElementById("bl-text").getBoundingClientRect(); return [r.left + 40, r.top + r.height * 0.4]; });
  const a0 = await g();
  ok(a0.off < 4 && a0.top > 60 && a0.at > 0.52 && a0.at < 0.7, nm + "the line being read is at about two thirds: " + JSON.stringify(a0));
  await h.p.screenshot({ path: `/tmp/touch727-blind${bare ? "-bare" : ""}.png` });
  // a small slip of the finger, nothing read after it
  await h.touch("touchStart", [[box[0], box[1]]]); for (let i = 1; i <= 6; i++) { await h.touch("touchMove", [[box[0], box[1] + i * 9]]); await h.p.waitForTimeout(25); }
  const mid = await g(); await h.touch("touchEnd", []); await h.p.waitForTimeout(700);
  const a1 = await g();
  ok(mid.off > 15 && a1.off < 4, nm + "a small slip of the finger: back at once, nothing read: " + JSON.stringify([mid, a1]));
  // a finger left resting on the text while the reading goes on
  await h.touch("touchStart", [[box[0], box[1]]]); await h.p.waitForTimeout(800);
  await h.read(0.6, 0.75); const a2 = await g();
  ok(a2.off < 4 && a2.top > a1.top + 30, nm + "a finger left on the text: it goes on with the reading: " + JSON.stringify(a2));
  await h.touch("touchEnd", []); await h.p.waitForTimeout(300); await h.p.keyboard.press("Escape"); await h.p.waitForTimeout(300);
  // pulled up clearly: left there while more is read, then back by itself
  await h.swipe(box[0], box[1], 0, 200); const b0 = await g();
  await h.read(0.75, 0.8); const b1 = await g();
  ok(b0.off > 100 && Math.abs(b1.top - b0.top) < 4 && b1.n > b0.n, nm + "pulled up clearly: it stays there while the reading goes on: " + JSON.stringify([b0, b1]));
  await h.p.waitForTimeout(3600); const b2 = await g();
  ok(b2.off < 4, nm + "and comes back by itself a few seconds later: " + JSON.stringify(b2));
  await h.b.close();
}
// 3. looking at another page while reciting: not pulled back under the finger, back with the reading a moment later
{
  const h = await open({}, 50);
  await h.live();
  await h.read(0, 0.3);
  ok((await h.page()) === 50, "reciting on page 50");
  // (the pages run right to left: a finger moving left shows the page before)
  await h.swipe(300, 400, -220, 0);
  await h.p.waitForTimeout(700);
  const away = await h.page();
  await h.read(0.3, 0.4);
  ok(away !== 50 && (await h.page()) === away, `turned to page ${away} by hand: the reading goes on and the page is left alone`);
  await h.p.waitForTimeout(3600);
  await h.read(0.4, 0.5);
  ok((await h.page()) === 50, "a few seconds later the page goes back to the reading");
  await h.b.close();
}
// 4. (7.28) inside a quiz, where the question is recited as running text: the same
{
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const plan = { enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: false, near: "quiz", far: "off", maxNew: 1, maxNear: -1, maxFar: 5, qnNear: 2, qlenNear: 4 }, day: { key, newPages: [540], reps: {}, nearDone: [531, 532, 533], farPages: [], farDone: [] } };
  const h = await open({ fontScale: 1.6 }, 3, { "tasmee.hifz": JSON.stringify(plan) });
  await h.p.tap('[data-open="hifzhub"]'); await h.p.waitForTimeout(400); await h.p.tap('[data-f="hifz"]'); await h.p.waitForTimeout(400);
  await h.p.tap('[data-quiz="near"]');
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await h.p.waitForTimeout(600);
  const q = await h.p.evaluate(() => window.quizNow());
  let t = 1000;
  const read = async (from, to) => {
    for (const k of q.keys.slice(Math.floor(q.keys.length * from), Math.floor(q.keys.length * to))) await h.p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(q.keys[0]), end: W(k) } }] });
    await h.p.waitForTimeout(900);
  };
  const at = () => h.p.evaluate(() => { const b = document.getElementById("bl-text"); return [Math.round(b.scrollTop), b.scrollHeight - b.clientHeight, b.querySelectorAll(".bw").length]; });
  ok(await h.p.evaluate(() => document.body.classList.contains("blind") && !!document.querySelector("#cue.big")), `a quiz: its question above, recited with no mushaf (${q.keys.length} words)`);
  await read(0, 0.6);
  const [y0, max0, n0] = await at();
  ok(max0 > 40 && max0 - y0 < 4, `in a quiz the running text keeps to its last word: ${y0} of ${max0}`);
  const box = await h.p.evaluate(() => { const r = document.getElementById("bl-text").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await h.tap(box[0], box[1]);
  await read(0.6, 0.7);
  const [y1, max1, n1] = await at();
  ok(n1 > n0 && max1 - y1 < 4, `a short tap: it still keeps to the last word (${y1} of ${max1})`);
  await h.swipe(box[0], box[1], 0, 180);
  const [y2] = await at();
  await read(0.7, 0.8);
  const [y3, max3, n3] = await at();
  ok(y2 < max1 - 60 && Math.abs(y3 - y2) < 4 && n3 > n1 && max3 - y3 > 60, `scrolled back by hand: it stays where the reciter put it (${y3} of ${max3})`);
  await h.p.waitForTimeout(4200);
  await read(0.8, 0.9);
  const [y4, max4] = await at();
  ok(max4 - y4 < 4, `a few seconds later it keeps to the last word again (${y4} of ${max4})`);
  await h.b.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
