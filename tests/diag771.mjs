// The trial copy's report (7.71: ui/diag.ts): kept behind the take's MP3, which plays as before; none of it in the app itself.
import { chromium } from "playwright-core"; import fs from "node:fs"; import zlib from "node:zlib"; import { execFileSync } from "node:child_process";
const PORT = process.env.PORT || 8766; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
for (const trial of [true, false]) {
  const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.env.WAV ?? process.cwd() + "/jump/mulk_ok.wav"}%noloop`] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((trial) => { window.Shell = { keepOn() {}, listening() {}, night: () => true, theme() {}, themeColor() {}, setReminders() {}, takeDone: () => "", trial: () => trial };
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.page", "562"); localStorage.setItem("tasmee.v4", "true"); for (const k of ["tour", "modeV", "askedMadina", "tjKey", "stopTip"]) localStorage.setItem("tasmee." + k, "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); }, trial);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await p.waitForTimeout(900);
  const rec = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).recordTakes);
  ok((await rec() ?? false) === trial, trial ? "trial: recordings are kept from its first opening" : "app: recordings are as they were (off)");
  if (!trial) { await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("tasmee.settings")); s.recordTakes = true; localStorage.setItem("tasmee.settings", JSON.stringify(s)); }); await p.reload(); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await p.waitForTimeout(900); }
  await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(26000); await p.click("#mic"); await p.waitForTimeout(6000);
  const got = await p.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open("tasmee-rec", 1); q.onsuccess = () => r(q.result); }); const all = await new Promise((r) => { const q = d.transaction("takes").objectStore("takes").getAll(); q.onsuccess = () => r(q.result); }); const v = all.at(-1); if (!v) return null; const bl = v instanceof Blob ? v : v.blob; const a = new Uint8Array(await bl.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return [bl.type, btoa(s)]; });
  ok(got?.[0] === "audio/mpeg", "an MP3 is kept"); if (!got) { await b.close(); continue; }
  const buf = Buffer.from(got[1], "base64"), at = buf.indexOf("TILAWA-REPORT-1"); ok((at > 0) === trial, trial ? "the report is behind it" : "no report in the app itself");
  const f = `/tmp/diag_${trial}.mp3`; fs.writeFileSync(f, buf); const pcm = execFileSync("ffmpeg", ["-v", "quiet", "-i", f, "-f", "s16le", "-ar", "16000", "-ac", "1", "-"], { maxBuffer: 1 << 28 }); ok(Math.abs(pcm.length / 32000 - 27) < 5, `it plays (${(pcm.length / 32000).toFixed(1)} s)`);
  const dur = await p.evaluate(async (b64) => { const a = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const c = new AudioContext(); return (await c.decodeAudioData(a.buffer)).duration; }, got[1]).catch((e) => String(e)); ok(typeof dur === "number" && dur > 20, `in the browser too (${dur})`);
  if (at > 0) { const R = JSON.parse(zlib.gunzipSync(buf.subarray(at + 15))); const n = {}; for (const r of R.rows) n[r[1]] = (n[r[1]] ?? 0) + 1; console.log(JSON.stringify(R.head).slice(0, 400), n); ok(n.p > 5 && n.l > 10 && n.e > 5, "places, lateness and the ear's places are in it"); }
  ok(!errs.length, "no errors " + errs.join(" | ")); await b.close();
}
console.log(fails ? `${fails} FAILED` : "ALL OK"); process.exit(fails ? 1 : 0);
