// The app's own ear (src/trail.ts, src/ear.ts): given what an engine would hear, sound by sound, it says where the reading
// is, what was left out, and when the reader is back; and says nothing of a reading that is right.
import { execSync } from "child_process"; import fs from "fs";
const W = process.env.WEB ?? "/home/claude/app/web2", out = "/tmp/ear769.mjs";
execSync(`npx esbuild ${W}/src/ear.ts --bundle --format=esm --outfile=${out} --log-level=error`, { cwd: W });
const { Ear } = await import(out);
const { loadReferenceIndex } = await import(`${W}/node_modules/@tilawa/core/dist/index.js`);
const index = loadReferenceIndex(JSON.parse(fs.readFileSync(`${W}/public/v6/reference/ref-v6-45.json`)));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const chars = [...new Set(index.phonemes)].sort(), ids = new Map(chars.map((c, i) => [c, i + 1]));
const wi = new Map(index.words.map((w, i) => [`${w.surah}:${w.ayah}:${w.word}`, i])), nm = (w) => `${w.surah}:${w.ayah}:${w.word}`;
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
/** a reading: words (their indexes), { hush: seconds of silence }, { deaf: seconds of a voice not made out }, { say: "sounds" } */
function hear(items, { per = 3, noise = 0.04, lockAt = 2, seen } = {}) {
  const F = [], at = []; // frames: [id, p, voice]
  const push = (id, p, v = 1) => F.push([id, p, v]);
  const sounds = (s) => { for (const c of s) { const r = rnd(); if (r < noise / 2) { for (let i = 0; i < per; i++) push(0, 0.95); continue; } const id = r < noise ? 1 + Math.floor(rnd() * chars.length) : ids.get(c); push(id, 0.92); for (let i = 1; i < per; i++) push(0, 0.95); } };
  push(0, 0.95, 0); for (let i = 0; i < 12; i++) push(0, 0.97, 0);
  for (const x of items) { if (typeof x === "number") { const w = index.words[x]; sounds(index.phonemes.slice(w.start, w.end)); at.push([F.length, x]); } else if (x.hush) for (let i = 0; i < x.hush * 25; i++) push(0, 0.98, 0); else if (x.deaf) for (let i = 0; i < x.deaf * 25; i++) push(0, 0.97, 1); else sounds(x.say); }
  for (let i = 0; i < 25; i++) push(0, 0.98, 0);
  const got = [], e = new Ear((m) => { if (m.type !== "ear") got.push({ ...m, now }); else seen?.push(nm(m.at)); }); let now = 0, a = 0;
  // (the engine finds the reading after its first words, and goes on reporting only the place it found: it is the ear that is tried)
  for (let f = 0; f < F.length; f += 8) {
    const m = F.slice(f, f + 8), n = m.length, idv = new Uint8Array(n * 5), pr = new Float32Array(n * 5), vad = new Float32Array(n * 6);
    m.forEach(([id, p, v], i) => { idv.set([id, id === 0 ? 1 : 0, 2, 3, 4], i * 5); pr.set([p, (1 - p) * 0.7, 0.01, 0.005, 0.002], i * 5); vad.set([1 - v, v, 0, 1 - v, v, 0], i * 6); });
    now = (f + n) * 40; e.on({ type: "heard", index, ids, post: { startFrame: f, nFrames: n, k: 5, ids: idv, probs: pr }, vad, n20: n * 2 });
    if (a < 1 && at[lockAt - 1] && now >= at[lockAt - 1][0] * 40) { a = 1; const w = index.words[at[lockAt - 1][1]]; e.on({ type: "position", state: "locked", timeMs: at[lockAt - 1][0] * 40, observed: [{ word: { surah: w.surah, ayah: w.ayah, word: w.word } }] }); }
  }
  return { got, at };
}
const range = (a, b) => { const o = []; for (let i = wi.get(a); i <= wi.get(b); i++) o.push(i); return o; };
const say = (g) => g.map((x) => `${x.type} ${x.from ? nm(x.from) + "→" : ""}${nm(x.to)}`).join(", ");
{ let bad = [], n = 0; for (const [a, b] of [["2:1:1", "2:40:5"], ["55:1:1", "55:78:5"], ["67:1:1", "67:30:9"], ["26:1:1", "26:60:3"], ["78:1:1", "80:42:4"], ["109:1:1", "114:6:3"]]) { const r = range(a, b); n += r.length; const { got } = hear(r); if (got.length) bad.push(say(got)); } ok(bad.length <= 1, `read right, ${n} words, one sound in twenty-five unheard or wrong: nothing said, or once: ${bad.join(" | ")}`); }
{ const seen = []; hear(range("67:1:1", "67:5:12"), { seen }); const w = range("67:1:3", "67:5:12").map((i) => nm(index.words[i])); const miss = w.filter((k) => !seen.includes(k)); ok(miss.length <= 3 && seen.filter((k, i) => i && wi.get(k) < wi.get(seen[i - 1])).length === 0, `it follows, word by word and never back: ${seen.length} places, missed ${miss.join(" ") || "none"}`); }
let L = [];
for (const [s, a] of [[2, 6], [2, 30], [18, 5], [36, 12], [67, 3], [78, 20], [55, 10], [19, 8]]) for (const n of [1, 2, 3, 5]) {
  const a0 = Math.max(1, a - 2), end = Math.min(index.words.filter((w) => w.surah === s).at(-1).ayah, a + n + 2), last = (x) => index.words.filter((w) => w.surah === s && w.ayah === x).length;
  const { got, at } = hear([...range(`${s}:${a0}:1`, `${s}:${a}:${last(a)}`), ...range(`${s}:${a + n + 1}:1`, `${s}:${end}:${last(end)}`)]);
  const g = got.find((x) => x.type === "gap"), i0 = at.findIndex((x) => x[1] >= wi.get(`${s}:${a + n + 1}:1`)), t0 = at[i0 - 1][0] * 40;
  const good = g && wi.get(nm(g.from)) >= wi.get(`${s}:${a}:${last(a)}`) - 1 && wi.get(nm(g.to)) - wi.get(`${s}:${a + n + 1}:1`) <= 1 && got.filter((x) => x.type === "gap").length === 1;
  if (good) L.push((g.now - t0) / 1000); else console.log(`   ${s}:${a}+${n}: ${say(got)}`);
}
L.sort((a, b) => a - b); ok(L.length >= 30, `ayahs left out, one to five: ${L.length} of 32 told once and in their place`); ok(L[L.length >> 1] < 2 && L.at(-1) < 5, `…${L[L.length >> 1].toFixed(1)} s after going on, ${L.at(-1).toFixed(1)} at most`);
{ let h = 0, n = 0; for (let w = 12; w < 60; w += 4) { const r = range("2:255:1", "2:256:20"); if (w >= r.length - 5) break; n++; const { got } = hear(r.filter((_, i) => i !== w)); const g = got.filter((x) => x.type === "gap"); if (g.length === 1 && Math.abs(wi.get(nm(g[0].from)) - (r[w] - 1)) <= 1) h++; } ok(h >= n * 0.7, `one word left out: ${h} of ${n}`); }
{ // the reader stops, goes back for the ayah, and reads on
  const r1 = range("67:1:1", "67:2:11"), { got } = hear([...r1, ...range("67:4:1", "67:4:7"), { hush: 1 }, ...range("67:3:1", "67:5:12")]);
  ok(/^gap 67:2:11→67:4:1, back 67:3:1$/.test(say(got)), "an ayah left out, then gone back for: " + say(got));
  const { got: g2 } = hear([...r1, ...range("67:4:1", "67:4:7"), { hush: 1 }, ...range("67:2:1", "67:5:12")]); ok(/^gap 67:2:11→67:4:1, back 67:3:1$/.test(say(g2)), "…from the ayah before it: " + say(g2));
}
{ // read again and gone on from where he was: nothing was left out
  const { got } = hear([...range("67:1:1", "67:3:18"), { hush: 0.6 }, ...range("67:3:1", "67:3:5"), { hush: 0.6 }, ...range("67:4:1", "67:5:12")]); ok(!got.some((x) => x.type === "gap"), "some words read again, then on from where he had reached: " + (say(got) || "nothing"));
  const { got: g2 } = hear([...range("67:1:1", "67:2:11"), ...range("67:2:4", "67:2:11"), ...range("67:3:1", "67:4:10")]); ok(!g2.length, "half an ayah read twice: " + (say(g2) || "nothing"));
}
{ // a page read twice, and an ayah left out the second time
  const { got } = hear([...range("67:1:1", "67:6:7"), { hush: 1 }, ...range("67:1:1", "67:3:18"), ...range("67:5:1", "67:6:7")]); ok(/^gap 67:3:18→67:5:1$/.test(say(got)), "read again from the start, an ayah left out this time: " + say(got)); }
{ const r = range("67:1:1", "67:4:10"), i = r.indexOf(wi.get("67:3:9")); const { got } = hear([...r.slice(0, i), { deaf: 3 }, ...r.slice(i + 4)]); ok(!got.some((x) => x.type === "gap") && got.some((x) => x.type === "unheard"), "three seconds of a voice not made out: not called left out: " + say(got)); }
{ const r = range("67:1:1", "67:4:10"); const { got } = hear([{ say: "ءaعūذuبiلɫāهi" }, ...r]); ok(!got.length, "الاستعاذة before it: " + (say(got) || "nothing")); }
{ const { got } = hear(range("67:1:1", "67:12:9"), { per: 2, noise: 0.12 }); ok(!got.length, "read at a gallop, one sound in eight lost: " + (say(got) || "nothing")); }
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
