// التسميع with the real engine and a real recitation through the microphone (Chrome's fake device plays the file):
// argv[2] = the recording (in jump/), argv[3] = "pass" or "fail"
import { chromium } from "playwright-core";
import fs from "fs";
const [wav, want, hintAt] = [process.argv[2], process.argv[3], Number(process.argv[4] || 0)];
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/${wav}.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(10000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  window.__ev = []; const W = window.Worker;
  window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener("message", (e) => { const d = e.data; if (d?.t === "ev" && d.e.type === "checker") window.__ev.push(d.e.event?.errorClass ?? d.e.errorClass ?? JSON.stringify(d.e).slice(0, 80)); if (d?.t === "ready") window.__tier = d.tier; }); } };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "2");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: true, recordTakes: true, tier: "lite", autoHint: 3 }));
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 2, dir: 1, perDay: 1, reps: 1, near: 1, far: 0, memorized: [1], cursor: 2, lastRev: {}, method: "page", test: { new: false, near: "tasmee", far: "off", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [2], reps: { 2: 1 }, nearDone: [1], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(3000);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim()).catch(() => "");
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
const t0 = Date.now();
await p.click('[data-tasmee="1"]');
await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 120000 });
console.log("live after", ((Date.now() - t0) / 1000).toFixed(1), "s · cue:", (await txt("#cue")).slice(0, 60));
// follow the take: what the chip and the cue say every few seconds, until it ends or the recording is long over
let end = 0, lastChip = "";
let hinted = false;
for (let i = 0; i < 90; i++) {
  await p.waitForTimeout(1000);
  if (hintAt && !hinted && (Date.now() - t0) / 1000 >= hintAt) { hinted = true; const vis = await p.evaluate(() => !document.getElementById("hint").hidden); console.log(`  ${hintAt}s «افتح عليّ» shown: ${vis}`); if (vis) await p.click("#hint"); await p.waitForTimeout(300); console.log("  after the hint, the blind view shows:", (await p.evaluate(() => [...document.querySelectorAll("#bl-text .hint, #bl-text .bw.h, #bl-text .hinted")].map((e) => e.textContent).join(" "))).slice(0, 60)); }
  const live = await p.evaluate(() => document.getElementById("mic").classList.contains("live"));
  const chip = await txt("#live-chip");
  if (chip !== lastChip && chip) { console.log(`  ${((Date.now() - t0) / 1000).toFixed(0)}s chip: ${chip.slice(0, 70)}`); lastChip = chip; }
  if (!live) { end = (Date.now() - t0) / 1000; break; }
}
console.log("take ended:", end ? end.toFixed(1) + " s" : "NO (still listening after 90 s)", "· engine mistakes:", await p.evaluate(() => window.__ev.join(", ")), "· model:", await p.evaluate(() => window.__tier));
await p.waitForTimeout(1500);
const res = await txt("#ask .exres");
console.log("result window:", res.slice(0, 160));
const said = await p.evaluate(() => { const ks = window.pageKeys(1); return [ks.length, document.querySelectorAll("#blind .bw").length]; });
if (want === "pass") {
  ok(end > 0, "the take ended by itself at the page's end");
  ok(/اجتزت/.test(res), "passed");
} else if (want === "hint") {
  ok(end > 0, "after the prompt the take went on and ended by itself");
  ok(/اجتزت/.test(res) && /الأخطاء ١/.test(res) && /فُتح|ٱ|ا/.test(res), "one mistake (the prompt), within the limit: " + res.slice(0, 70));
} else if (want === "end") {
  ok(end > 0, "the take ended by itself at the page's end");
  ok(/انتهى/.test(res), "a result: " + res.slice(0, 50));
} else {
  ok(/لم تجتز/.test(res) || !end, "the left-out ayah is not passed: " + (end ? "result " + res.slice(0, 40) : "the take waits"));
}
if (end && res) {
  await p.click(".exres [data-ok]"); await p.waitForTimeout(800);
  const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
  console.log("plan after: tested", JSON.stringify(pl.day.tested ?? []), "mustRead", JSON.stringify(pl.day.mustRead ?? []));
  if (want !== "end") ok(want !== "fail" ? pl.day.tested?.includes(1) : pl.day.mustRead?.includes(1), want === "pass" ? "page 1 is tested" : "page 1 is to be reviewed first");
}
// the take's recording, as it would be shared: a real WAV of about the take's length
const rec = await p.evaluate(async () => {
  const keys = await new Promise((res) => { const r = indexedDB.open("tasmee-rec"); r.onsuccess = () => { const q = r.result.transaction("takes").objectStore("takes").getAllKeys(); q.onsuccess = () => res(q.result); }; r.onerror = () => res([]); });
  if (!keys.length) return null;
  if (!keys) return null;
  const blob = await new Promise((res) => { const r = indexedDB.open("tasmee-rec"); r.onsuccess = () => { const q = r.result.transaction("takes").objectStore("takes").get(keys.at(-1)); q.onsuccess = () => res(q.result); }; });
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
});
if (rec) { fs.writeFileSync(`/tmp/rt_${wav}_take.wav`, Buffer.from(rec, "base64")); console.log("recording saved:", `/tmp/rt_${wav}_take.wav`); }
else console.log("no recording kept");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
