import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/part.wav%noloop`] });
const p = await b.newPage();
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1500);
await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("tasmee.settings") || "{}"); s.autoHint = 3; s.veil = true; localStorage.setItem("tasmee.settings", JSON.stringify(s)); });
await p.reload(); await p.waitForTimeout(1500);
await p.click("#mic");
for (let i = 0; i < 16; i++) { await p.waitForTimeout(2000); const d = await p.evaluate(() => { const d = window.__dbg || {}; const n = Date.now(); return `db=${Math.round(d.db)} voiceAgo=${n - d.lastVoiceAt} moveAgo=${n - d.lastMoveAt} auto=${d.auto} lp=${d.lp}`; }); console.log((i + 1) * 2, d); }
await b.close();
