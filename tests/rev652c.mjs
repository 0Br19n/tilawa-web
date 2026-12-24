// 6.52: confirmations and small fixes on the screens
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message + " @ " + (e.stack || "").split("\n").slice(1, 4).join(" < ")));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const body = () => p.evaluate(() => document.body.innerText);
const hub = async () => { await p.evaluate(() => { document.getElementById("ask")?.querySelector('[data-a="no"]')?.click(); document.getElementById("sheet-x")?.click(); }); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); };

// (7.30: «أكمل تلاوتي» gave its place in «أدوات» to «التلقين»)
await hub();
// (7.48: back again; التلقين is in the listening's options)
ok(await p.evaluate(() => !!document.querySelector('#sheet [data-f="resume"]') && !document.querySelector('#sheet [data-f="talqin"]')), "«أدوات»: «أكمل تلاوتي», and no التلقين");
// the wizard: the sheet's own back arrow goes one step back
await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click("#wz-next"); await p.waitForTimeout(200); await p.click("#wz-next"); await p.waitForTimeout(200);
ok(/٣ من ٥/.test(await txt("#wz-n")), "the wizard is on step 3");
await p.click("#sheet-back"); await p.waitForTimeout(200);
ok(/٢ من ٥/.test(await txt("#wz-n")) && (await txt("#sheet-title")) === "خطة حفظ جديدة", "the sheet's back arrow: one step back, still in the wizard");
await p.click("#sheet-back"); await p.waitForTimeout(200); await p.click("#sheet-back"); await p.waitForTimeout(300);
ok((await txt("#sheet-title")) !== "خطة حفظ جديدة", "from the first step it leaves: " + await txt("#sheet-title"));
// ورد الختمة: a page counted by hand can be taken back
await hub(); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="khatm"]'); await p.waitForTimeout(300);
await p.click("#kh-save"); await p.waitForTimeout(400);
await p.click("#kh-mark"); await p.waitForTimeout(300);
const kpos = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.khatm")).pos);
ok((await kpos()) === 2 && /حُسبت صفحة ١/.test(await body()), "«قرأت صفحة ١»: counted, with «تراجع»");
await p.click(".undo"); await p.waitForTimeout(300);
ok((await kpos()) === 1 && /قرأت صفحة ١/.test(await p.getAttribute("#kh-mark", "aria-label")), "taken back: the khatma is on page 1 again");
// wiping asks first
await p.evaluate(() => localStorage.setItem("tasmee.bookmarks", JSON.stringify([5])));
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
await p.evaluate(() => { document.getElementById("wipe").closest("details").open = true; }); await p.click("#wipe"); await p.waitForTimeout(200);
ok(/مسح السجل والعلامات/.test(await txt("#ask")) && /أورادك ومحفوظك وإعداداتك تبقى/.test(await txt("#ask")), "«مسح السجل» asks, and says what stays");
await p.click('#ask [data-a="no"]'); await p.waitForTimeout(200);
ok((await p.evaluate(() => localStorage.getItem("tasmee.bookmarks"))) === "[5]", "answered «إلغاء»: nothing wiped");
await p.click("#wipe"); await p.waitForTimeout(200); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(400);
ok((await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.bookmarks") ?? "[]").length)) === 0, "confirmed: wiped");
// a late wird all done: today's own can be opened
await p.evaluate(() => {
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, strict: true, start: 3, dir: 1, perDay: 1, reps: 1, near: 1, far: 0, memorized: [1, 2], cursor: 4, lastRev: {}, method: "page", day: { key, late: true, newPages: [3], reps: { 3: 1 }, nearDone: [2], farPages: [], farDone: [] } }));
});
await hub(); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
ok((await p.locator("#hz-today").count()) === 1 && /أتممت الورد المتأخر/.test(await txt("#sheet-body")), "the late wird, all done, offers «افتح ورد اليوم»");
await p.click("#hz-today"); await p.waitForTimeout(400);
const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
ok(pl.day.newPages.join() === "4" && !pl.day.late && pl.memorized.includes(3) && (await p.locator("#hz-today").count()) === 0, "opened: today's new page is 4, page 3 memorized");
// restoring a backup asks first, and says what is in it
const bk = JSON.stringify({ app: "tasmee", v: 1, at: "2026-11-20T08:00:00.000Z", data: { hifz: { enabled: false, memorized: [10, 11, 12] }, sessions: [] } });
await p.evaluate((t) => { window.onBackupFile(t); }, bk); await p.waitForTimeout(300);
ok(/استرجاع النسخة/.test(await txt("#ask")) && /٣ صفحات/.test(await txt("#ask")) && /يُستبدل بها كل ما في التطبيق/.test(await txt("#ask")), "restore asks first: " + (await txt("#ask")).slice(0, 70));
await p.click('#ask [data-a="no"]'); await p.waitForTimeout(300);
ok((await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).memorized.length)) === 3 && pl.memorized.length === 3 ? true : (await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).memorized.join())) === pl.memorized.join(), "answered «إلغاء»: nothing replaced");
await p.evaluate((t) => { window.onBackupFile(t); }, bk); await p.waitForTimeout(300);
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(3000);
ok((await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).memorized.join())) === "10,11,12", "confirmed: the backup is restored");
await p.evaluate((t) => { window.onBackupFile(t); }, "{}"); await p.waitForTimeout(300);
ok(/ليس نسخة احتياطية/.test(await body()) && (await p.locator("#ask").count()) === 0, "a file that is not a backup is refused without a question");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
