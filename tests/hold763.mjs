// 7.63: what the last card of the opening says, by a real finger: while reciting, holding a word makes it a mistake, and holding a mistake takes it off
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
for (const [nm, st] of [["in view", {}], ["hidden", { veil: true }], ["no mushaf", { veil: true, blind: true }]]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.addInitScript((st) => { const W = window.Worker; window.__w = []; window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } }; window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.page": "50", "tasmee.settings": JSON.stringify({ showSummary: false, ...st }), "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1" })) localStorage.setItem(k, v); }, st);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500); const keys = await p.evaluate(() => window.pageKeys(50));
  await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
  const W = (k) => { const [surah, ayah, word] = k.split(":").map(Number); return { surah, ayah, word }; };
  for (const k of keys.slice(0, 14)) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: 1000, observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] }); await p.waitForTimeout(120); }
  await p.waitForTimeout(1200);
  const sel = st.blind ? `#bl-text .bw[data-k="${keys[6]}"]` : `#pager .w[data-k="${keys[6]}"]`, cdp = await ctx.newCDPSession(p);
  const hold = async () => { const r = await p.locator(sel).first().boundingBox(), at = [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }]; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at }); await p.waitForTimeout(750); if (st.blind) await p.evaluate((s) => document.querySelector(s).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), sel); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(500); };
  const count = () => p.evaluate(() => document.getElementById("live-count").textContent);
  await hold(); const a = await count(); await hold(); const c = await count();
  ok(/خطأ/.test(a) && !/خطأ|أخطاء/.test(c), `${nm}: held: «${a}»; held again: «${c}»`); await ctx.close();
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
