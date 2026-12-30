// node teval.mjs <kind> <pfdir> <evdir> [json dir] : the app's own ear against the truth
import fs from "fs"; import { Trail, P } from "/home/claude/eng/trail.mjs"; if (process.env.P) Object.assign(P, JSON.parse(process.env.P));
const D = "/home/claude/eng/e310/node_modules/@tilawa/core/dist/"; const { loadReferenceIndex } = await import(D + "index.js");
const V2 = !!process.env.V2; const lib2 = V2 ? await import("/home/claude/eng/e251/node_modules/@tilawa/core/dist/index.js") : null;
export const ref = V2 ? lib2.loadReferenceIndex(JSON.parse(fs.readFileSync("/home/claude/app748/web2/public/v3/reference/ref-v3.json"))) : loadReferenceIndex(JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v6/reference/ref-v6-45.json")));
const toks = V2 ? [..."|ءبتثجحخدذرزسشصضطظعغفقكلمنهويںaiuAIU~"] : [...JSON.parse(fs.readFileSync("/home/claude/eng/m6/manifest.json")).tokens]; export const tok = new Map(toks.map((c, i) => [c, i + 1])); const ns = tok.get("§") ?? -1;
export const wi = new Map(ref.words.map((w, i) => [`${w.surah}:${w.ayah}:${w.word}`, i]));
export function load(f) { const b = fs.readFileSync(f), n = b.readUInt32LE(0); const ids = new Uint8Array(b.subarray(4, 4 + n * 5)); const probs = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n * 5, b.byteOffset + 4 + n * 25)); const v2 = new Float32Array(b.buffer.slice(b.byteOffset + 4 + n * 25, b.byteOffset + b.length)), voice = new Float32Array(n); for (let i = 0; i < n; i++) voice[i] = Math.max(v2[2 * i] ?? 0, v2[2 * i + 1] ?? 0); return { n, ids, probs, voice }; }
export function run(pf, ev, at0) {
  if (at0) { const t = new Trail(ref, (c) => tok.get(c) ?? 0, ns), gaps = [], pos = []; t.anchor(at0[1]); for (let f = Math.max(0, Math.round(at0[0] / 0.04)); f < pf.n; f += 8) { const m = Math.min(8, pf.n - f); gaps.push(...t.push({ startFrame: f, nFrames: m, k: 5, ids: pf.ids.subarray(f * 5, (f + m) * 5), probs: pf.probs.subarray(f * 5, (f + m) * 5), voice: pf.voice.subarray(f, f + m) })); pos.push([((f + m) * 40) / 1000, t.here]); } return { gaps, lock: [0, at0[1]], pos }; }
  let i = 0; while (i < ev.length && !(ev[i][1].type === "p" && ev[i][1].state === "locked" && ev[i][1].o?.length)) i++;
  if (i >= ev.length) return { gaps: [], lock: null };
  const L = ev[i][1], w = wi.get(L.o[0].w.join(":")), at = Math.round((L.timeMs ?? ev[i][0] * 1000) / 40);
  const t = new Trail(ref, (c) => tok.get(c) ?? 0, ns); t.anchor(w); const gaps = []; const pos = [];
  for (let f = Math.max(0, at); f < pf.n; f += 8) { const m = Math.min(8, pf.n - f); gaps.push(...t.push({ startFrame: f, nFrames: m, k: 5, ids: pf.ids.subarray(f * 5, (f + m) * 5), probs: pf.probs.subarray(f * 5, (f + m) * 5), voice: pf.voice.subarray(f, f + m) })); pos.push([((f + m) * 40) / 1000, t.here]); }
  return { gaps, lock: [at * 0.04, w], pos };
}
export const ph = (g) => ref.words[g.to].start - ref.words[g.from].end;
export const name = (i) => { const w = ref.words[i]; return w ? `${w.surah}:${w.ayah}:${w.word}` : "?"; };
if (process.argv[1]?.endsWith("teval.mjs")) {
  const [kind, pd, ed, jd, filt] = process.argv.slice(2); let N = 0, H = 0, F = 0, sec = 0; const hits = [], lat = [], miss = [], fals = []; const t0 = Date.now(); const by = {};
  for (const f of fs.readdirSync(pd).filter((f) => f.endsWith(".pf") && (!filt || new RegExp(filt).test(f)))) {
    const n = f.slice(0, -3); const pf = load(`${pd}/${f}`); sec += pf.n * 0.04;
    const R = jd && fs.existsSync(`${jd}/${n}.json`) ? JSON.parse(fs.readFileSync(`${jd}/${n}.json`)) : null; const T = []; const r = R ? run(pf, null, [0, wi.get(`${R.s}:${R.a}:${R.pick ? Math.min(...R.t.map((x) => x[0])) : 1}`)]) : run(pf, JSON.parse(fs.readFileSync(`${ed}/${n}.ev`)));
    if (R?.gone?.length) { const nx = R.t.find((x) => x[0] > R.gone.at(-1)); T.push([wi.get(`${R.s}:${R.gone[0]}:1`), wi.get(`${R.s}:${R.gone.at(-1) + 1}:1`) - 1, nx[1], `skip${R.gone.length}`]); }
    else if (R?.pick) for (const p of R.pick) { const e = R.t.find((x) => x[0] === p), at = R.t.find((x) => x[0] > p && x[1] !== null); T.push([wi.get(`${R.s}:${R.a}:${p}`), wi.get(`${R.s}:${R.a}:${p}`), at?.[1] ?? 0, R.kind, R.kind === "omit" || R.kind === "short" || R.kind === "two" ? 1 : 0]); }
    const used = new Set();
    for (const x of T) { if (x[4] === 0 && !process.env.ALLK) continue; const b = (by[x[3]] ??= { n: 0, h: 0, l: [] }); b.n++; N++; const g = r.gaps.find((g) => g.from + 1 <= x[1] + 1 && g.to - 1 >= x[0] - 1); if (g) { H++; b.h++; used.add(g); hits.push(`${n}:m${g.margin.toFixed(0)},n${g.labels},d${g.deaf},s${ph(g)}`); lat.push(g.at / 1000 - x[2]); b.l.push(g.at / 1000 - x[2]); } else miss.push(`${n}@${name(x[0])}`); }
    for (const g of r.gaps) if (!used.has(g) && !T.some((x) => g.from + 1 <= x[1] + 2 && g.to - 1 >= x[0] - 2)) { F++; fals.push(`${n} ${name(g.from)}→${name(g.to)} @${(g.at / 1000).toFixed(1)} m${g.margin.toFixed(1)} n${g.labels} deaf${g.deaf} skip${ph(g)}`); }
  }
  const q = (l) => { l.sort((a, b) => a - b); return l.length ? `${l[Math.floor(l.length / 2)].toFixed(1)}/${l[Math.floor(l.length * 0.9)].toFixed(1)}s` : "-"; };
  console.log(`${pd}: ${H}/${N} (${(100 * H / Math.max(1, N)).toFixed(0)}%) after going on: ${q(lat)} | false ${F} in ${(sec / 60).toFixed(0)} min | ${((Date.now() - t0) / 1000).toFixed(0)}s`, Object.entries(by).map(([k, b]) => `${k} ${b.h}/${b.n} ${q(b.l)}`).join("  "));
  if (process.env.V) { console.log(" hits:", hits.join("  ")); console.log(" missed:", miss.slice(0, 25).join("  ")); console.log(" false:\n   " + fals.slice(0, 40).join("\n   ")); }
}
