// 7.57 (the owner, two screenshots): the wird's half on an enlarged page, its ayah numbers, and the page in full screen
import { chromium } from "playwright-core"; import fs from "fs";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); }; const errs = [];
const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const plan = (x) => ({ enabled: true, start: 453, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: [], cursor: 454, lastRev: {}, method: "page", day: { key, newPages: [453], reps: {}, nearDone: [], farPages: [], farDone: [] }, ...x });
async function open(settings, page, hifz) {
  const p = await (await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([settings, page, hifz]) => {
    const Wk = window.Worker; window.__w = []; window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1", "tasmee.page": String(page), "tasmee.settings": JSON.stringify({ showSummary: false, ...settings }), ...(hifz ? { "tasmee.hifz": JSON.stringify(hifz) } : {}) })) localStorage.setItem(k, v);
  }, [settings, page, hifz]);
  await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(3000);
  const live = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  let t = 1000; const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
  const read = async (ks, ms = 40) => { for (const k of ks) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(ks[0]), end: W(k) }, cost: 0 }] }); await p.waitForTimeout(ms); } };
  const wird = async (NEAR = false) => { await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await p.click((await p.$("#hz-go")) && !NEAR ? "#hz-go" : `[data-go3="near"]`); await live(); await p.waitForTimeout(1200); };
  const geo = (k) => p.evaluate((k) => { const e = document.querySelector(`#pager .w[data-k="${k}"]`), b = e.closest(".pg-body"), r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); return { y: Math.round(r.top - q.top), h: Math.round(q.height), scroll: Math.round(b.scrollTop), fs: +parseFloat(b.style.fontSize).toFixed(1), text: Math.round((b.querySelector(".txt") ?? b.firstElementChild).getBoundingClientRect().height) }; }, k);
  return { p, live, read, wird, geo, close: () => p.context().close() };
}
for (const mushafKind of ["app"]) for (const veil of [false, true]) {
  const nm = veil ? "hidden: " : "";
  const h = await open({ fontScale: 1.4, veil }, 453, plan({ perDay: 0.5, day: { key, newPages: [453], reps: {}, nearDone: [], farPages: [], farDone: [], half: 2 } }));
  await h.wird();
  const ks = await h.p.evaluate(() => [...document.querySelectorAll(".w.in-part")].map((e) => e.dataset.k));
  const g0 = await h.geo(ks[0]);
  ok(ks.length > 20 && g0.scroll > 100 && g0.y >= 0 && g0.y < g0.h * 0.25, nm + "enlarged, the wird's second half: it opens on the half to be read, not on the page's top: " + JSON.stringify(g0));
  await h.p.screenshot({ path: `/tmp/zoom757-half${veil ? "-veil" : ""}.png` });
  const rings = await h.p.evaluate((ks) => { const end = new Set(ks.map((k) => k.split(":").slice(0, 2).join(":"))); return [...document.querySelectorAll("#pager .slide .am, #pager .slide .qe")].filter((e) => e.closest(".slide").dataset.p === "453").map((e) => [end.has(e.dataset.k.split(":").slice(0, 2).join(":")), getComputedStyle(e).opacity]); }, ks);
  ok(rings.some((r) => r[0]) && rings.every(([on, o]) => (on ? o === "1" : +o < 0.5)), nm + "the ayah numbers of that half are clear, the others faint: " + rings.map((r) => r.join("/")).join(" "));
  await h.read(ks, 30); await h.p.waitForTimeout(300);
  const mid = await h.geo(ks[0]);
  await h.p.waitForTimeout(2600);
  const g1 = await h.geo(ks[0]);
  ok(Math.abs(g1.y - g0.y) < 12 && g1.scroll > 100, nm + "read to its end: back to the half's own beginning, for the next time: " + JSON.stringify([mid.scroll, g1.scroll, g1.y]));
  await h.close();
}
// the whole page: from its top, as before
{
  const h = await open({ fontScale: 1.4 }, 453, plan({}));
  await h.wird(); const ks = await h.p.evaluate(() => window.pageKeys(453)); ok((await h.geo(ks[0])).scroll === 0, "a whole page: from its top");
  await h.read(ks, 25); await h.p.waitForTimeout(2800); { const g = await h.geo(ks[0]); ok(g.scroll === 0, "and back to it for the next time: " + JSON.stringify(g) + " · " + (await h.p.textContent("#toast")) + " · " + JSON.stringify(await h.p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.reps))); }
  await h.close();
}
// the size in full screen: as large as the room allows, whatever moves on the screen meanwhile
{
  const h = await open({}, 464, plan({ start: 540, near: 3, memorized: [462, 463, 464], cursor: 541, day: { key, newPages: [], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
  await h.wird(true); const ks = await h.p.evaluate(() => window.pageKeys(462)); await h.read(ks.slice(0, 5)); await h.p.waitForTimeout(500);
  const best = () => h.p.evaluate((k) => { const b = document.querySelector(`#pager .w[data-k="${k}"]`).closest(".pg-body"), was = b.style.fontSize; let x = 14; while (x < 31) { b.style.fontSize = x + 0.1 + "px"; if (b.scrollHeight > b.clientHeight + 1) break; x += 0.1; } b.style.fontSize = was; return +x.toFixed(1); }, ks[0]);
  for (let i = 0; i < 3; i++) {
    await h.p.mouse.click(8, 330); await h.p.waitForTimeout(700);
    const g = await h.geo(ks[0]), m = await best(), bare = await h.p.evaluate(() => document.body.classList.contains("bare"));
    ok(Math.abs(g.fs - m) < 0.45, `${bare ? "full screen" : "with the bars"}: the words are as large as the room allows: ${g.fs} of ${m} (text ${g.text} of ${g.h})`);
    if (bare) await h.p.screenshot({ path: "/tmp/zoom757-full.png" });
  }
  await h.close();
}
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
