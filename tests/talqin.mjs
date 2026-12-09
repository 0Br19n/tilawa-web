// ورد الحفظ «بالربط»: each part counted three times, the parts joined twice, then the page as its repetitions
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 3, dir: 1, perDay: 1, reps: 2, near: 0, far: 0, method: "talqin", memorized: [1, 2], cursor: 4, lastRev: {}, day: { key, newPages: [3], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
});
p.on("request", (r) => { if (/mp3/.test(r.url())) console.log("      audio:", r.url().slice(0, 90)); }); await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const say = async (k, from) => { const [s, a, w] = k.split(":").map(Number); const [fs, fa, fw] = from.split(":").map(Number); await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 300), observed: [{ word: W(s, a, w), span: { start: W(fs, fa, fw), end: W(s, a, w) } }] }); };
const readKeys = async (keys) => { for (const k of keys) await say(k, keys[0]); await p.waitForTimeout(400); };
const drill = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.drill?.[3] ?? null);
const reps = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.reps?.[3] ?? 0);
const toasts = () => p.evaluate(() => document.getElementById("toast").innerText.replace(/\s+/g, " "));
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
console.log("      card:", await p.evaluate(() => document.querySelector(".nc-drill")?.textContent));
await p.click("#hz-go"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
console.log("      cue:", await toasts());
// the page's words, grouped as the app groups them
const all = await p.evaluate(() => { const s = [...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5); return [...s.querySelectorAll(".w")].map((e) => e.dataset.k); });
const parts = []; let cur = [], ay = "";
for (const k of all) { const a = k.slice(0, k.lastIndexOf(":")); if (a !== ay && cur.length >= 18) { parts.push(cur); cur = []; } ay = a; cur.push(k); }
if (cur.length) { if (cur.length < 8 && parts.length) parts.at(-1).push(...cur); else parts.push(cur); }
console.log("      parts:", parts.map((x) => x.length).join(","));
const wait = () => p.waitForTimeout(6600); // a restart ignores the old last word for a moment
const seen = []; for (let i = 0; i < 140; i++) { const c = await p.evaluate(() => document.body.classList.contains("talqin")); seen.push(c ? 1 : 0); const tt = await p.textContent("#cue").catch(() => ""); if (/كرّر الجزء/.test(tt)) { console.log("      after listening:", tt); break; } await p.waitForTimeout(500); }
console.log("      talqin class over time:", seen.join(""));
ok(/كرّر الجزء الملوّن/.test(await p.textContent("#cue")), "after the reciter's part, the cue says «كرّر الجزء الملوّن»"); await p.screenshot({ path: "/tmp/cue.png" });
await readKeys(parts[0]);
ok(JSON.stringify(await drill()) === '{"s":0,"n":1}', "the engine hears again after listening: part 1 counted " + JSON.stringify(await drill()));
await p.click("#mic"); await p.waitForTimeout(2500);
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
