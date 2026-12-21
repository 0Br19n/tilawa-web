// 7.26: «مدة حفظ السجل» — takes and the wird's log older than the time chosen are deleted (asked first), and the days in a
// row stay right. 7.29 (the owner: «خلي الافتراضي 6 اشهر»): the time is six months unless chosen, and before the first
// deletion made by itself the reciter is asked once, with how many takes would go; a no makes it «دائماً».
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH });
const errs = [];
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
async function open(settings, more = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([settings, more]) => {
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings }));
    const D = 86400000, now = Date.now(), ss = [];
    for (let i = 0; i < 40; i++) ss.push({ id: "d" + i, start: now - i * D - 3600000, ms: 60000, mode: "free", ayahs: [1, 2], mistakes: [] }); // forty days in a row
    ss.push({ id: "old100", start: now - 100 * D, ms: 60000, mode: "free", ayahs: [8], mistakes: [] }, { id: "old200", start: now - 200 * D, ms: 60000, mode: "free", ayahs: [9], mistakes: [] });
    localStorage.setItem("tasmee.sessions", JSON.stringify(ss.sort((a, c) => a.start - c.start)));
    const key = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
    localStorage.setItem("tasmee.wlog", JSON.stringify([{ t: now - 150 * D, d: key(now - 150 * D), x: "قديم" }, { t: now - 2 * D, d: key(now - 2 * D), x: "جديد" }]));
    localStorage.setItem("tasmee.wdays", JSON.stringify({ [key(now - 150 * D)]: { key: key(now - 150 * D), nw: [], near: { pages: [], done: [] }, far: { pages: [], done: [] }, quiz: {} }, [key(now - 2 * D)]: { key: key(now - 2 * D), nw: [], near: { pages: [], done: [] }, far: { pages: [], done: [] }, quiz: {} } }));
    for (const [k, v] of Object.entries(more)) localStorage.setItem(k, v);
  }, [settings, more]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
  const h = {
    p, txt,
    n: () => p.evaluate(() => ({ takes: JSON.parse(localStorage.getItem("tasmee.sessions")).length, ev: JSON.parse(localStorage.getItem("tasmee.wlog")).length, days: Object.keys(JSON.parse(localStorage.getItem("tasmee.wdays"))).length, keep: JSON.parse(localStorage.getItem("tasmee.settings")).keepDays ?? "unset" })), // ("unset": six months, as the app starts)
    streak: async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(350); await p.click('[data-f="history"]'); await p.waitForTimeout(500); const t = await txt(".hero-stats div:first-child b"); await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); return t; },
    choose: async (v) => { await p.click('#top [data-open="settings"]'); await p.waitForTimeout(400); await p.evaluate((v) => { const s = document.getElementById("keep"); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); }, v); await p.waitForTimeout(300); },
    asked: () => p.evaluate(() => (document.querySelector("#ask p")?.textContent ?? "").replace(/\s+/g, " ").trim()),
    close: () => ctx.close(),
  };
  return h;
}
const same = (a, o) => Object.entries(o).every(([k, v]) => a[k] === v);
// 1. as the app starts (nothing chosen): six months, and the first deletion is asked about
{
  const h = await open({});
  ok((await h.asked()) === "" && same(await h.n(), { takes: 42, ev: 2, days: 2 }), "just opened: nothing asked and nothing deleted yet");
  await h.p.waitForTimeout(8000);
  let q = await h.asked();
  ok(/أقدم من ٦ أشهر/.test(q) && /تلاوة واحدة/.test(q) && /لا يُسترجع/.test(q) && same(await h.n(), { takes: 42, ev: 2, days: 2 }), "six months as it starts: before deleting by itself it asks, with how many takes: " + q.slice(0, 120));
  await h.p.click('#ask [data-a="no"]'); await h.p.waitForTimeout(400);
  ok(same(await h.n(), { takes: 42, ev: 2, days: 2, keep: 0 }) && /دائماً/.test(await h.txt("#toast")), "refused: nothing is deleted and the time becomes «دائماً»: " + (await h.txt("#toast")).slice(0, 60));
  await h.p.reload(); await h.p.waitForTimeout(12000);
  ok((await h.asked()) === "" && same(await h.n(), { takes: 42, keep: 0 }) && (await h.streak()) === "٤٠", "opened again: not asked a second time, nothing deleted, forty days in a row");
  // a time chosen by hand, as in 7.26
  await h.choose("90");
  ok(/أقدم من ٣ أشهر/.test(await h.txt("#ask p")) && /تلاوتان/.test(await h.txt("#ask p")) && /لا يُسترجع/.test(await h.txt("#ask p")), "three months chosen: asked first, with how much goes: " + (await h.txt("#ask p")).slice(0, 110));
  await h.p.click('#ask [data-a="no"]'); await h.p.waitForTimeout(250);
  ok((await h.n()).takes === 42 && (await h.p.inputValue("#keep")) === "0", "«إلغاء»: nothing deleted, the choice stays «دائماً»");
  await h.p.evaluate(() => { const s = document.getElementById("keep"); s.value = "90"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await h.p.waitForTimeout(300);
  await h.p.click('#ask [data-a="yes"]'); await h.p.waitForTimeout(400);
  let c = await h.n();
  ok(c.takes === 40 && c.ev === 1 && c.days === 1 && c.keep === 90, "confirmed: the two old takes and the old day of the wird's log are gone: " + JSON.stringify(c));
  ok((await h.streak()) === "٤٠", "the days in a row are as they were");
  await h.choose("30"); await h.p.click('#ask [data-a="yes"]'); await h.p.waitForTimeout(400);
  c = await h.n();
  ok(c.takes >= 29 && c.takes <= 31 && (await h.streak()) === "٤٠", `a month: the takes older than it go (${c.takes} left), the forty days in a row are remembered`);
  await h.p.reload(); await h.p.waitForTimeout(12000);
  ok((await h.asked()) === "" && (await h.n()).takes === c.takes && (await h.streak()) === "٤٠", "opened again: the same, nothing more deleted, and no question (a time chosen by hand was agreed to)");
  await h.close();
}
// 2. agreed: what is older than six months goes, now and from then on without asking
{
  const h = await open({});
  await h.p.waitForTimeout(8500);
  ok(/أقدم من ٦ أشهر/.test(await h.asked()), "asked");
  await h.p.click('#ask [data-a="yes"]'); await h.p.waitForTimeout(500);
  ok(same(await h.n(), { takes: 41, ev: 2, days: 2, keep: "unset" }) && /حُذفت تلاوة واحدة/.test(await h.txt("#toast")), "«احذف»: the one take older than six months is gone, the rest stays: " + JSON.stringify(await h.n()));
  // (a take that grows old later goes without a question)
  await h.p.evaluate(() => { const ss = JSON.parse(localStorage.getItem("tasmee.sessions")); ss.unshift({ id: "old300", start: Date.now() - 300 * 86400000, ms: 60000, mode: "free", ayahs: [3], mistakes: [] }); localStorage.setItem("tasmee.sessions", JSON.stringify(ss)); });
  await h.p.reload(); await h.p.waitForTimeout(12000);
  ok((await h.asked()) === "" && same(await h.n(), { takes: 41, keep: "unset" }) && (await h.streak()) === "٤٠", "later: what grows older than six months goes by itself, with no question");
  await h.close();
}
// 3. who had «دائماً» from 7.26 (it was what the app started with): six months now, asked the same way
{
  const h = await open({ keepDays: 0 });
  await h.p.waitForTimeout(8500);
  ok(/أقدم من ٦ أشهر/.test(await h.asked()) && same(await h.n(), { takes: 42, keep: 180 }), "«دائماً» from before: six months now, and asked before anything goes");
  await h.p.click('#ask [data-a="no"]'); await h.p.waitForTimeout(300);
  ok(same(await h.n(), { takes: 42, keep: 0 }), "refused: «دائماً» again, nothing deleted");
  await h.close();
}
// 4. who chose a time in 7.26 was asked then: it goes on as it was
{
  const h = await open({ keepDays: 90 });
  await h.p.waitForTimeout(8500);
  ok((await h.asked()) === "" && same(await h.n(), { takes: 40, ev: 1, days: 1, keep: 90 }), "three months chosen before: deleted as before, with no new question: " + JSON.stringify(await h.n()));
  await h.close();
}
// 5. nothing old enough: no question (it comes the day there is something to delete)
{
  const h = await open({});
  await h.p.evaluate(() => { const ss = JSON.parse(localStorage.getItem("tasmee.sessions")).filter((x) => x.id !== "old200"); localStorage.setItem("tasmee.sessions", JSON.stringify(ss)); });
  await h.p.reload(); await h.p.waitForTimeout(12000);
  ok((await h.asked()) === "" && same(await h.n(), { takes: 41, ev: 2, days: 2 }), "nothing older than six months: nothing asked, nothing deleted");
  await h.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
