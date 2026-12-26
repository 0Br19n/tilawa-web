// when each word is shown on the page against when it is said in the recording: node show.mjs <name> (see show/make.py)
import { chromium } from "playwright-core"; import fs from "fs";
const name = process.argv[2], set = JSON.parse(process.argv[3] || "{}"), tag = process.argv[4] ?? "", R = JSON.parse(fs.readFileSync(`show/${name}.json`, "utf8"));
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/${name}.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const pg = { "2:255": 42, "33:35": 422 }[`${R.s}:${R.a}`];
await p.addInitScript(([set, pg]) => {
  const W = window.Worker; window.__ev = []; window.__sh = [];
  window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener("message", (e) => { if (e.data?.t === "ev") window.__ev.push([performance.now(), e.data.e]); }); } };
  const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const s = await g(c); window.__t0 = performance.now(); return s; };
  localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1", "tasmee.page": String(pg), "tasmee.settings": JSON.stringify({ showSummary: false, tier: "lite", ...set }) })) localStorage.setItem(k, v);
}, [set, pg]);
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
await p.evaluate(() => { const seen = new Map(); setInterval(() => { document.querySelectorAll("#pager .w").forEach((w) => { const k = w.dataset.k, on = w.classList.contains("said"); if (!!seen.get(k) !== on) { seen.set(k, on); window.__sh.push([performance.now(), k, on]); } }); const h = document.getElementById("live-chip").classList.contains("held"); if (seen.get("held") !== h) { seen.set("held", h); window.__sh.push([performance.now(), "held", h]); } }, 40); });
await p.click("#mic"); await p.waitForFunction(() => window.__t0 && document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
await p.waitForTimeout(R.len * 1000 + 1500);
const o = await p.evaluate(() => ({ t0: window.__t0, ev: window.__ev, sh: window.__sh, marks: [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].filter((c) => !["w", "m", "said", "cur"].includes(c)).join()) }));
fs.writeFileSync(`show/out/${name}${tag}.json`, JSON.stringify(o)); await b.close();
