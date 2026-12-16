// 7.22: الإعدادات ترس فوق، «السماع» في الشريط؛ خيارات التلاوة للآية ومقطع بتكرار؛ قارن بصوت القارئ في السجل؛
// بلا مصحف بخط المدينة؛ موضع التمرير بعد حذف خطأ؛ خطأ محذوف لا يعود في التلاوة نفسها
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`, "--autoplay-policy=no-user-gesture-required"] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const open = async (set = {}, extra = {}, page = 50) => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errs.push(e.message));
  await p.addInitScript(([set, extra, page]) => {
    const W = window.Worker; window.__w = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...set })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
  }, [set, extra, page]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  return p;
};
let p = await open();
// ---- gear on top, «السماع» in the dock
ok(await p.evaluate(() => !!document.querySelector('#top [data-open="settings"]') && !document.querySelector('#dock [data-open="settings"]') && /السماع/.test(document.querySelector('#dock [data-open="listen"]')?.textContent ?? "")), "gear on top, «السماع» in the dock");
await p.click('#top [data-open="settings"]'); await p.waitForTimeout(400);
ok(/الإعدادات/.test(await p.textContent("#sheet-title")), "the gear opens the settings");
await p.screenshot({ path: "/tmp/v722_top.png", clip: { x: 0, y: 0, width: 390, height: 120 } });
await p.click("#sheet-x"); await p.waitForTimeout(300);
await p.screenshot({ path: "/tmp/v722_dock.png", clip: { x: 0, y: 744, width: 390, height: 100 } });
// ---- the dock's «السماع»: the page in view as the passage
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400);
const rng = await p.evaluate(() => ["fs", "fa", "ts", "ta"].map((x) => document.getElementById("ls-" + x)?.value));
ok(rng.join() === "3,1,3,9", `opens on the page in view (page 50: آل عمران ١–٩): ${rng}`);
await p.screenshot({ path: "/tmp/v722_more.png", fullPage: false });
// the end never before the start
await p.evaluate(() => { const s = document.getElementById("ls-fa"); s.value = "15"; s.dispatchEvent(new Event("change")); });
const r2 = await p.evaluate(() => ["fs", "fa", "ts", "ta"].map((x) => document.getElementById("ls-" + x).value));
ok(r2.join() === "3,15,3,15", `a start after the end moves the end along: ${r2}`);
// steppers: up past 20 is ∞, down from ∞ is 20
for (let i = 0; i < 20; i++) await p.click('[data-c="segRep:1"]');
ok(await p.textContent("#ls-seg") === "∞", "تكرار المقطع: past ٢٠ is ∞");
await p.click('[data-c="segRep:-1"]'); ok(await p.textContent("#ls-seg") === "٢٠", "and back to ٢٠");
for (let i = 0; i < 25; i++) await p.click('[data-c="segRep:-1"]');
ok(await p.textContent("#ls-seg") === "١", "not below ١");
await p.click('[data-c="repeat:1"]'); await p.click('[data-c="repeat:1"]');
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")));
ok(st.repeat === 3 && st.segRep === 1, `kept: ayah ×${st.repeat}, passage ×${st.segRep}`);
await p.click('[data-c="repeat:-1"]'); await p.click('[data-c="repeat:-1"]');
await p.click("#sheet-x"); await p.waitForTimeout(300);
// ---- an ayah's «خيارات التلاوة»
await p.click('[data-k="3:5:0"]'); await p.waitForTimeout(500);
ok(/سورة آل عمران · آية/.test((await p.textContent("#sheet-title")).replace(/[\u064B-\u0652]/g, "")), "an ayah's sheet: " + await p.textContent("#sheet-title"));
await p.click("#a-play"); await p.waitForTimeout(300);
ok(await p.textContent("#sheet-title") === "خيارات التلاوة" && await p.evaluate(() => !!document.getElementById("ls-one") && !!document.getElementById("ls-on") && /المزيد من خيارات الاستماع/.test(document.getElementById("ls-more").textContent)), "«خيارات التلاوة»: this ayah only / from it on / more");
await p.screenshot({ path: "/tmp/v722_opts.png" });
await p.click("#ls-more"); await p.waitForTimeout(300);
const r3 = await p.evaluate(() => ["fs", "fa", "ta"].map((x) => document.getElementById("ls-" + x).value));
const backShown = await p.evaluate(() => !document.getElementById("sheet-back").hidden);
ok(r3[0] === "3" && Number(r3[2]) >= Number(r3[1]) && backShown, `more: from this ayah to the page's end (${r3}), with «رجوع»`);
await p.close();

// ---- تسميع بلا مصحف in the Madina page glyphs
p = await open({ blind: true, veil: true, mushaf: "app" }, {}, 2);
await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
let t = 1000; const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
for (const [a, n] of [[1, 4], [2, 3]]) for (let w = 1; w <= n; w++) await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(2, a, w), span: { start: W(2, 1, 1), end: W(2, a, w) } }] });
await p.waitForTimeout(5000);
const bl = await p.evaluate(() => { const ws = [...document.querySelectorAll("#bl-text .bw")]; return { n: ws.length, gl: ws.filter((w) => w.classList.contains("gl")).length, fam: ws[0]?.style.fontFamily ?? "", end: !!document.querySelector("#bl-text .bl-end") }; });
ok(bl.n >= 4 && bl.gl === bl.n && /qpc-madina-2/.test(bl.fam), `بلا مصحف: words in the Madina page's own glyphs (${bl.gl}/${bl.n}, ${bl.fam}${bl.end ? ", ayah end glyph" : ""})`);
await p.screenshot({ path: "/tmp/v722_blind.png" });
// a mistake removed in the take does not come back
const k = "2:2:3";
await p.evaluate((e) => window.inj(e), { type: "checker", id: "m1", state: "confirmed", errorClass: "wrong_word", timeMs: (t += 400), location: W(2, 2, 3) });
await p.waitForTimeout(400);
await p.evaluate(() => { const m = window.__mushaf ?? null; return m; });
ok(await p.evaluate((k) => !!document.querySelector(`#bl-text .bw.m[data-k="${k}"]`), k), "a mistake shown");
// long press on it removes it
const box = await p.evaluate((k) => { const r = document.querySelector(`#bl-text [data-k="${k}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, k);
await p.evaluate((k) => document.querySelector(`#bl-text [data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k); await p.waitForTimeout(400); void box;
const gone = await p.evaluate((k) => !document.querySelector(`#bl-text .bw.m[data-k="${k}"]`), k);
await p.evaluate((e) => window.inj(e), { type: "checker", id: "m2", state: "confirmed", errorClass: "skipped_passage", timeMs: (t += 400), location: W(2, 2, 3) });
await p.waitForTimeout(500);
ok(gone && await p.evaluate((k) => !document.querySelector(`#bl-text .bw.m[data-k="${k}"]`), k), "removed, and the engine telling of it again does not bring it back");
await p.close();

// ---- an enlarged page drawn again stays where it was scrolled
p = await open({ fontScale: 1.6, mushaf: "app" }, {}, 50);
await p.waitForTimeout(1500);
const y0 = await p.evaluate(() => { const b = [...document.querySelectorAll(".pg-body.scroll")].find((x) => x.getBoundingClientRect().left >= -5 && x.getBoundingClientRect().left < 50); if (!b) return -1; b.scrollTop = 400; return b.scrollTop; });
await p.evaluate(() => { const ev = new Event("tasmee-test-rerender"); window.dispatchEvent(ev); });
const y1 = await p.evaluate(async () => { window.__redraw?.(); await new Promise((r) => setTimeout(r, 800)); const b = [...document.querySelectorAll(".pg-body.scroll")].find((x) => x.getBoundingClientRect().left >= -5 && x.getBoundingClientRect().left < 50); return b ? b.scrollTop : -1; });
ok(y0 > 0 && y1 === y0, `enlarged page: scrolled to ${y0}, after it is drawn again ${y1}`);
await p.close();

// ---- السجل: قارن بصوت القارئ
p = await open({ recordTakes: true }, {}, 1);
const start = 1765000000000;
await p.evaluate(async (start) => {
  // a short WAV (2 s of silence) with where ayahs 1–3 of الفاتحة are
  const n = 32000, h = new DataView(new ArrayBuffer(44 + n * 2)); const str = (o, s) => { for (let i = 0; i < s.length; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); h.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt "); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, 16000, true); h.setUint32(28, 32000, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, "data"); h.setUint32(40, n * 2, true);
  const blob = new Blob([h.buffer], { type: "audio/wav" });
  await new Promise((res, rej) => { const r = indexedDB.open("tasmee-rec", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes"); r.onsuccess = () => { const tx = r.result.transaction("takes", "readwrite"); tx.objectStore("takes").put({ blob, times: { 1: [200, 600], 2: [700, 1100], 3: [1200, 1600] } }, start); tx.oncomplete = res; tx.onerror = rej; }; r.onerror = rej; });
  const st = JSON.parse(localStorage.getItem("tasmee.state") ?? "{}");
  localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "s1", start, ms: 9000, mode: "free", ayahs: [1, 2, 3], mistakes: [], kind: "tasmee" }]));
  void st;
}, start);
await p.reload(); await p.waitForTimeout(2500);
await p.evaluate(() => window.historyOpen?.());
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400);
const hasHist = await p.evaluate(() => !!document.querySelector('[data-f="history"], [data-hist], #hz-hist'));
await p.evaluate(() => (document.querySelector('[data-f="history"]') ?? document.querySelector("[data-hist]") ?? document.querySelector("#hz-hist"))?.click()); await p.waitForTimeout(600);
const sessions = await p.evaluate(() => localStorage.getItem("tasmee.sessions")?.slice(0, 80));
console.log("history button:", hasHist, "| sheet:", await p.textContent("#sheet-title"), "| sessions:", sessions);
await p.evaluate(() => document.querySelector('[data-hs="s1"]')?.click()); await p.waitForTimeout(1200);
const cmp = await p.evaluate(() => ({ rows: document.querySelectorAll(".cmp-list .row").length, all: !!document.querySelector('[data-cmp="all"]'), audio: !!document.querySelector(".hs-rec audio") }));
ok(cmp.audio && cmp.all && cmp.rows === 3, `السجل: the recording, «صوتي ثم القارئ، آية آية», and a row for each of the 3 ayahs (${JSON.stringify(cmp)})`);
await p.click('[data-cmp="me:2"]'); await p.waitForTimeout(300);
const pl = await p.evaluate(() => ({ on: document.querySelector(".cmp-list .row.on b")?.dataset.who, stop: !document.querySelector('[data-cmp="stop"]').hidden }));
ok(pl.on === "صوتي" && pl.stop, `«صوتي» on ayah 2: marked as playing his voice, «إيقاف» shown (${JSON.stringify(pl)})`);
await p.evaluate(() => document.querySelector(".hs.open")?.scrollIntoView()); await p.screenshot({ path: "/tmp/v722_cmp.png" });
await p.click('[data-cmp="stop"]'); await p.waitForTimeout(200);
ok(await p.evaluate(() => !document.querySelector(".cmp-list .row.on") && document.querySelector('[data-cmp="stop"]').hidden), "«إيقاف»: stopped");
await p.close();
ok(!errs.length, "no page errors" + (errs.length ? ": " + errs.join(" | ") : ""));
console.log(fails ? `${fails} FAILED` : "all passed"); await b.close(); process.exit(fails ? 1 : 0);
