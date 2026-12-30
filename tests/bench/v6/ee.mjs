// The ear as the app has it: node ee.mjs <pfdir> <evdir|-> <jsondir|-> [filter]   (hearing + the engine's places → gaps, returns)
import fs from "fs"; import { Ear } from "/home/claude/eng/ear.mjs"; import { ref, wi, load, name } from "/home/claude/eng/teval.mjs";
const man = JSON.parse(fs.readFileSync("/home/claude/eng/m6/manifest.json")); export const ids = new Map([...man.tokens].map((c, i) => [c, i + 1]));
export function ear(pf, ev, start) { // start: [word] when there is no engine log
  const out = []; let now = 0; const E = new Ear((e) => out.push(e.from ? { ...e, now, f: wi.get(Object.values(e.from).join(':')), t: wi.get(Object.values(e.to ?? e.at).join(':')) } : { ...e, now, f: wi.get(Object.values(e.to ?? e.at).join(':')), t: wi.get(Object.values(e.to ?? e.at).join(':')) }));
  const P = ev ? ev.filter(([, e]) => e.type === "p" && e.o?.length && e.state === "locked") : [[0.33, { timeMs: 0, state: "locked", o: [{ w: name(start).split(":").map(Number) }] }]]; let i = 0;
  for (let f = 0; f < pf.n; f += 8) { const m = Math.min(8, pf.n - f); now = (f + m) * 0.04; const vad = new Float32Array(m * 6); for (let q = 0; q < m; q++) vad[q * 6 + 1] = vad[q * 6 + 4] = pf.voice[f + q];
    E.on({ type: "heard", index: ref, ids, post: { startFrame: f, nFrames: m, k: 5, ids: pf.ids.subarray(f * 5, (f + m) * 5), probs: pf.probs.subarray(f * 5, (f + m) * 5) }, vad, n20: m * 2 });
    while (i < P.length && P[i][0] <= now + 0.001) { const [t, e] = P[i++]; E.on({ type: "position", state: "locked", timeMs: e.timeMs ?? t * 1000, observed: e.o.map((o) => ({ word: { surah: o.w[0], ayah: o.w[1], word: o.w[2] } })) }); } }
  return out; }
if (process.argv[1].endsWith("ee.mjs")) {
  const [pd, ed, jd, filt] = process.argv.slice(2); const by = {}, fals = [], hits = [], inf = (g) => `m${g.margin.toFixed(1)} n${g.sounds} s${ref.words[g.t].start - ref.words[g.f].end} r${g.pace.toFixed(1)}`, miss = []; let sec = 0; const t0 = Date.now();
  for (const f of fs.readdirSync(pd).filter((f) => f.endsWith(".pf") && (!filt || new RegExp(filt).test(f)))) { const n = f.slice(0, -3); let pf; try { pf = load(`${pd}/${f}`); } catch { continue; }
    const R = jd !== "-" && fs.existsSync(`${jd}/${n}.json`) ? JSON.parse(fs.readFileSync(`${jd}/${n}.json`)) : null, evf = `${ed}/${n}.ev`; const has = ed !== "-" && fs.existsSync(evf); if (!has && !R?.t) continue; sec += pf.n * 0.04;
    const G = ear(pf, has ? JSON.parse(fs.readFileSync(evf)) : null, R?.t && !has ? wi.get(`${R.s}:${R.a}:${R.pick ? Math.min(...R.t.map((x) => x[0])) : 1}`) : 0).filter((e) => e.type === "gap"); const T = [];
    if (R?.gone?.length) T.push([wi.get(`${R.s}:${R.gone[0]}:1`), wi.get(`${R.s}:${R.gone.at(-1) + 1}:1`) - 1, R.t.find((x) => x[0] > R.gone.at(-1))[1], `skip${R.gone.length}`]);
    else if (R?.pick) for (const p of R.pick) T.push([wi.get(`${R.s}:${R.a}:${p}`), wi.get(`${R.s}:${R.a}:${p}`), R.t.find((x) => x[0] > p && x[1] !== null)?.[1] ?? 0, R.kind]);
    const used = new Set();
    for (const x of T) { const b = (by[x[3]] ??= { n: 0, h: 0, l: [] }); b.n++; const g = G.find((g) => g.f + 1 <= x[1] + 1 && g.t - 1 >= x[0] - 1); if (g) { b.h++; used.add(g); hits.push(`${x[3]} ${inf(g)}`); b.l.push(g.now - x[2]); } else miss.push(`${n}@${name(x[0])}`); }
    for (const g of G) if (!used.has(g) && !T.some((x) => g.f + 1 <= x[1] + 2 && g.t - 1 >= x[0] - 2)) fals.push(`${n} ${name(g.f)}→${name(g.t)} @${g.now.toFixed(1)} ${inf(g)}`); }
  const q = (l) => { l.sort((a, b) => a - b); return l.length ? `${l[l.length >> 1].toFixed(1)}/${l[Math.floor(l.length * 0.9)].toFixed(1)}s` : "-"; };
  console.log(`${pd} ${filt ?? ""}: ${(sec / 60).toFixed(0)} min, ${((Date.now() - t0) / 1000).toFixed(0)}s | ` + Object.entries(by).map(([k, b]) => `${k} ${b.h}/${b.n} ${q(b.l)}`).join("  ") + ` | false ${fals.length}`); if (process.env.H) fs.writeFileSync(process.env.H, hits.join('\n')); if (process.env.V) { console.log("   " + fals.slice(0, 40).join("\n   ")); if (process.env.V > 1) console.log(" missed " + miss.join(" ")); }
}
