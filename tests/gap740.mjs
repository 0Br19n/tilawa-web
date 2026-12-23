// 7.40: the reciter's real files (in /tmp/ay or tests/ay): the silence between two ayahs, measured as it is played
import { chromium } from "playwright-core"; import fs from "node:fs";
const DIR = process.env.AY || "/tmp/ay", PORT = process.env.PORT || 8766;
if (!fs.existsSync(`${DIR}/112001.mp3`)) { console.log("skip: no reciter files here"); process.exit(0); }
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.route("**/everyayah.com/**", (r) => { const f = `${DIR}/${r.request().url().slice(-10)}`; fs.existsSync(f) ? r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(f), headers: { "access-control-allow-origin": "*" } }) : r.fulfill({ status: 404 }); });
await p.addInitScript(() => {
  localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.page", "604");
  // every sound made is heard through one analyser: when is there voice, and when silence
  const A = window.Audio; window.__els = [];
  window.Audio = class extends A { constructor() { super(); window.__els.push(this); } };
  window.__probe = () => { const ac = new AudioContext(), an = ac.createAnalyser(); an.fftSize = 512; const seen = new WeakSet(), buf = new Float32Array(512); window.__lv = [];
    setInterval(() => { for (const e of window.__els) if (!seen.has(e)) { seen.add(e); try { ac.createMediaElementSource(e).connect(an); } catch {} } an.connect(ac.destination); an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; window.__lv.push([performance.now(), Math.sqrt(s / 512)]); }, 10); };
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
await p.evaluate(() => window.__probe());
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400);
for (const [id, v] of [["#ls-fs", "112"], ["#ls-ts", "112"], ["#ls-ta", "4"], ["#ls-fa", "1"]]) { await p.selectOption(id, v); await p.waitForTimeout(80); }
await p.click("#ls-go");
await p.waitForTimeout(15500);
const lv = await p.evaluate(() => window.__lv);
const pk = Math.max(...lv.map((x) => x[1])), thr = Math.max(0.004, pk * 0.03);
const gaps = []; let q = null, heard = false;
for (const [t, v] of lv) { if (v > thr) { if (heard && q !== null && t - q > 60) gaps.push(Math.round(t - q)); q = null; heard = true; } else if (q === null) q = t; }
const between = gaps.filter((g) => g >= 150);
console.log("      silences between sounds (ms):", gaps.join(" "));
ok(between.length >= 3 && between.slice(0, 3).every((g) => g < 450), "الإخلاص by مشاري العفاسي: the three breaks between its ayahs are each under 0.45 s: " + between.slice(0, 3).join(", "));
await b.close(); console.log(errs.length ? "page errors: " + errs[0] : "no page errors", "·", fails ? fails + " FAILED" : "all passed"); process.exit(fails || errs.length ? 1 : 0);
