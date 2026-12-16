// 7.26: «مدة حفظ السجل» — takes and the wird's log older than the time chosen are deleted (asked first), and the days in a
// row stay right
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
  const D = 86400000, now = Date.now(), ss = [];
  for (let i = 0; i < 40; i++) ss.push({ id: "d" + i, start: now - i * D - 3600000, ms: 60000, mode: "free", ayahs: [1, 2], mistakes: [] }); // forty days in a row
  ss.push({ id: "old100", start: now - 100 * D, ms: 60000, mode: "free", ayahs: [8], mistakes: [] }, { id: "old200", start: now - 200 * D, ms: 60000, mode: "free", ayahs: [9], mistakes: [] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss.sort((a, c) => a.start - c.start)));
  const key = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  localStorage.setItem("tasmee.wlog", JSON.stringify([{ t: now - 150 * D, d: key(now - 150 * D), x: "قديم" }, { t: now - 2 * D, d: key(now - 2 * D), x: "جديد" }]));
  localStorage.setItem("tasmee.wdays", JSON.stringify({ [key(now - 150 * D)]: { key: key(now - 150 * D), nw: [], near: { pages: [], done: [] }, far: { pages: [], done: [] }, quiz: {} }, [key(now - 2 * D)]: { key: key(now - 2 * D), nw: [], near: { pages: [], done: [] }, far: { pages: [], done: [] }, quiz: {} } }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const n = () => p.evaluate(() => ({ takes: JSON.parse(localStorage.getItem("tasmee.sessions")).length, ev: JSON.parse(localStorage.getItem("tasmee.wlog")).length, days: Object.keys(JSON.parse(localStorage.getItem("tasmee.wdays"))).length, keep: JSON.parse(localStorage.getItem("tasmee.settings")).keepDays }));
const streak = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(350); await p.click('[data-f="history"]'); await p.waitForTimeout(500); const t = await txt(".hero-stats div:first-child b"); await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); return t; };
const choose = async (v) => { await p.click('#top [data-open="settings"]'); await p.waitForTimeout(400); await p.evaluate((v) => { const s = document.getElementById("keep"); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); }, v); await p.waitForTimeout(300); };
await p.waitForTimeout(8000); // (the opening's own clean-up has run: with «دائماً» nothing goes)
ok(JSON.stringify(await n()) === JSON.stringify({ takes: 42, ev: 2, days: 2 }) && (await streak()) === "٤٠", "«دائماً» (as it starts): nothing is deleted, forty days in a row");
await choose("90");
ok(/أقدم من ٣ أشهر/.test(await txt("#ask p")) && /تلاوتان/.test(await txt("#ask p")) && /لا يُسترجع/.test(await txt("#ask p")), "three months: asked first, with how much goes: " + (await txt("#ask p")).slice(0, 110));
await p.click('#ask [data-a="no"]'); await p.waitForTimeout(250);
ok((await n()).takes === 42 && (await p.inputValue("#keep")) === "0", "«إلغاء»: nothing deleted, the choice stays «دائماً»");
await p.evaluate(() => { const s = document.getElementById("keep"); s.value = "90"; s.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(300);
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(400);
let c = await n();
ok(c.takes === 40 && c.ev === 1 && c.days === 1 && c.keep === 90, "confirmed: the two old takes and the old day of the wird's log are gone: " + JSON.stringify(c));
ok((await streak()) === "٤٠", "the days in a row are as they were");
await choose("30"); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(400);
c = await n();
ok(c.takes >= 29 && c.takes <= 31 && (await streak()) === "٤٠", `a month: the takes older than it go (${c.takes} left), the forty days in a row are remembered`);
await p.reload(); await p.waitForTimeout(12000);
ok((await n()).takes === c.takes && (await streak()) === "٤٠", "opened again: the same, nothing more deleted");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
