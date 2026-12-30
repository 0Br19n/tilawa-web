// node run.mjs <eng> <policy> <indir> <outdir> <mod> <of> [filter]
import fs from "fs"; import { pathToFileURL } from "url";
const [eng, pol, ind, outd, mod, of, filt] = process.argv.slice(2);
const { createTilawa, readWav } = await import(pathToFileURL(`/home/claude/eng/${eng}/node_modules/@tilawa/core/dist/node.js`).href);
const M = { e310x: "/home/claude/eng/m6", e251: "/home/claude/app748/web2/public/v3/models/tilawa-v3-lite-c16-l256-int8/1", e310: "/home/claude/eng/m6" };
const t = await createTilawa({ modelDir: M[eng], telemetry: false });
const LAHN = ["short_vowel","consonant_h_ha","consonant_ain_hamza","consonant_sad_sin","consonant_dad_dal","consonant_ta_ta","consonant_qaf_kaf","consonant_dhal_zay","consonant_tha_sin","long_vowel","consonant_zha_dhal","consonant_kha_ha","consonant_shin_sin"];
const P = {}; if (/nw/.test(pol)) P.confirm = { after: "next-word" }; if (/lahn/.test(pol)) P.pronunciation = { classes: LAHN };
fs.mkdirSync(outd, { recursive: true });
const fl = fs.readdirSync(ind).filter((f) => f.endsWith(".wav") && (!filt || new RegExp(filt).test(f))).filter((_, i) => i % +of === +mod);
const t0 = Date.now(); let sec = 0;
for (const f of fl) {
  const out = `${outd}/${f.replace(".wav", ".ev")}`; if (fs.existsSync(out)) continue;
  const w = await readWav(`${ind}/${f}`), sr = w.sampleRate ?? 16000; let pcm = w.samples ?? w.pcm ?? w; if (process.env.PHASE) { const n = Math.round(+process.env.PHASE * sr / 1000), q = new Float32Array(pcm.length + n); q.set(pcm, n); for (let i = 0; i < q.length; i++) q[i] = q[i] * 0.93 + (Math.random() - 0.5) * 2e-4; pcm = q; }
  let s; if (/decl/.test(pol)) { const R = JSON.parse(fs.readFileSync(`${ind}/${f.replace(".wav", ".json")}`)); s = t.startMemorization({ surah: R.s, fromAyah: R.a, toAyah: R.a2 ?? R.a }, P); } else s = t.startFreeRecitation(P);
  const ev = []; let fed = 0;
  s.subscribe((e) => ev.push([fed / sr, e.type === "position" ? { type: "p", state: e.state, timeMs: e.timeMs, n: e.observed?.length, wd: e.withdrawn, o: (e.observed ?? []).slice(0, 3).filter((o) => o.word).map((o) => ({ w: [o.word.surah, o.word.ayah, o.word.word], c: o.confidence, cost: o.cost })) } : { type: e.type, id: e.id, state: e.state, cls: e.errorClass, tm: e.timeMs, l: e.location && [e.location.surah, e.location.ayah, e.location.word], c: e.confidence, v: e.vet, ob: e.observed, ex: e.expected }]));
  const step = Math.round(sr * 0.08);
  for (let i = 0; i < pcm.length; i += step) { fed = Math.min(pcm.length, i + step); await s.pushAudio(pcm.subarray(i, i + step), sr); }
  await s.end(); fs.writeFileSync(out, JSON.stringify(ev)); sec += pcm.length / sr;
  if (!(fl.indexOf(f) % 10)) console.log(f, Math.round(sec), "s of sound in", Math.round((Date.now() - t0) / 1000));
}
console.log("DONE", Math.round(sec), Math.round((Date.now() - t0) / 1000));
