// walks through every screen of the app, with a stand-in for the Android shell, and reports any error
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const ctx = await b.newContext({ viewport: { width: Number(process.env.W || 390), height: Number(process.env.H || 844) }, deviceScaleFactor: 2, colorScheme: process.env.SCHEME || "dark" });
const p = await ctx.newPage();
p.setDefaultTimeout(4000);
const errs = [];
p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
p.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) errs.push("console: " + m.text().slice(0, 200)); });
await p.addInitScript(() => {
  window.__rem = [];
  window.Shell = { night: () => true, theme() {}, setReminders: (...a) => window.__rem.push(a), takeOpen: () => "", saveBackup: (n, j) => (window.__bk = { n, j }), openBackup() {} };
  if (!sessionStorage.getItem("x")) { sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.tour", "1"); }
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
const over = [];
const shot = async (n) => {
  if (process.env.SHOTS) await p.screenshot({ path: `walk/${n}.png` });
  // anything visible that runs out of the screen sideways, or text cut inside its own box
  const bad = await p.evaluate(() => {
    const W = innerWidth, out = [];
    for (const e of document.querySelectorAll("#sheet-body *, #ask *, #dock *, #top *, #cue, #live-chip, #toast *, #player *")) {
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || cs.visibility === "hidden" || e.closest("[hidden]")) continue;
      if (e.closest(".pchips, .map, .mpk-grid, .seg, .tabs, .scrubber, .s-hint, .scroll-x")) { if (r.right > W + 1 && !e.closest(".pchips, .map, .tabs, .s-hint, .scroll-x")) out.push("x:" + (e.id || e.className || e.tagName)); continue; }
      if (r.right > W + 1 || r.left < -1) out.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className).split(" ")[0]} [${Math.round(r.left)}–${Math.round(r.right)}] «${(e.textContent || "").trim().slice(0, 25)}»`);
      else if (cs.overflow === "visible" && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && cs.display !== "inline" && cs.whiteSpace === "nowrap") out.push(`cut: ${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} «${(e.textContent || "").trim().slice(0, 25)}»`);
    }
    return [...new Set(out)].slice(0, 8);
  });
  if (bad.length) over.push(`${n}: ${bad.join(" · ")}`);
};
const txt = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim().replace(/\s+/g, " ")).join(" | "), sel);
const step = async (name, f) => { try { await f(); } catch (e) { errs.push(`step "${name}": ${String(e.message).split("\n")[0]}`); } };
const sheetTitle = () => p.evaluate(() => document.getElementById("sheet-title")?.textContent ?? "");
const close = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); };
const open = async (k) => { await close(); if (k === "search") await p.click("#search-top"); else await p.click(k === "index" ? "#where" : `[data-open="${k}"]`); await p.waitForTimeout(450); };

await shot("01-home");
// ---- الأوراد ----
await step("hub", async () => { await open("hifzhub"); console.log("hub:", await txt("#sheet .wcard b, #sheet .wtile b")); await shot("02-hub"); });
await step("hifz setup", async () => {
  await p.click('[data-f="addwird"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await shot("03-hifz-setup");
  await p.click('#m-pick .mpk-by [data-v="p"]'); await p.fill("#mpk-a", "1"); await p.fill("#mpk-b", "2"); await p.click("#m-pick #mpk-add"); await p.waitForTimeout(150);
  await p.click("#wz-next"); await p.waitForTimeout(200);
  await p.click('#sheet [data-k="dir"] [data-v="-1"]'); await p.selectOption("#su", "113"); await p.waitForTimeout(150);
  await p.click("#wz-next"); await p.click("#wz-next"); await p.waitForTimeout(200);
  await shot("04-hifz-scattered");
  await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(500);
  const plan = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
  console.log("plan:", JSON.stringify({ start: plan.start, startSurah: plan.startSurah, dir: plan.dir, mem: plan.memorized, today: plan.day?.newPages, farPtr: "farPtr" in plan }));
  await shot("05-hifz-sheet");
});
await step("hifz edit shows picked surah", async () => {
  await p.click("#hz-edit"); await p.waitForTimeout(400);
  console.log("edit: surah select =", await p.inputValue("#su"));
  await p.evaluate(() => document.querySelector('[data-st="near:1"]').click());
  await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(400);
});
await step("hifz tick + reps", async () => {
  await p.evaluate(() => document.querySelector('[data-rep^="1:"]')?.click()); await p.waitForTimeout(250);
  await p.evaluate(() => document.querySelector("[data-tick]")?.click()); await p.waitForTimeout(250);
  const plan = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
  console.log("after tick: reps", JSON.stringify(plan.day.reps), "nearDone", plan.day.nearDone, "farDone", plan.day.farDone);
});
await step("map", async () => { await p.click("#hz-map"); await p.waitForTimeout(400); console.log("map stats:", await txt("#sheet .hero-stats div")); await shot("06-map"); });
await close();
await step("khatm", async () => {
  await open("hifzhub"); await p.click('[data-f="addwird"]').catch(()=>{}); await p.waitForTimeout(300); await p.click('[data-f="khatm"]'); await p.waitForTimeout(400);
  for (const n of [3, 10, 20, 30]) { await p.evaluate((n) => { const o = document.getElementById("kh-per"); }, n); }
  await p.evaluate(() => { for (let i = 0; i < 17; i++) document.querySelector('#sheet [data-st="-1"]').click(); }); console.log("khatm 3/day:", await txt("#kh-sum"));
  await p.evaluate(() => { for (let i = 0; i < 7; i++) document.querySelector('#sheet [data-st="1"]').click(); }); console.log("khatm 10/day:", await txt("#kh-sum"));
  await p.evaluate(() => { for (let i = 0; i < 30; i++) document.querySelector('#sheet [data-st="1"]').click(); }); console.log("khatm 40/day:", await txt("#kh-sum"));
  await p.click('#kh-days [data-v="30"]'); console.log("khatm 30 days:", await txt("#kh-sum"));
  await shot("07-khatm-setup");
  await p.click("#kh-save"); await p.waitForTimeout(400); await shot("08-khatm");
  await p.click("#kh-mark"); await p.waitForTimeout(300);
  console.log("khatm sheet:", await txt("#sheet .ring-row b"), "|", await txt("#sheet .note"));
});
await close();
await step("reminder", async () => {
  await open("hifzhub"); await shot("09-hub-plans");
  console.log("hub rows:", await txt("#sheet .wcard small, #sheet .wtile small"));
  await p.click('[data-f="rem"]'); await p.waitForTimeout(300); await p.click("#rem-add"); await p.waitForTimeout(200);
  const rem = await p.evaluate(() => window.__rem.at(-1));
  console.log("reminder call:", JSON.stringify(rem));
  await shot("10-hub-reminder");
});
await step("progress/review/resume", async () => {
  await open("hifzhub"); await p.click('[data-f="history"]'); await p.waitForTimeout(400); await shot("11-history"); console.log("progress:", await txt("#sheet .hero-stats div"));
  await open("hifzhub"); await p.click('[data-f="review"]'); await p.waitForTimeout(300); console.log("review:", (await txt("#sheet .empty, #sheet .note")).slice(0, 80));
  console.log("review tabs:", await txt("#rv-tab button")); await p.click('#rv-tab [data-v="today"]'); await p.waitForTimeout(200); console.log("review today:", (await txt("#sheet .empty, #sheet .note")).slice(0, 60));
  await open("hifzhub"); console.log("resume tile:", await p.evaluate(() => { const b = document.querySelector('[data-f="resume"]'); return b ? (b.disabled ? "disabled" : "enabled") + " · " + b.textContent.trim().replace(/\s+/g, " ") : "missing"; }));
});
await close();
// ---- index ----
await step("index", async () => { await open("index"); await shot("12-index"); await p.click('#tabs [data-t="juz"]'); await p.waitForTimeout(200); await shot("13-index-juz"); await p.evaluate(() => document.querySelector("#sheet [data-page]")?.click()); await p.waitForTimeout(400); });
// ---- search ----
await step("search", async () => {
  await open("search");
  for (const q of ["ال", "الكهف", "سورة ص", "ق", "صفحة ٢٩٣", "جزء ٣٠", "١٨", "الصراط المستقيم", "المؤمنون", "البقرة ٢٥٥", "zzz"]) {
    await p.fill("#q", q); await p.waitForTimeout(450);
    const r = await p.evaluate(() => ({ nav: [...document.querySelectorAll("#sr .list .row b")].slice(0, 3).map((e) => e.textContent), n: document.querySelectorAll("#sr .row").length, marks: [...new Set([...document.querySelectorAll("#sr mark")].map((e) => e.textContent))].slice(0, 6), empty: document.querySelector("#sr .empty")?.textContent?.slice(0, 40) }));
    console.log(`search «${q}»: rows=${r.n} first=${JSON.stringify(r.nav)} marks=${JSON.stringify(r.marks)}${r.empty ? " empty=" + r.empty : ""}`);
  }
  await p.fill("#q", "الصراط المستقيم"); await p.waitForTimeout(450); await shot("14-search");
});
await close();
// ---- features ----
await step("features", async () => {
  await open("settings"); await p.click("#dl-open"); await p.waitForTimeout(700); await shot("16-downloads");
  console.log("downloads:", (await txt("#ms-list .row b, #tf-list .row b")).slice(0, 200));
  await p.evaluate(() => document.querySelector("[data-rec]")?.click()); await p.waitForTimeout(500); await shot("17-reciter");
});
await close();
await step("bookmarks/listen", async () => { await open("index"); await p.click('#tabs [data-t="bm"]'); await p.waitForTimeout(300); await shot("18-bookmarks"); await close(); });
// ---- settings ----
await step("settings", async () => {
  await open("settings"); await shot("19-settings"); await p.evaluate(() => document.querySelectorAll("#sheet details").forEach((d) => (d.open = true)));
  console.log("tier note:", await txt("#tier-note"));
  await p.click('[data-seg="tier"] [data-v="full"]'); await p.waitForTimeout(150); console.log("tier note full:", await txt("#tier-note"));
  await p.click('[data-seg="tier"] [data-v="lite"]'); await p.waitForTimeout(150); console.log("tier note lite:", await txt("#tier-note"));
  await p.click('[data-seg="tier"] [data-v="auto"]'); await p.waitForTimeout(150);
  console.log("jump note:", await txt("#jump-note"));
  await p.click('[data-seg="jump"] [data-v="follow"]'); await p.waitForTimeout(150); console.log("jump note follow:", await txt("#jump-note"), "| saved:", await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).jump));
  await p.click('[data-seg="jump"] [data-v="hold"]'); await p.waitForTimeout(150);
  console.log("version line:", await txt("#sheet .note.ver"));
  for (const sw of await p.$$("#sheet [data-sw]:not([data-sw=recordTakes])")) { await sw.click(); await p.waitForTimeout(60); await sw.click(); }
  await p.evaluate(() => document.querySelector('[data-seg="theme"] [data-v="light"]')?.click()); await p.waitForTimeout(300); await shot("20-settings-light");
  await p.evaluate(() => document.querySelector("#sheet .pg-body, #sheet")?.scrollTo?.(0, 5000)); await p.waitForTimeout(200); await shot("21-settings-bottom");
  await p.click("#bk-save"); await p.waitForTimeout(200);
  const bk = await p.evaluate(() => window.__bk && { n: window.__bk.n, keys: Object.keys(JSON.parse(window.__bk.j).data) });
  console.log("backup:", JSON.stringify(bk));
  await p.evaluate(() => document.querySelector('[data-seg="theme"] [data-v="dark"]')?.click());
});
await close();
// ---- the page itself ----
await step("ayah sheet + word tap + veil + bookmark", async () => {
  await p.evaluate(() => (document.querySelector("#pager .am") || document.querySelector("#pager .qe"))?.click()); await p.waitForTimeout(600); await shot("22-ayah");
  console.log("ayah sheet:", (await sheetTitle()).slice(0, 40), "| tafsir tabs:", await txt("#tf-tabs button"));
  await close();
  await p.click("#veil"); await p.waitForTimeout(250); await shot("23-veiled");
  await p.click("#veil"); await p.waitForTimeout(250); await shot("24-blind");
  await p.click("#veil"); await p.waitForTimeout(250);
  await p.click("#bm"); await p.waitForTimeout(200); await p.click("#bm");
});
await step("backup restore round trip (damaged values)", async () => {
  const ok = await p.evaluate(() => {
    const d = JSON.parse(window.__bk.j);
    d.data.settings = { ...d.data.settings, goal: "x", fontScale: null, tier: "weird", repeat: 0 };
    d.data.hifz = { ...d.data.hifz, memorized: "oops", perDay: -3, day: { key: 5 } };
    d.data.khatm = { ...d.data.khatm, pos: 9999, done: "a" };
    for (const k of Object.keys(d.data)) localStorage.setItem("tasmee." + k, JSON.stringify(d.data[k]));
    return true;
  });
  await p.reload(); await p.waitForTimeout(2500);
  await open("hifzhub"); console.log("after damaged restore, hub:", await txt("#sheet .wcard small"));
  await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); console.log("hifz sheet title:", await sheetTitle());
  await close();
  await open("settings"); console.log("settings after damage: goal", await txt("#gl")); await close();
});
console.log(over.length ? "LAYOUT:\n" + over.join("\n") : "layout: nothing out of the screen");
console.log(errs.length ? "ERRORS:\n" + errs.join("\n") : "no errors");
await b.close();
