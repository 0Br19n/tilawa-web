// the summary sheet's pages and "راجع أخطاء اليوم", the review's two tabs, and اختبرني's reason line
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage(); p.setDefaultTimeout(5000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const now = Date.now(), D = 86400000;
  const m = (s, a, w, text, cls = "wrong_word") => ({ s, a, w, text, cls });
  localStorage.setItem("tasmee.sessions", JSON.stringify([
    { id: "1", start: now - 3 * D, ms: 60000, mode: "free", ayahs: [8, 9, 10], mistakes: [m(2, 2, 3, "رَيْبَ")] },
    { id: "2", start: now - 3600000, ms: 90000, mode: "free", ayahs: [8, 9, 10, 11], mistakes: [m(2, 3, 5, "ٱلصَّلَوٰةَ", "omitted_word"), m(2, 4, 2, "يُؤْمِنُونَ")] },
    { id: "3", start: now - 600000, ms: 30000, mode: "free", ayahs: [9, 10], mistakes: [m(2, 3, 5, "ٱلصَّلَوٰةَ", "omitted_word")] },
  ]));
  localStorage.setItem("tasmee.wscore", JSON.stringify({ "2:2:3": 1, "2:3:5": 2, "2:4:2": 1 }));
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: false, memorized: [2] }));
});
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
const txt = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim().replace(/\s+/g, " ")).join(" | "), sel);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400);
await p.click('[data-f="review"]'); await p.waitForTimeout(300);
const tabs = await txt("#rv-tab button");
ok(/اليوم \(٢\)/.test(tabs), `review tabs: ${tabs}`);
ok((await p.locator("#sheet .list li").count()) === 3, "most repeated: 3 words");
await p.click('#rv-tab [data-v="today"]'); await p.waitForTimeout(250);
const rows = await txt("#sheet .list li small");
ok((await p.locator("#sheet .list li").count()) === 2 && !/رَيْبَ/.test(await txt("#sheet .list li .qtxt")), `today: 2 words, each once, not the one from three days ago: ${rows}`);
ok((await p.locator("#sheet [data-forget]").count()) === 0, "today's list has no delete buttons");
await p.click("#sheet .list li .main"); await p.waitForTimeout(600);
ok(await p.evaluate(() => document.getElementById("sheet").hidden), "tapping a word closes the sheet and goes to it");
// اختبرني: ten draws, the page is the only memorized one (2), and the reason line shows
const whys = new Map();
for (let i = 0; i < 6; i++) {
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(300);
  await p.click('[data-f="quiz"]'); await p.waitForTimeout(400); await p.click("#qz-go"); await p.waitForTimeout(700); // (7.29: «اختبرني» opens its sheet first: the whole of what is memorized, unless a range is chosen)
  const t = await p.evaluate(() => document.getElementById("toast").innerText.replace(/\s+/g, " "));
  const w = /أخطأت فيها/.test(t) ? "ayah" : /فيها خطأ/.test(t) ? "page" : /لم تتلُ/.test(t) ? "old" : "none";
  whys.set(w, (whys.get(w) ?? 0) + 1);
  console.log("      toast:", t.slice(0, 140));
  await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 60000 }).catch(() => {}); await p.evaluate(() => document.getElementById("mic").click()); await p.waitForTimeout(2500);
  await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(200);
}
ok((whys.get("ayah") ?? 0) + (whys.get("page") ?? 0) === 6, `six quiz draws on a page with mistakes, reasons: ${JSON.stringify([...whys])}`);
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
