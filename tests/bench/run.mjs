import { createTilawa, readWav } from "@tilawa/core/node"; import fs from "fs";
const t = await createTilawa({ modelDir: "/home/claude/app/web2/public/v3/models/tilawa-v3-lite-c16-l256-int8/1", telemetry: false });
const LAHN = ["short_vowel","consonant_h_ha","consonant_ain_hamza","consonant_sad_sin","consonant_dad_dal","consonant_ta_ta","consonant_qaf_kaf","consonant_dhal_zay","consonant_tha_sin","long_vowel","consonant_zha_dhal","consonant_kha_ha","consonant_shin_sin"];
const [mod, of] = process.argv.slice(2).map(Number); const t0 = Date.now(); let sec = 0;
const fl = fs.readdirSync("/tmp/bench/w").filter((f) => f.endsWith(".wav")).filter((_, i) => i % of === mod);
for (const f of fl) {
  const out = "/tmp/bench/w/" + f.replace(".wav", ".ev"); if (fs.existsSync(out)) continue;
  const w = await readWav("/tmp/bench/w/" + f), pcm = w.samples ?? w.pcm ?? w, sr = w.sampleRate ?? 16000;
  const s = t.startFreeRecitation({ confirm: { after: "next-word" }, pronunciation: { classes: LAHN } }), ev = [];
  let fed = 0; s.subscribe((e) => ev.push([fed / sr, e.type === "position" ? { type: "p", state: e.state, timeMs: e.timeMs, n: e.observed?.length, wd: e.withdrawn, o: (e.observed ?? []).slice(0, 3).map((o) => ({ w: [o.word.surah, o.word.ayah, o.word.word], f: [o.span.start.surah, o.span.start.ayah, o.span.start.word], c: o.confidence, cost: o.cost, per: o.per })) } : { type: e.type, id: e.id, state: e.state, cls: e.errorClass, l: e.location && [e.location.surah, e.location.ayah, e.location.word], c: e.confidence }]));
  const step = Math.round(sr * 0.08);
  for (let i = 0; i < pcm.length; i += step) { fed = Math.min(pcm.length, i + step); await s.pushAudio(pcm.subarray(i, i + step), sr); }
  await s.end(); fs.writeFileSync(out, JSON.stringify(ev)); sec += pcm.length / sr;
  console.log(f, Math.round(sec), "s of sound in", Math.round((Date.now() - t0) / 1000));
}
