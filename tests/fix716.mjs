// 7.16: (1) a like phrase heard in an earlier ayah for a word or two does not take the page back, and the word said
// wrongly is marked; three words in a row there are followed. (2) a long press takes a take's mistake off at once.
// (3) a take of the wird does not go on into a page outside it. (4) hidden ayahs show no past mistakes.
// (5) full screen: the wird's line covers nothing of the page.   node fix716.mjs
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
async function open(page, extra = {}, plan = null) {
  const p = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 }); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  await p.addInitScript(([page, extra, plan]) => {
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1)?.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.page", String(page));
    localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, theme: "dark", ...extra }));
    if (plan) { const d = new Date(); plan.day.key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; localStorage.setItem("tasmee.hifz", JSON.stringify(plan)); }
  }, [page, extra, plan]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
  let t = 1000;
  p.pos = async (s, a, w) => { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(s, a, 1), end: W(s, a, w) } }], location: W(s, a, w) }); await p.waitForTimeout(60); };
  p.marks = () => p.evaluate(() => [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].filter((c) => !["w", "m", "said", "cur", "seg-end"].includes(c) && !/^h\d$/.test(c)).join(",")).join(" "));
  p.cur = () => p.evaluate(() => document.querySelector("#pager .w.cur")?.dataset.k);
  p.mic = async () => { await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); };
  return p;
}
// ---- 1: غافر 59 «لا يؤمنون» said as «لا يعلمون» of ayah 57
{
  const p = await open(474); await p.mic();
  for (let w = 1; w <= 13; w++) await p.pos(40, 58, w);   // (58 is on page 473/474)
  for (let w = 1; w <= 10; w++) await p.pos(40, 59, w);
  const pg0 = await p.evaluate(() => localStorage.getItem("tasmee.page"));
  await p.pos(40, 57, 11); await p.pos(40, 57, 12);
  ok((await p.cur()) === "40:59:10", "two words heard in ayah 57: the place stays at 40:59:10 (" + (await p.cur()) + ")");
  for (let w = 1; w <= 4; w++) await p.pos(40, 60, w);
  await p.waitForTimeout(1100); // (7.40: words heard after one passed over wait a moment before they show)
  ok(/40:59:11=wrong_word/.test(await p.marks()), "«يؤمنون» is marked wrong [" + (await p.marks()) + "]");
  ok((await p.cur()) === "40:60:4" && !(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), "and the reading goes on in ayah 60, not stopped");
  // going back for real: three words in a row are followed
  await p.pos(40, 59, 1); await p.pos(40, 59, 2);
  ok((await p.cur()) === "40:60:4", "back in 59 for two words: not followed yet");
  await p.pos(40, 59, 3);
  ok((await p.cur()) === "40:59:3", "a third word in a row: followed back (repeating is allowed)");
  // 2: long press on the mistake takes it off, with no sheet
  await p.evaluate(() => { const w = document.querySelector('#pager .w[data-k="40:59:11"]'); const r = w.getBoundingClientRect(); const o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, pointerType: "touch", isPrimary: true }; w.dispatchEvent(new PointerEvent("pointerdown", o)); setTimeout(() => w.dispatchEvent(new PointerEvent("pointerup", o)), 800); });
  await p.waitForTimeout(1200);
  ok(!/40:59:11/.test(await p.marks()) && (await p.evaluate(() => document.getElementById("sheet").hidden)), "a long press on it: gone at once, no sheet [" + (await p.marks()) + "]");
  ok(p.errs.length === 0, "no page errors " + p.errs.join("|")); await p.close();
}
// ---- 3 + 5: the wird's new page 458 only; reading on into 459 is not followed; full screen keeps the page clear of the line
{
  const plan = { enabled: true, start: 458, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: [], cursor: 459, lastRev: {}, method: "page", day: { key: "", newPages: [458], reps: {}, nearDone: [], farPages: [], farDone: [] } };
  const p = await open(458, {}, plan);
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500); await p.click("#hz-go");
  await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(800);
  for (let w = 1; w <= 6; w++) await p.pos(39, 1, w);
  for (let w = 1; w <= 10; w++) await p.pos(39, 2, w); // (all of them: a word passed over stops the reading, 7.57)
  // full screen
  await p.evaluate(() => document.querySelector("#pager .slide .w").closest(".slide").dispatchEvent(new Event("x")));
  await p.mouse.click(180, 400); await p.waitForTimeout(3200);
  const g = await p.evaluate(() => { const c = document.getElementById("cue").getBoundingClientRect(); const s = [...document.querySelectorAll("#pager .slide")].find((x) => x.querySelector('.w[data-k="39:1:1"]')); const tops = [...s.querySelectorAll(".w")].map((w) => w.getBoundingClientRect().top); return { bare: document.body.classList.contains("bare"), cueBottom: Math.round(c.bottom), cueShown: c.height > 0, firstWordTop: Math.round(Math.min(...tops)) }; });
  ok(g.bare && g.cueShown && g.firstWordTop >= g.cueBottom, "full screen: the first line starts under the wird's line " + JSON.stringify(g));
  await p.screenshot({ path: "/tmp/f716-bare.png" });
  // on into page 459 (39:6 is its first ayah)
  for (let w = 1; w <= 5; w++) await p.pos(39, 6, w);
  await p.waitForTimeout(1300);
  const st = await p.evaluate(() => ({ page: localStorage.getItem("tasmee.page"), txt: document.getElementById("live-txt").textContent, held: document.getElementById("live-chip").classList.contains("held") }));
  ok(st.page === "458" && st.held && /خارج الورد/.test(st.txt) && !(await p.evaluate(() => document.getElementById("go-here"))), "reading on into 459 is not followed: still page 458, and told so " + JSON.stringify(st));
  await p.screenshot({ path: "/tmp/f716-out.png" });
  await p.pos(39, 3, 1); await p.pos(39, 3, 2); await p.waitForTimeout(300);
  ok(!(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), "back on the page: the notice is gone");
  ok(p.errs.length === 0, "no page errors " + p.errs.join("|")); await p.close();
}
// ---- 4: hidden ayahs show no past mistakes
{
  const p = await b.newPage({ viewport: { width: 360, height: 780 } });
  await p.addInitScript(() => { localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.page", "458"); localStorage.setItem("tasmee.settings", JSON.stringify({ veil: true, heat: true })); localStorage.setItem("tasmee.wscore", JSON.stringify({ "39:4:3": 4 })); });
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
  const r = await p.evaluate(() => { const w = document.querySelector('#pager .w[data-k="39:4:3"]'); const cs = getComputedStyle(w); return { cls: w.className, bg: cs.backgroundImage, veiled: document.body.classList.contains("veiled"), heat: document.body.classList.contains("show-heat") }; });
  ok(r.veiled && r.heat && /h\d/.test(r.cls) && r.bg === "none", "ayahs hidden with past mistakes shown: the hidden word has no colour " + JSON.stringify(r));
  await p.close();
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed");
