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
  window.__lv = [];
  const cn = AudioBufferSourceNode.prototype.connect;
  AudioBufferSourceNode.prototype.connect = function () {
    const ac = this.context;
    if (!ac.__an) { const an = ac.__an = ac.createAnalyser(); an.fftSize = 512; an.connect(ac.destination); const buf = new Float32Array(512);
      setInterval(() => { if (ac.state !== "running") return; an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; window.__lv.push([performance.now(), Math.sqrt(s / 512)]); }, 10); }
    return cn.call(this, ac.__an);
  };
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
const run = async (su, n, secs) => {
  await p.evaluate(() => { window.__lv.length = 0; });
  await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400);
  for (const [id, v] of [["#ls-fs", String(su)], ["#ls-ts", String(su)], ["#ls-ta", String(n)], ["#ls-fa", "1"]]) { await p.selectOption(id, v); await p.waitForTimeout(80); }
  await p.click("#ls-go");
  await p.waitForTimeout(secs * 1000);
  const lv = await p.evaluate(() => window.__lv);
  const pk = Math.max(...lv.map((x) => x[1])), thr = Math.max(0.004, pk * 0.03);
  const gaps = []; let q = null, heard = false;
  for (const [t, v] of lv) { if (v > thr) { if (heard && q !== null && t - q > 60) gaps.push(Math.round(t - q)); q = null; heard = true; } else if (q === null) q = t; }
  console.log(`      ${su}: silences between sounds (ms):`, gaps.join(" "));
  return gaps;
};
// (7.41: the player on the sound clock. No break is longer than the breath kept between two ayahs, 0.4 s, and a little for the measuring)
const g112 = await run(112, 4, 15);
ok(g112.length >= 1 && g112.every((g) => g < 450), "الإخلاص by مشاري العفاسي: no break over 0.45 s: " + g112.join(", "));
if (fs.existsSync(`${DIR}/114006.mp3`)) { const g = await run(114, 6, 30); ok(g.every((x) => x < 450), "الناس: no break over 0.45 s: " + g.join(", ")); }
await b.close(); console.log(errs.length ? "page errors: " + errs[0] : "no page errors", "·", fails ? fails + " FAILED" : "all passed"); process.exit(fails || errs.length ? 1 : 0);
