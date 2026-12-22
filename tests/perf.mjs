// How heavy the page is on a slow phone: a trace of each scenario with the processor slowed (CDP), summed by kind of work.
//   node perf.mjs <port> <scenario> [throttle=6]     scenarios: start | flip | take | blind | idle | veilflip | hub
import { chromium } from "playwright-core";
import fs from "node:fs";
const [port = "8766", scen = "start", rateS = "6"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/${process.env.WAV || "silence"}.wav`] });
const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
const p = await ctx.newPage(); p.setDefaultTimeout(60000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const cdp = await ctx.newCDPSession(p);
if (process.env.FONTS) await p.route("https://verses.quran.foundation/**", async (r) => { const u = r.request().url(), f = "/tmp/qpcfonts/" + u.replace(/[^a-z0-9.]+/gi, "_"); if (!fs.existsSync(f)) return r.abort(); await r.fulfill({ body: fs.readFileSync(f), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
await p.addInitScript(([scen, fonts]) => {
  window.__PG = fonts ? "462" : "50";
  const Wk = window.Worker; window.__w = []; window.__msgs = 0;
  window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); this.addEventListener("message", () => window.__msgs++); const pm = this.postMessage.bind(this); this.postMessage = (...x) => { window.__posts = (window.__posts || 0) + 1; return pm(...x); }; } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  window.__long = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ["longtask"] }); } catch {}
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", window.__PG || "50"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
  const st = { showSummary: false };
  if (scen === "blind") { st.veil = true; st.blind = true; }
  if (scen === "veilflip" || scen === "veiltake") st.veil = true;
  localStorage.setItem("tasmee.settings", JSON.stringify(st));
  if (scen === "hub" || scen === "start") {
    // a long-time user's log: 400 takes
    const ss = []; let t = Date.now() - 400 * 86400000 / 2;
    for (let i = 0; i < 400; i++) { const from = 1 + ((i * 37) % 6000); ss.push({ id: String(t), start: t, ms: 600000, mode: "free", kind: "hifz", ayahs: Array.from({ length: 120 }, (_, k) => from + k), mistakes: Array.from({ length: 6 }, (_, k) => ({ cls: "wrong_word", s: 2, a: 1 + ((i + k) % 280), w: 1 + (k % 3), text: "كلمة" })) }); t += 43200000; }
    localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
    localStorage.setItem("tasmee.covered", JSON.stringify(Array.from({ length: 6000 }, (_, i) => i + 1)));
  }
}, [scen, !!process.env.FONTS]);
const trace = async (run) => {
  const evs = [];
  cdp.on("Tracing.dataCollected", (d) => evs.push(...d.value));
  await cdp.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "cc", "gpu"] } });
  const t0 = Date.now();
  const out = await run();
  const wall = Date.now() - t0;
  const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
  await cdp.send("Tracing.end"); await done;
  // the page's own main thread (the one that runs its tasks), and the raster threads
  const byName = new Map(), byThread = new Map();
  for (const e of evs) { if (e.ph !== "X" || !e.dur) continue; const k = e.name; byName.set(k, (byName.get(k) ?? 0) + e.dur / 1000); }
  const names = ["RunTask", "FunctionCall", "EvaluateScript", "v8.compile", "Layout", "UpdateLayoutTree", "Paint", "PrePaint", "Layerize", "Commit", "RasterTask", "Decode Image", "ParseHTML", "MinorGC", "MajorGC", "TimerFire", "EventDispatch", "HandlePostMessage", "FireAnimationFrame", "CompositeLayers", "GPUTask"];
  const sum = {}; for (const n of names) { const v = byName.get(n); if (v) sum[n] = Math.round(v); }
  return { wall, sum, out };
};
await cdp.send("Emulation.setCPUThrottlingRate", { rate: +rateS });
const url = `http://127.0.0.1:${port}/`;
let res;
const settle = (ms) => p.waitForTimeout(ms);
if (scen === "start") {
  if (process.env.PROF) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
  res = await trace(async () => {
    const t0 = Date.now();
    await p.goto(url);
    await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 120000 });
    const shown = Date.now() - t0;
    await settle(3000);
    return { shownMs: shown, bootMs: await p.evaluate(() => Math.round(performance.now())), heapMB: Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6) };
  });
} else {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await p.goto(url); await p.waitForFunction(() => !document.getElementById("splash")); await settle(5000);
  if (scen === "take" || scen === "blind" || scen === "idle" || scen === "veiltake") {
    await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 120000 }); await settle(1500);
  }
  await p.evaluate(() => { window.__msgs = 0; window.__posts = 0; window.__long.length = 0; });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: +rateS });
  if (process.env.PROF) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
  res = await trace(async () => {
    if (scen === "flip") { for (let i = 0; i < (process.env.FONTS ? 9 : 12); i++) { await p.evaluate(() => { const el = document.getElementById("pager"); el.scrollBy({ left: -el.clientWidth, behavior: "smooth" }); }); await settle(700); } }
    if (scen === "veilflip") { for (let i = 0; i < 12; i++) { await p.evaluate(() => { const el = document.getElementById("pager"); el.scrollBy({ left: -el.clientWidth, behavior: "smooth" }); }); await settle(700); } }
    if (scen === "take" || scen === "blind" || scen === "veiltake") {
      // three pages read at four words a second
      let t = 1000, n = 0;
      for (const pg of (process.env.PAGES ? [50] : [50, 51, 52])) {
        const keys = await p.evaluate((pg) => window.pageKeys(pg), pg);
        for (const k of keys) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 250), observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] }); n++; await settle(scen === "blind" ? 40 : 60); }
      }
      return { words: n };
    }
    if (scen === "idle") { await settle(12000); }
    if (scen === "hub") { for (let i = 0; i < 6; i++) { await p.click('[data-open="hifzhub"]'); await settle(500); await p.evaluate(() => document.getElementById("sheet-x").click()); await settle(300); } }
    return {};
  });
}
if (process.env.PROF) {
  const { profile } = await cdp.send("Profiler.stop");
  const self = new Map(); const dt = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = byId.get(id); const k = (n.callFrame.functionName || "(anon)") + " " + n.callFrame.url.split("/").pop() + ":" + n.callFrame.lineNumber + ":" + n.callFrame.columnNumber; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0) / 1000); });
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, +process.env.PROF || 22).map(([k, v]) => Math.round(v) + "ms " + k).join("\n"));
}
const extra = await p.evaluate(() => ({ workerMsgs: window.__msgs, posts: window.__posts || 0, long: window.__long.length, longMax: Math.max(0, ...window.__long), longSum: window.__long.reduce((a, b) => a + b, 0), rate: 0 }));
console.log(JSON.stringify({ scen, rate: +rateS, wall: res.wall, ...res.out, ...extra, ms: res.sum, errs: errs.slice(0, 3) }));
await b.close();
