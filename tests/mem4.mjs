// what is memorized: confirmation before any change, the picker's three kinds together, and a plan that starts
// (and gives new pages) only where nothing is memorized
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const txt = (sel) => p.textContent(sel).then((t) => (t ?? "").replace(/\s+/g, " ").trim()).catch(() => "");
const plan = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz") ?? "{}"));
const mem = async () => ((await plan()).memorized ?? []).slice().sort((a, b) => a - b);
const closeAll = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); };
const hub = async () => { await closeAll(); await p.click("[data-open=hifzhub]"); await p.waitForTimeout(350); };
const askOpen = () => p.locator("#ask").count();
const say = async (yes) => { await p.click(`#ask [data-a="${yes ? "yes" : "no"}"]`); await p.waitForTimeout(350); };

// ---- 1. the picker: ticks under the three kinds go together, and nothing is saved before the confirmation ----
await hub(); await p.click('[data-f="map"]'); await p.waitForTimeout(400); await p.click("#mp-open");
await p.click('#mp-pick .mpk-by [data-v="s"]'); await p.click('[data-s="67"]'); await p.click('[data-s="78"]');
await p.click('#mp-pick .mpk-by [data-v="p"]'); await p.fill("#mpk-a", "10"); await p.fill("#mpk-b", "12");
await p.click('#mp-pick .mpk-by [data-v="j"]'); await p.click('[data-j="29"]');
console.log("     ", await txt("#mpk-sum"));
ok(/سورتان/.test(await txt("#mpk-sum")) && /جزء واحد/.test(await txt("#mpk-sum")) && /١٠–١٢/.test(await txt("#mpk-sum")), "the summary names all three kinds");
await p.click("#mpk-add"); await p.waitForTimeout(300);
ok((await askOpen()) === 1, "a confirmation is asked: " + (await txt("#ask p")).slice(0, 90));
ok((await mem()).length === 0, "nothing is saved while the question is open");
await say(false);
ok((await mem()).length === 0 && /سورتان/.test(await txt("#mpk-sum")), "«إلغاء»: nothing changed, and the ticks are still there");
await p.click("#mpk-add"); await p.waitForTimeout(300); await say(true);
let m = await mem();
// الملك 562–564 (inside juz 29: 562–581), النبأ 582–583, pages 10–12
ok(m.length === 20 + 2 + 3 && m.includes(10) && m.includes(12) && m.includes(562) && m.includes(581) && m.includes(582) && m.includes(583), "surahs + juz + pages all added: " + m.length + " pages");
ok((await txt("#mp-n")) === "٢٥", "the count shows: " + await txt("#mp-n"));
// taking out asks too
await p.click('#mp-pick .mpk-by [data-v="p"]'); await p.fill("#mpk-a", "10"); await p.fill("#mpk-b", "11"); await p.click("#mpk-rm"); await p.waitForTimeout(300);
ok((await askOpen()) === 1 && /تزيل/.test(await txt("#ask p")), "taking out asks first: " + (await txt("#ask p")).slice(0, 60));
await p.evaluate(() => window.onBack()); await p.waitForTimeout(300);
ok((await askOpen()) === 0 && (await mem()).includes(10), "the back button answers no");
await p.click("#mpk-rm"); await p.waitForTimeout(300); await say(true);
m = await mem(); ok(!m.includes(10) && !m.includes(11) && m.includes(12), "pages 10–11 taken out after the confirmation");

// ---- 2. page by page: staged, saved only after «حفظ التعديل» and the confirmation ----
await p.click("#mp-pick [data-map]"); await p.waitForTimeout(300);
await p.evaluate(() => { for (const pg of [300,301,12]) { const c = document.querySelector(`#map [data-page="${pg}"]`), row = c.closest(".jrow"); if (!row.classList.contains("open")) row.querySelector(".jn").click(); c.click(); } });
await p.waitForTimeout(200);
ok(!(await mem()).includes(300) && (await mem()).includes(12), "taps change nothing yet");
ok(/تضيف صفحتان/.test(await txt("#mp-note")) && /تزيل صفحة واحدة/.test(await txt("#mp-note")), "the note says what is staged: " + (await txt("#mp-note")).slice(0, 70));
await p.screenshot({ path: "/tmp/e1.png" });
await p.click("#mp-cancel"); await p.waitForTimeout(200);
ok(!(await mem()).includes(300) && (await p.locator("#map .st-add, #map .st-rm").count()) === 0, "«إلغاء» drops what was staged");
await p.click("#mp-open"); await p.click("#mp-pick [data-map]"); await p.evaluate(() => { for (const pg of [300,12]) { const c = document.querySelector(`#map [data-page="${pg}"]`), row = c.closest(".jrow"); if (!row.classList.contains("open")) row.querySelector(".jn").click(); c.click(); } });
await p.click("#mp-edit"); await p.waitForTimeout(300);
ok((await askOpen()) === 1, "«حفظ التعديل» asks: " + (await txt("#ask p")).slice(0, 80));
await p.screenshot({ path: "/tmp/e2.png" });
await say(true);
m = await mem(); ok(m.includes(300) && !m.includes(12), "saved after the confirmation");

// ---- 3. a scattered memorized set: the plan offers only what is not memorized ----
// memorized: juz 30 (582–604), juz 29 (562–581), الطلاق + التحريم (558–561), الجمعة (553–554), page 300
await p.click("#mp-open");
await p.click('#mp-pick .mpk-by [data-v="j"]'); await p.click('[data-j="30"]');
await p.click('#mp-pick .mpk-by [data-v="s"]'); for (const su of [65, 66, 62]) await p.click(`[data-s="${su}"]`);
await p.click("#mpk-add"); await p.waitForTimeout(300); await say(true);
await hub(); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click("#wz-next"); await p.waitForTimeout(300);
await p.click('[data-k="dir"] [data-v="-1"]'); await p.waitForTimeout(250);
const opts = await p.evaluate(() => [...document.getElementById("su").options].map((o) => [Number(o.value), o.text]));
const offered = new Set(opts.map((o) => o[0]));
ok(await p.inputValue("#su") === "64", "from الناس the start is التغابن, the first surah not memorized: " + await p.inputValue("#su"));
ok(![65, 66, 62, 67, 78, 114, 100].some((su) => offered.has(su)), "surahs memorized whole are not offered (الطلاق، التحريم، الجمعة، الملك…)");
ok(offered.has(63) && offered.has(61) && offered.has(2), "the others are");
console.log("     ", opts.filter((o) => /بقي/.test(o[1])).map((o) => o[1]).join(" | ").slice(0, 160));
console.log("     ", await txt("#skip-note"));
// a start typed on a memorized page
await p.click('#sby [data-v="page"]'); await p.fill("#pg", "590"); await p.waitForTimeout(200);
ok(/في محفوظك/.test(await txt("#skip-note")), "a memorized page as the start: " + await txt("#skip-note"));
await p.screenshot({ path: "/tmp/e3.png" });
await p.click('#sby [data-v="surah"]'); await p.waitForTimeout(150);
await p.click("#wz-next"); await p.click("#wz-next"); await p.waitForTimeout(200); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(700);
let pl = await plan();
ok(pl.enabled && pl.day.newPages.join() === "556", "the plan's first new page is 556 (التغابن): " + pl.day.newPages);
// day by day, done fully: the new pages never touch what is memorized
const before = new Set(pl.memorized);
const given = await p.evaluate(async () => {
  const out = []; const RealNow = Date.now; let t = RealNow();
  for (let d = 0; d < 14; d++) {
    const pl = JSON.parse(localStorage.getItem("tasmee.hifz"));
    out.push(pl.day.newPages.join("+"));
    for (const pg of pl.day.newPages) pl.day.reps[pg] = 99;
    pl.day.key = "x"; localStorage.setItem("tasmee.hifz", JSON.stringify(pl)); // (as if the day had turned)
    document.getElementById("sheet-x").click(); document.querySelector("[data-open=hifzhub]").click();
    await new Promise((r) => setTimeout(r, 120));
    document.querySelector('[data-f="hifz"]')?.click(); await new Promise((r) => setTimeout(r, 120));
  }
  return out;
});
console.log("      new pages, 14 days:", given.join(" "));
ok(given.every((g) => g.split("+").every((x) => !before.has(Number(x)))), "none of them was memorized before");
ok(given.join(" ").startsWith("556 557 555 551 552 549 550 545"), "التغابن، then المنافقون's page that is left (554 is memorized with الجمعة), الجمعة skipped, then الصف، الممتحنة…");

// ---- 4. today's new page marked memorized: the next takes its place ----
pl = await plan(); const todayNew = pl.day.newPages[0];
await hub(); await p.click('[data-f="map"]'); await p.waitForTimeout(400); await p.click("#mp-open");
await p.click('#mp-pick .mpk-by [data-v="p"]'); await p.fill("#mpk-a", String(todayNew)); await p.click("#mpk-add"); await p.waitForTimeout(300);
ok(/جديد اليوم/.test(await txt("#ask p")), "the question says it is today's new page: " + (await txt("#ask p")).slice(0, 110));
await say(true);
pl = await plan();
ok(pl.memorized.includes(todayNew) && !pl.day.newPages.includes(todayNew) && pl.day.newPages.length === 1, `page ${todayNew} is memorized now, and today's new page is ${pl.day.newPages}`);

// ---- 5. plan settings: the same rule for the start; deleting the plan asks ----
await hub(); await p.click('[data-f="hifz"]'); await p.waitForTimeout(300); await p.click("#hz-edit"); await p.waitForTimeout(400);
const eopts = await p.evaluate(() => [...document.getElementById("su").options].map((o) => Number(o.value)));
ok(await p.inputValue("#su") === "64" && !eopts.includes(114) && !eopts.includes(66) && eopts.includes(2), "plan settings: the start stays, memorized surahs are not offered");
await p.click("#hz-del"); await p.waitForTimeout(300);
ok((await askOpen()) === 1 && /يبقى/.test(await txt("#ask p")), "deleting the plan asks: " + (await txt("#ask p")).slice(0, 100));
await p.screenshot({ path: "/tmp/e4.png" });
await say(false);
ok((await plan()).enabled === true, "«إلغاء»: the plan is still there");
const memN = (await plan()).memorized.length;
await p.click("#hz-del"); await p.waitForTimeout(300); await say(true);
pl = await plan();
ok(pl.enabled === false && pl.memorized.length === memN, "confirmed: the plan is gone, what is memorized stays (" + memN + " pages)");

// ---- 6. a new plan that replaces what is recorded asks ----
await hub(); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click('#msrc [data-v="new"]'); await p.waitForTimeout(150);
await p.click('#m-pick .mpk-by [data-v="j"]'); await p.click('#m-pick [data-j="30"]'); // ticked, «أضف» not pressed
await p.click("#wz-next"); await p.waitForTimeout(250);
ok(/٢٣ صفحة/.test(await txt("#skip-note")) || /٢٣/.test(await txt("#skip-note")), "what was ticked counts without «أضف»: " + await txt("#skip-note"));
await p.click("#wz-next"); await p.click("#wz-next"); await p.waitForTimeout(200); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(300);
ok((await askOpen()) === 1 && /يُستبدل/.test(await txt("#ask p")), "replacing what is recorded asks: " + (await txt("#ask p")).slice(0, 110));
await say(true); await p.waitForTimeout(500);
pl = await plan();
ok(pl.enabled && pl.memorized.length === 23 && pl.day.newPages.join() === "1", "the new plan: 23 pages memorized, new from page " + pl.day.newPages);
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
