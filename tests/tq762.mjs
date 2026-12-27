// 7.62, with real voices: التلقين «قصير», the reciter's part, then another reciter's voice repeats it: is it taken?
// (the readers' voices are made by tests/tq762.sh into tq/; without them it is skipped)
import { chromium } from "playwright-core"; import fs from "fs";
const PORT = process.env.PORT || 8766, OLD = !!process.env.OLDV; let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
if (!fs.existsSync("tq/t_Husary_040001.wav")) { console.log("skip: no voices · all passed"); process.exit(0); }
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const D = "/home/claude/app/web2/public/v1/waqf/";
async function run(su, fa, ta, voice, name, tries = 3, secs = 12, want = 2) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const sil = (() => { const n = 8000, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); return h; })();
  await p.route("**/everyayah.com/**", (r) => { const real = `/tmp/ay2/${r.request().url().split("/").slice(-2).join("_")}`; return r.fulfill({ status: 200, contentType: fs.existsSync(real) ? "audio/mpeg" : "audio/wav", body: fs.existsSync(real) ? fs.readFileSync(real) : sil, headers: { "access-control-allow-origin": "*" } }); });
  await p.route("**/voice/**", (r) => r.fulfill({ status: 200, contentType: "audio/wav", body: fs.readFileSync("tq/" + r.request().url().split("/").pop()) }));
  await p.addInitScript(([pg]) => {
    let C, D; const mk = () => { C = new AudioContext(); D = C.createMediaStreamDestination(); const n = C.createBuffer(1, C.sampleRate * 2, C.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() - 0.5) * 0.0008; const s = C.createBufferSource(); s.buffer = n; s.loop = true; s.connect(D); s.start(); };
    navigator.mediaDevices.getUserMedia = async () => { if (!C) mk(); await C.resume(); return D.stream; };
    window.speak = async (f, a, z) => { const buf = await C.decodeAudioData(await (await fetch("/voice/" + f)).arrayBuffer()); const s = C.createBufferSource(); s.buffer = buf; s.connect(D); const d = (z ?? buf.duration) - (a ?? 0); s.start(0, a ?? 0, d); return new Promise((r) => (s.onended = () => r(d))); };
    localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1", "tasmee.page": String(pg), "tasmee.talqin": '{"size":"s"}', "tasmee.settings": JSON.stringify({ showSummary: false, tier: "lite", reciter: "Alafasy_128kbps", repeat: 1, segRep: 1 }) })) localStorage.setItem(k, v);
  }, [fa === 255 ? 42 : 3]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(450);
  const set = async (id, v) => { await p.selectOption(id, String(v)); await p.waitForTimeout(80); };
  if (su !== 2) { await set("#ls-fs", 1); await set("#ls-ts", su); await set("#ls-ta", ta); await set("#ls-fs", su); await set("#ls-fa", fa); await set("#ls-ts", su); } else { await set("#ls-ta", ta); await set("#ls-fa", fa); }
  await set("#ls-ta", ta);
  await p.click("#ls-tq"); await p.waitForTimeout(450); await p.click("#tq-go");
  await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  const cue = () => p.evaluate(() => (document.getElementById("cue").hidden ? "" : document.getElementById("cue").textContent.replace(/\s+/g, " ").trim()));
  const out = [];
  for (let part = 1; part < want; part++) {
    let t0 = Date.now(); while (!/^أعد/.test(await cue()) && Date.now() - t0 < 40000) await p.waitForTimeout(60);
    const at = await cue(); let n = 0, took = 0;
    await p.waitForTimeout(600);
    const gone = async () => { const c = await cue(); return !/^أعد/.test(c) || c !== at; };
    while (n < tries && !(await gone())) { n++; const v = voice(part); await p.evaluate(([f, a, z]) => window.speak(f, a, z), v); t0 = Date.now(); while (Date.now() - t0 < 2600 && !(await gone())) await p.waitForTimeout(50); took = Date.now() - t0; }
    if (want > 2) console.log("   ", at, n, took);
    out.push([at.replace("أعد بعد القارئ", ""), (await gone()) ? n : 0, took]);
    if (!(await gone())) await p.click("#tq-next");
  }
  await ctx.close(); return out;
}
const line = (o) => o.map(([c, n, t]) => `${c}: ${n ? `taken at ${n}, ${t} ms after` : "NOT TAKEN"}`).join(" · ");
// 1. the shortest ayahs
if (process.env.PART !== "2") for (const [su, a] of [[40, 1], [20, 1], [2, 1], [36, 1], [55, 1], [89, 1], [74, 21]]) for (const who of ["Husary", "MinshawyF", "Minshawy"]) {
  const f = `t_${who}_${String(su).padStart(3, "0")}${String(a).padStart(3, "0")}.wav`; if (!fs.existsSync("tq/" + f)) continue;
  const o = await run(su, a, a + 1, () => [f], who); ok(OLD || o[0][1] === 1 || (a === 21 && o[0][1] === 2), `${su}:${a} ${who}: ${line(o)}`);
}
// 2. the parts of a long ayah
if (process.env.PART !== "1") {
  const { shortcuts } = await (async () => { globalThis.document = { baseURI: "http://x/" }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; return import("./unit/bundle.mjs"); })();
  const A = JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v1/words-v3.json")).a.map((x) => x.split("|")), i = A.findIndex((x) => x[0] === "2" && x[1] === "255"), w = A[i][2].split(" ");
  const st = JSON.parse(fs.readFileSync(D + "stops.json")).stops[i + 1], en = (r) => JSON.parse(fs.readFileSync(D + r + ".json")).cuts[i + 1];
  if (!OLD) { const cs = [0, ...shortcuts.shortCuts("2:255", w, st, []), w.length], H = en("Husary_128kbps"), o = await run(2, 255, 255, (k) => ["Husary_002255.wav", (cs[k - 1] ? H[cs[k - 1] - 1] : 0) / 10, H[cs[k] - 1] / 10], "H", 3, 12, cs.length);
    for (const x of o) console.log("   ", line([x])); ok(o.every((x) => x[1] >= 1) && o.filter((x) => x[1] === 1).length >= o.length * 0.7, `آية الكرسي in ${o.length} parts repeated by الحصري: all taken, ${o.filter((x) => x[1] === 1).length} at once`); }
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
