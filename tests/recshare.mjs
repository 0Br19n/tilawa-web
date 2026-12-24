import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/mvstay.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = []; p.on("pageerror", e => errs.push(e.message));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
  window.__shared = []; window.Shell = new Proxy({ fileBegin: (n) => window.__shared.push({ n, b: "" }), fileChunk: (c) => (window.__shared.at(-1).b += c), shareFile: (t, m) => (window.__shared.at(-1).t = t, window.__shared.at(-1).m = m) }, { get: (t, k) => k in t ? t[k] : (k === "then" ? undefined : () => "") }); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
await p.click("[data-open=settings]"); await p.waitForTimeout(400);
await p.click('[data-sw="recordTakes"]'); await p.waitForTimeout(500);
ok(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).recordTakes === true), "the setting is on");
await p.evaluate(() => document.getElementById("sheet-x").click());
await p.click("#mic"); await p.waitForTimeout(25000); await p.click("#mic"); await p.waitForTimeout(2500);
await p.click("[data-open=hifzhub]"); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector("[data-f=history]").click()); await p.waitForTimeout(500);
await p.click("[data-hs]"); await p.waitForTimeout(800);
const dur = await p.evaluate(async () => { const a = document.querySelector(".hs-rec audio"); if (!a) return -1; await new Promise((r) => (a.readyState >= 1 ? r() : (a.onloadedmetadata = r))); return a.duration; });
ok(dur > 15 && dur < 30, "the take's recording plays in the history: " + dur.toFixed(1) + " s");
await p.screenshot({ path: "/tmp/r1.png" });
await p.click("[data-share]"); await p.waitForTimeout(1500);
const sh = await p.evaluate(() => window.__shared.map((x) => ({ n: x.n, len: x.b.length, m: x.m, t: (x.t ?? "").slice(0, 40), b: x.b })));
// (7.44: the recording is an MP3, a quarter of a megabyte a minute where WAV was two; the file itself is read back)
const fsm = await import("fs"), cp = await import("child_process");
fsm.writeFileSync("/tmp/shared-take.mp3", Buffer.from(sh[0]?.b ?? "", "base64"));
let probe = ""; try { probe = cp.execSync("ffprobe -v error -show_entries stream=codec_name,sample_rate,channels:format=duration -of csv=p=0 /tmp/shared-take.mp3").toString().trim().replace(/\n/g, " "); } catch (e) { probe = "ffprobe failed"; }
const secs = Number(probe.split(" ").at(-1));
ok(sh.length === 1 && /\.mp3$/.test(sh[0].n) && sh[0].m === "audio/mpeg" && sh[0].len > 60000 && sh[0].len < 200000, "shared as an MP3 file with the summary: " + JSON.stringify({ n: sh[0]?.n, m: sh[0]?.m, len: sh[0]?.len }));
ok(/^mp3,16000,1/.test(probe) && Math.abs(secs - dur) < 0.5, "the file is a sound MP3 of the take's length: " + probe);
// turning it off asks, and «أوقف واحذف» clears them
await p.evaluate(() => document.getElementById("sheet-x").click()); await p.click("[data-open=settings]"); await p.waitForTimeout(400);
await p.click('[data-sw="recordTakes"]'); await p.waitForTimeout(400); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(600);
const left = await p.evaluate(() => new Promise((r) => { const q = indexedDB.open("tasmee-rec"); q.onsuccess = () => { const c = q.result.transaction("takes").objectStore("takes").count(); c.onsuccess = () => r(c.result); }; }));
ok(left === 0 && !(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).recordTakes)), "turned off and the recordings deleted");
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
