// the upgrade from the published 7.21 web app: same origin, same data, the service worker of the old build in charge
import { chromium } from "playwright-core"; import fs from "fs"; import { spawn, execSync } from "child_process";
const R = "/tmp/up", D = "/tmp/up/app"; execSync(`rm -rf ${R} && mkdir -p ${R} && cp -r /tmp/oldapp ${D}`);
const srv = spawn("python3", ["coi_server.py", R, "8791"], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 900));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync("/tmp/upprof-"), { executablePath: process.env.CH, viewport: { width: 360, height: 780 }, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await ctx.newPage(); p.setDefaultTimeout(15000); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  const Wk = window.Worker; window.__w = []; window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.forEach((w) => w.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } })));
  if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, mem = []; for (let x = 553; x <= 604; x++) mem.push(x);
  for (const [k, v] of Object.entries({ "tasmee.v4": true, "tasmee.tour": 1, "tasmee.page": 562, "tasmee.settings": { theme: "light", mushaf: "madina", fontScale: 1.2, reciter: "Husary_128kbps", showSummary: false, jump: "hold" },
    "tasmee.hifz": { enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: true, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: [553, 554], farPages: [562, 563, 564], farDone: [562] } },
    "tasmee.thabit": { enabled: true, perDay: 3, reps: 3, test: false, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 3, rounds: 1, day: { key, pages: [582, 583, 584], reps: { 582: 3, 583: 1 } } },
    "tasmee.khatm": { enabled: true, perDay: 20, days: 30, pos: 128, dayKey: key, dayStart: 121, done: 2, startedAt: Date.now() - 6 * 864e5 } })) localStorage.setItem(k, JSON.stringify(v));
});
const url = "http://localhost:8791/app/";
await p.goto(url); await p.waitForTimeout(6000);
await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 120000 });
const words = JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v1/words-v3.json")); void words;
const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
for (const [a, n] of [[1, 9], [2, 13], [3, 17]]) for (let w = 1; w <= n; w++) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: 1000, observed: [{ word: W(67, a, w), span: { start: W(67, 1, 1), end: W(67, a, w) } }] }); await p.waitForTimeout(50); if (a === 2 && w === 6) for (const st of ["suspected", "confirmed"]) await p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id: "a#1", timeMs: 1000, state: st, errorClass: "wrong_word", location: W(67, 2, 5), expected: "x", confidence: 0.95, occurrence: 1 }); }
await p.waitForTimeout(4500); await p.click("#mic"); await p.waitForTimeout(2500);
const dump = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])));
const A = await dump(); console.log("keys in 7.21:", Object.keys(A).join(" "));
const sesA = JSON.parse(A["tasmee.sessions"] ?? "[]"); ok(sesA.length === 1 && sesA[0].mistakes.length >= 0, `7.21 saved the take: ${sesA.length}, ayahs ${sesA[0]?.ayahs?.length}, mistakes ${sesA[0]?.mistakes?.length}`);
ok(await p.evaluate(async () => !!(await navigator.serviceWorker?.getRegistration())), "the old service worker is in charge");
await p.goto("about:blank");
execSync(`rm -rf ${D} && cp -r /tmp/sitebuild ${D}`);
await p.goto(url); await p.waitForTimeout(7000); let src = await p.evaluate(() => [...document.scripts].map((s) => s.src).join()); const want = /assets\/index-[^"]+\.js/.exec(fs.readFileSync("/tmp/sitebuild/index.html", "utf8"))[0];
ok(src.includes(want), "the first opening after the update is the new build"); 
const B = await dump(), J = (o, k) => JSON.parse(o[k] ?? "null");
ok(JSON.stringify(J(B, "tasmee.sessions")) === JSON.stringify(sesA), "history kept, unchanged");
const h1 = J(A, "tasmee.hifz"), h2 = J(B, "tasmee.hifz"); ok(h2.memorized.length === h1.memorized.length && h2.cursor === h1.cursor && h2.day.reps[552] === h1.day.reps[552] && h2.day.nearDone.length === h1.day.nearDone.length, `hifz kept: ${h2.memorized.length} pages, new page ${h2.cursor}, reps ${h2.day.reps[552]}`);
console.log("thabit", (B["tasmee.thabit"] ?? "").slice(0, 330)); console.log("khatm", (B["tasmee.khatm"] ?? "").slice(0, 330));
const s = J(B, "tasmee.settings"); ok(s.theme === "light" && s.mushaf === "madina" && s.reciter === "Husary_128kbps" && s.fontScale === 1.2, "settings kept");
ok(await p.evaluate(() => document.getElementById("app-loading")?.hidden !== false), "opened"); await p.screenshot({ path: "/tmp/up1.png" });
const seen = []; for (const sel of ['[data-open="hifzhub"]', '[data-f="hifz"]', "back", '[data-f="thabit"]', "back", '[data-f="khatm"]']) { if (sel === "back") { await p.click("#sheet-back"); } else await p.click(sel); await p.waitForTimeout(700); if (sel !== "back") { seen.push((await p.evaluate(() => document.getElementById("sheet-body").innerText.replace(/\s+/g, " ").slice(0, 170)))); await p.screenshot({ path: `/tmp/up-${seen.length}.png` }); } } seen.forEach((x) => console.log("  ·", x));
await ctx.setOffline(true); srv.kill(); await p.waitForTimeout(500); await p.goto(url).catch((e) => console.log(e.message)); await p.waitForTimeout(5000); src = await p.evaluate(() => [...document.scripts].map((s) => s.src).join()); ok(src.includes(want), "opens offline, the new build");
await p.click("#mic"); ok(await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 120000 }).then(() => true, () => false), "and recites offline");
ok(!errs.length, "no page errors " + errs.slice(0, 3).join(" | "));
await ctx.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
