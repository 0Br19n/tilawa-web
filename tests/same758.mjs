// 7.58: the same reading, as the engine reports it (words not reported, words suspected, confirmed, taken back, places
// gone back to or skipped), is judged as 7.55 judged it: the same mistakes, the same stops, the same place.
// Two servers: PORT (this build) and OLD (7.55). Without OLD: only that words not reported are never a mistake.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766, OLD = process.env.OLD, SEEDS = +(process.env.SEEDS || 4);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(port, settings, page) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([settings, page]) => {
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.page": String(page), "tasmee.settings": JSON.stringify({ showSummary: false, ...settings }), "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1" })) localStorage.setItem(k, v);
  }, [settings, page]);
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(2500);
  await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
  return { p, close: () => ctx.close(), keys: () => p.evaluate((pg) => window.pageKeys(pg), page),
    look: () => p.evaluate(() => ({ chip: document.getElementById("live-chip").classList.contains("held") + " " + document.getElementById("live-txt").textContent, n: document.getElementById("live-count").textContent })),
    end: async () => { await p.click("#mic"); await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live")); await p.waitForTimeout(700); return p.evaluate(() => { const s = JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]")[0]; return s ? s.mistakes.map((m) => `${m.cls}@${m.s}:${m.a}:${m.w}`).sort().join(" ") : "none"; }); } };
}
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
// what the engine says, step by step: [ms to wait, event]
function script(keys, seed, silentOnly) {
  const r = rnd(seed), out = []; let t = 1000, id = 0, from = keys[0];
  const pos = (k) => out.push([90 + Math.floor(r() * 260), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(from), end: W(k) } }] }]);
  const chk = (n, state, cls, k) => out.push([60, { type: "checker", v: 1, id: `${k}#${n}`, timeMs: t, state, errorClass: cls, location: W(k), expected: "x", confidence: 0.95, occurrence: 1 }]);
  for (let i = 0; i < Math.min(keys.length, 90); i++) {
    const x = r();
    if (i > 5 && x < 0.13) { const g = 1 + Math.floor(r() * 3); // one to three words not reported
      if (!silentOnly && r() < 0.35) { const n = ++id; const miss = keys[i]; i += g; if (!keys[i]) break; pos(keys[i]); chk(n, "suspected", "omitted_word", miss); if (r() < 0.6) { if (keys[i + 1]) pos(keys[++i]); chk(n, r() < 0.5 ? "resolved" : "confirmed", "omitted_word", miss); } continue; }
      i += g; if (!keys[i]) break; }
    if (!silentOnly && i > 8 && x > 0.955) { const n = ++id; chk(n, "suspected", "wrong_word", keys[i - 2]); chk(n, "confirmed", "wrong_word", keys[i - 2]); }
    if (!silentOnly && i > 20 && x > 0.93 && x < 0.945) { i -= 4; from = keys[i]; } // (a phrase said again)
    pos(keys[i]);
  }
  return out;
}
const play = async (h, s) => { const seen = []; for (const [ms, e] of s) { await h.p.evaluate((e) => window.inj(e), e); await h.p.waitForTimeout(ms); seen.push(JSON.stringify(await h.look())); } await h.p.waitForTimeout(3500); seen.push(JSON.stringify(await h.look())); return { seen, marks: await h.end() }; };
const MODES = [["with the page", {}], ["hidden", { veil: true }], ["no mushaf", { veil: true, blind: true }]];
// the words not reported only: nothing is a mistake and nothing stops, in every mode (his page, صٓ)
for (const [nm, st] of MODES) {
  const h = await open(PORT, st, 453), s = script(await h.keys(), 7, true), a = await play(h, s); await h.close();
  ok(a.marks === "" && !a.seen.some((x) => /"chip":"true/.test(x)), `${nm}: words the engine did not report: no mistake and no stop (${s.length} reports; ${a.marks || "none"})`);
}
if (OLD) for (const [nm, st] of MODES) for (let seed = 1; seed <= SEEDS; seed++) {
  const pg = [453, 50, 3, 564][seed % 4], [x, y] = await Promise.all([open(PORT, st, pg), open(OLD, st, pg)]), s = script(await x.keys(), seed * 977);
  const [a, o] = await Promise.all([play(x, s), play(y, s)]); await x.close(); await y.close();
  const d = a.seen.findIndex((v, i) => v !== o.seen[i]);
  ok(a.marks === o.marks && d < 0, `${nm} ${pg}/${seed}: as 7.55: ${a.marks || "none"}${a.marks !== o.marks ? " · 7.55: " + o.marks : ""}${d >= 0 ? ` · differs at ${d}: ${a.seen[d]} ${o.seen[d]}` : ""}`);
}
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
