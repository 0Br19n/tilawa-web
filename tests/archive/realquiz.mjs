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
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 2, dir: 1, perDay: 1, reps: 1, near: 1, far: 0, memorized: [1], cursor: 2, lastRev: {}, method: "page", test: { new: false, near: "quiz", far: "off", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 2, qnFar: 0, qlenNear: 4, qlenFar: 2 }, day: { key, newPages: [2], reps: { 2: 1 }, nearDone: [1], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(3000);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim()).catch(() => "");
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
const t0 = Date.now();
await p.click('[data-quiz="near"]');
await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 120000 });
console.log("live after", ((Date.now() - t0) / 1000).toFixed(1), "s · cue:", (await txt("#cue")).slice(0, 60));
let end = 0;
for (let q = 1; q <= 2; q++) {
  const qs = Date.now(); let lastChip = ""; end = 0;
  console.log(`question ${q}: ${(await txt("#cue")).slice(0, 70)}`);
  for (let i = 0; i < 90; i++) {
    await p.waitForTimeout(1000);
    const chip = await txt("#live-chip");
    if (chip !== lastChip && chip) { console.log(`  ${((Date.now() - qs) / 1000).toFixed(0)}s chip: ${chip.slice(0, 60)}`); lastChip = chip; }
    if (!(await p.evaluate(() => document.getElementById("mic").classList.contains("live")))) { end = (Date.now() - qs) / 1000; break; }
  }
  console.log(`  question ${q} ended: ${end ? end.toFixed(1) + " s" : "NO"}`);
  if (!end) break;
  await p.waitForTimeout(1200);
  if (q === 1) {
    console.log("  between the questions:", (await txt("#ask")).slice(0, 90));
    await p.click('#ask [data-a="yes"]');
    await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 60000 });
  }
}
console.log("engine mistakes:", await p.evaluate(() => window.__ev.join(", ")), "· model:", await p.evaluate(() => window.__tier));
const res = await txt("#ask .exres");
console.log("result window:", res.slice(0, 160));
ok(end > 0 && /اجتزت/.test(res), "both questions recited from memory, the quiz passed");
if (res) { await p.click(".exres [data-ok]"); await p.waitForTimeout(800); }
const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
ok(pl.day.quizOk?.includes("near"), "اختبار الجوار passed: " + JSON.stringify(pl.day.quizOk));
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
