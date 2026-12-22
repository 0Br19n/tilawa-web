// التلقين with a real voice: node tqreal.mjs <wav> <secs> <fromAyah> <toAyah> <each> <whole> [reciterSecs]
import { chromium } from "playwright-core";
const [wavN, secs, fa, ta, each, whole, rs = "2"] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/${wavN}.wav%noloop`] });
const n = 16000 * +rs, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40);
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", (e) => console.log("pageerror:", e.message));
await p.route("**/everyayah.com/**", (r) => r.fulfill({ status: 200, contentType: "audio/wav", body: h, headers: { "access-control-allow-origin": "*" } }));
await p.addInitScript(([ex]) => {
  const W = window.Worker; window.__ev = [];
  window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener("message", (e) => { if (e.data && e.data.t === "ev") window.__ev.push([Date.now(), e.data.e]); }); } };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "562"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...JSON.parse(ex || "{}") })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
  localStorage.setItem("tasmee.talqin", JSON.stringify({ each: +"EACH", whole: +"WHOLE" }));
}, [process.env.EX || ""]);
await p.addInitScript(`localStorage.getItem("tasmee.talqin")||0; if(!sessionStorage.getItem("y")){sessionStorage.setItem("y","1");localStorage.setItem("tasmee.talqin", JSON.stringify({each:${+each},whole:${+whole}}));}`);
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
const toasts = []; await p.exposeFunction("logT", (t) => toasts.push(t));
await p.evaluate(() => new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.textContent && window.logT(n.textContent)))).observe(document.getElementById("toast"), { childList: true }));
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(450);
await p.click('#sheet [data-f="talqin"]'); await p.waitForTimeout(450);
await p.selectOption("#tq-fa", fa); await p.selectOption("#tq-ta", ta); await p.waitForTimeout(100);
await p.click("#tq-go");
await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const t0 = Date.now(); let last = "";
while (Date.now() - t0 < +secs * 1000) {
  const st = await p.evaluate(() => (document.getElementById("mic").classList.contains("live") ? "" : "[stopped] ") + (document.getElementById("cue").hidden ? "" : document.getElementById("cue").textContent.replace(/\s+/g, " ").trim()) + " | cur=" + (document.querySelector("#pager .w.cur")?.dataset.k ?? "-") + " said=" + document.querySelectorAll("#pager .w.said").length);
  if (st !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), st); last = st; }
  await p.waitForTimeout(150);
}
const ev = await p.evaluate(() => window.__ev);
let lp = "";
console.log("--- engine positions (time since take start):");
for (const [t, e] of ev) { if (e.type !== "position") continue; const o = e.observed?.[0]; const s = `${e.state[0]} ${o ? o.word.surah + ":" + o.word.ayah + ":" + o.word.word : "-"}${e.hold ? " HOLD" : ""}`; if (s !== lp) console.log(((t - t0) / 1000).toFixed(1).padStart(6), s); lp = s; }
console.log("toasts:", JSON.stringify(toasts));
console.log("takes:", await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]").map((s) => ({ n: s.ayahs.length, kind: s.kind, m: (s.mistakes || []).length })))));
await b.close();
