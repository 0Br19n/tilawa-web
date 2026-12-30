// How late the engine is, as the app counts it (7.71): the sound waiting for the engine's thread is counted; a take on time
// says nothing; one that is late all along says so once; the full model is let go only when a tenth of the take was late.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
for (const [name, hold, tier, says] of [["on time", 0, "auto", 0], ["late all along", 7000, "lite", 1]]) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([hold, tier]) => { const W = window.Worker; window.__sent = 0; window.__late = 0; window.__say = [];
    window.Worker = class extends W { constructor(...a) { super(...a); const pm = this.postMessage.bind(this); this.postMessage = (m, ...x) => { if (m?.t === "audio") { window.__sent += m.pcm.length; if (hold) { setTimeout(() => pm(m, ...x), hold); return; } } return pm(m, ...x); }; } };
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); for (const k of ["tour", "modeV", "askedMadina", "tjKey", "stopTip"]) localStorage.setItem("tasmee." + k, "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, tier })); }, [hold, tier]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await p.waitForTimeout(900);
  await p.evaluate(() => new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((x) => window.__say.push(x.textContent)))).observe(document.getElementById("toast"), { childList: true }));
  await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(14000);
  const s = (await p.evaluate(() => window.__say)).filter((x) => x.includes("يتأخر")); ok(s.length === says, `${name}: said ${s.length} time(s) ${s[0] ?? ""}`); if (says) ok(!s[0].includes("الخفيف"), "on the light model it does not advise the light model");
  await p.click("#mic"); await p.waitForTimeout(6000); ok(!errs.length, "no errors " + errs.join(" | ")); await c.close();
}
await b.close(); console.log(fails ? `${fails} FAILED` : "ALL OK"); process.exit(fails ? 1 : 0);
