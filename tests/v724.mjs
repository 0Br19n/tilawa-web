// 7.24: a question never fits two places; a word left out is a mistake; after each question its mistakes are reviewed
// (removed, or added by a tap on the word); listening from…to by page, surah, juz; repeats to 50 with ∞ beside
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: false, near: "quiz", far: "off", maxNew: 1, maxNear: -1, maxFar: 5, qnNear: 2, qlenNear: 1 }, day: { key, newPages: [540], reps: {}, nearDone: [531, 532, 533], farPages: [], farDone: [] } }));
});
await p.route(/\.mp3$/, (r) => r.abort());
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
// 1. حمٓ ۝ والكتاب المبين (الزخرف، الدخان): the surah is named
const z = await p.evaluate(() => [window.quizPromptOf(43, 2), window.quizPromptOf(44, 2), window.quizPromptOf(2, 255)]);
ok(z[0].sura && /زخرف/.test(z[0].sura.replace(/[\u064B-\u0652]/g, "")) && /دخان/.test(z[1].sura.replace(/[\u064B-\u0652]/g, "")) && !z[2].sura, "a question that fits two places names its surah: " + JSON.stringify(z.map((x) => x.sura ?? "-")));
// 2. the quiz: a single word left out is a mistake; the review after the question
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const liveOn = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const idle = () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 });
const pos = (k, from) => { const [s, a, w] = k.split(":").map(Number); return p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from.split(":").map(Number)), end: W(s, a, w) } }] }); };
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(600);
ok(/اضغط مطوّلاً/.test(await txt("#cue")), "the question's line says how to mark a missed mistake");
const q = await p.evaluate(() => window.quizNow());
const gap = q.keys[5];
for (const [i, k] of q.keys.entries()) {
  if (i === 5) continue;
  await pos(k, i < 5 ? q.keys[0] : q.keys[6]);
  if (i === 7) { await p.waitForTimeout(400); ok(await p.evaluate((k) => !!document.querySelector(`#pager .w.skipped_passage[data-k="${k}"]`), gap), "a single word passed over is marked at once, while reciting"); }
}
await idle(); await p.waitForTimeout(800);
ok((await p.locator("#ask .exres").count()) === 1 && /انتهيت من السؤال ١ من ٢/.test(await txt("#ask")), "after the question: its review");
ok((await p.locator(`#ask [data-x="${gap}"]`).count()) === 1, "the one word left out is listed as a mistake");
ok(await p.evaluate((k) => !!document.querySelector(`#pager .w.m[data-k="${k}"], #pager .w.skipped_passage[data-k="${k}"]`), gap), "…and marked in its place (not hidden)");
await p.click(`#ask [data-x="${gap}"]`); await p.waitForTimeout(200);
ok(await p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), gap), "its mistake removed, the word stays in view where it is");
ok((await p.locator("#ask .ex-errs li").count()) === 0 && /الأخطاء|أخطاؤك إلى الآن: ٠/.test(await txt("#ask")), "✕ takes it off: " + (await txt("#ask")).match(/أخطاؤك إلى الآن: \S+/)?.[0]);
const view0 = await p.evaluate(() => [document.body.className.match(/\bveiled\b|\bblind\b/g)?.join(" "), document.querySelector("#pager")?.scrollLeft]);
await p.click("#ask [data-add]"); await p.waitForTimeout(300);
ok(JSON.stringify(await p.evaluate(() => [document.body.className.match(/\bveiled\b|\bblind\b/g)?.join(" "), document.querySelector("#pager")?.scrollLeft])) === JSON.stringify(view0) && await p.locator("#top").isHidden() && await p.locator("#dock").isHidden(), "«أضف خطأ» stays in the view recited in, nothing else to tap: " + view0);
await p.evaluate(() => window.onBack()); await p.waitForTimeout(250);
ok((await p.locator("#pick-bar").count()) === 0 && await p.locator("#ask").isVisible() && !!(await p.evaluate(() => window.quizNow())), "the phone's back: to the window of mistakes, the quiz goes on");
await p.click("#ask [data-add]"); await p.waitForTimeout(300);
ok((await p.locator("#pick-bar").isVisible()) && (await p.locator("#ask").isHidden()), "«أضف خطأ»: the window steps aside, a line says to tap the word");
await p.screenshot({ path: "/tmp/v724-pick.png" });
const tgt = q.keys[2];
// (with no mushaf, the word is tapped in the running text the question was recited in)
const sel = (await p.evaluate(() => document.body.classList.contains("blind"))) ? `#bl-text [data-k="${tgt}"]` : `#pager .w[data-k="${tgt}"]`;
await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: "center" }), sel); await p.waitForTimeout(150);
await p.click(sel); await p.waitForTimeout(300);
ok((await p.locator("#pick-bar").count()) === 0 && (await p.locator(`#ask [data-x="${tgt}"]`).count()) === 1 && /أخطاؤك إلى الآن: ١/.test(await txt("#ask")), "the tapped word is added to the question's mistakes");
await p.screenshot({ path: "/tmp/v724-review.png" });
await p.click('#ask [data-a="yes"]'); await liveOn(); await p.waitForTimeout(600);
const q2 = await p.evaluate(() => window.quizNow());
for (const k of q2.keys) await pos(k, q2.keys[0]);
await idle(); await p.waitForTimeout(800);
ok(/انتهى/.test(await txt("#ask")) && (await p.locator(".exres [data-add]").count()) === 1 && (await p.locator(`.exres [data-x="${tgt}"]`).count()) === 1, "the result keeps the added one, and has «أضف خطأ» too");
await p.click(".exres [data-ok]"); await p.waitForTimeout(400);
ok(await p.evaluate((k) => JSON.parse(localStorage.getItem("tasmee.sessions")).some((s) => s.mistakes.some((m) => `${m.s}:${m.a}:${m.w}` === k)), tgt), "the added mistake is in the history");
// 3. listening: from…to, here at first
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
await p.evaluate(() => window.goPage?.(50)); 
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(500);
const pg = await p.evaluate(() => document.querySelector("#pager .page.cur, #pager .page")?.dataset.page);
const uv = () => p.evaluate(() => [document.getElementById("ls-uf").value, document.getElementById("ls-ut").value]);
ok(await p.evaluate(() => document.querySelector("#ls-by .on")?.dataset.v === "range"), "it opens on «مقطع»");
await p.click('#ls-by [data-v="page"]'); await p.waitForTimeout(150);
let [f, to] = await uv();
ok(f === to && (await txt("#ls-what")).includes("صفحة واحدة"), `page: from and to are the page one is on (${f}): ${await txt("#ls-what")}`);
await p.selectOption("#ls-ut", String(+f + 2)); await p.waitForTimeout(150);
ok(/٣ صفحات/.test(await txt("#ls-what")), "to two pages on: " + await txt("#ls-what"));
await p.click('#ls-by [data-v="surah"]'); await p.waitForTimeout(150);
[f, to] = await uv(); ok(f === to && ["53", "54", "55"].includes(f) && /سورة واحدة/.test(await txt("#ls-what")), "surah: the one one is in: " + f + " " + await txt("#ls-what"));
await p.selectOption("#ls-uf", "60"); await p.waitForTimeout(150);
[f, to] = await uv(); ok(f === "60" && to === "60", "a start after the end moves the end along");
await p.click('#ls-by [data-v="juz"]'); await p.waitForTimeout(150);
await p.selectOption("#ls-ut", "29"); await p.waitForTimeout(150);
ok(/٣ أجزاء/.test(await txt("#ls-what")), "juz 1 to 3: " + await txt("#ls-what"));
ok(await p.evaluate(() => document.getElementById("ls-seg-r").max) === "50", "the slider goes to 50");
const infx = await p.evaluate(() => { const r = document.getElementById("ls-seg-r").getBoundingClientRect(), i = document.getElementById("ls-seg-inf").getBoundingClientRect(); return Math.abs((r.top + r.height / 2) - (i.top + i.height / 2)) < 6; });
ok(infx, "∞ is on the slider's line");
await p.click("#ls-seg-inf"); await p.waitForTimeout(100);
ok((await txt("#ls-seg-o")) === "بلا نهاية" && await p.evaluate(() => document.getElementById("ls-seg-r").style.getPropertyValue("--p") === "100%"), "∞: the slider fills");
await p.screenshot({ path: "/tmp/v724-listen.png" });
await p.$eval("#ls-seg-r", (r) => { r.value = "30"; r.dispatchEvent(new Event("input")); });
ok((await txt("#ls-seg-o")) === "٣٠ مرة" && !(await p.evaluate(() => document.getElementById("ls-seg-inf").classList.contains("on"))), "moving the slider ends ∞: " + await txt("#ls-seg-o"));
// − and +: one at a time, held they run on; at ∞, − comes back to the count
for (let i = 0; i < 3; i++) await p.click("#ls-seg-p");
ok((await txt("#ls-seg-o")) === "٣٣ مرة", "+ three times: " + await txt("#ls-seg-o"));
await p.click("#ls-seg-m");
ok((await txt("#ls-seg-o")) === "٣٢ مرة", "−: " + await txt("#ls-seg-o"));
const mb = await p.locator("#ls-seg-p").boundingBox();
await p.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2); await p.mouse.down(); await p.waitForTimeout(2600); await p.mouse.up();
ok((await txt("#ls-seg-o")) === "٥٠ مرة" && await p.evaluate(() => document.getElementById("ls-seg-p").disabled), "+ held runs up to 50 and stops: " + await txt("#ls-seg-o"));
await p.click("#ls-seg-inf"); await p.click("#ls-seg-m");
ok((await txt("#ls-seg-o")) === "٥٠ مرة", "− at ∞: back to the count");
await p.screenshot({ path: "/tmp/v724-step.png" });
// 4. the player's repeat: 1, 2, 3 … 10, ∞; held: the slider
await p.click("#ls-go"); await p.waitForTimeout(600);
await p.evaluate(() => { document.getElementById("player").hidden = false; });
const rep = () => txt("#pl-rep");
const seen = [await rep()];
for (let i = 0; i < 11; i++) { await p.click("#pl-rep"); seen.push(await rep()); }
ok(seen.join(" ") === "×١ ×٢ ×٣ ×٤ ×٥ ×٦ ×٧ ×٨ ×٩ ×١٠ ×∞ ×١", "taps: " + seen.join(" "));
const bx = await p.locator("#pl-rep").boundingBox();
await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(650); await p.mouse.up(); await p.waitForTimeout(200);
ok((await p.locator("#rep-pop").count()) === 1 && (await rep()) === "×١", "held: the slider opens (and the tap did not count)");
await p.$eval("#rp-r", (r) => { r.value = "17"; r.dispatchEvent(new Event("input")); });
ok((await rep()) === "×١٧", "the slider sets the count: " + await rep());
await p.screenshot({ path: "/tmp/v724-pop.png" });
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
