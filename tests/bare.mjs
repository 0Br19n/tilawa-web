// The engine alone, as its own package gives it (Node): no app, no settings of ours. To tell what is the engine's
// and what is the app's when a recording is judged wrongly (7.50: the false mistakes were ours, not the engine's).
//   mkdir /tmp/bare && cd /tmp/bare && npm i @tilawa/core@3.0.0 onnxruntime-node && cp <tests>/bare.mjs .
//   POL=def node bare.mjs mulk_ok ok_kahf_sudais …      (names of tests/jump/*.wav; JUMP=<dir> for another folder)
//   POL: def (the engine's own policy) | nw (confirm at the next word) | lahn (the app's classes of the word itself)
//        | tj (every class of pronunciation) | app (delay + the classes)
//   ALL=1 lists every checker event's last state, not only the confirmed; POSN=1 counts position events; TYPES=1
import { createTilawa, readWav } from "@tilawa/core/node";
const t = await createTilawa({ cacheDir: "/tmp/bare/cache", telemetry: false });
for (const f of process.argv.slice(2)) {
  const wav = await readWav(`${process.env.JUMP ?? "/home/claude/test/jump"}/${f}.wav`);
  const LAHN = ["short_vowel", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal", "consonant_ta_ta", "consonant_qaf_kaf", "consonant_tha_sin", "long_vowel", "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin"];
  const POL = { def: undefined, app: { confirm: { after: "delay", ms: 2500 }, pronunciation: { classes: LAHN } }, nw: { confirm: { after: "next-word" } }, lahn: { pronunciation: { classes: [...LAHN, "consonant_dhal_zay"] } }, tj: { pronunciation: true } }[process.env.POL ?? "def"];
  const s = t.startFreeRecitation(POL);
  const ev = [];
  s.subscribe((e) => ev.push(e));
  const pcm = wav.samples ?? wav.pcm ?? wav, sr = wav.sampleRate ?? 16000, step = Math.round(sr * 0.5);
  for (let i = 0; i < pcm.length; i += step) await s.pushAudio(pcm.subarray(i, i + step), sr);
  await s.end();
  if (process.env.POSN) console.log("   ", f, "position events with a word:", ev.filter((e) => e.type === "position" && e.observed?.[0]?.word).length, "| states:", [...new Set(ev.filter((e) => e.type === "position").map((e) => e.state))].join(","));
  const ck = ev.filter((e) => e.errorClass);
  if (process.env.TYPES) { const h = {}; for (const e of ev) h[e.type] = (h[e.type] ?? 0) + 1; console.log("   types", JSON.stringify(h)); }
  const fin = new Map(); for (const e of ck) fin.set(e.id, e);
  const line = [...fin.values()].filter((e) => e.state === "confirmed" || process.env.ALL).map((e) => `${e.state}/${e.errorClass}@${e.location.surah}:${e.location.ayah}:${e.location.word}`).join("  ");
  console.log(f.padEnd(18), "events", ev.length, "| suspected", new Set(ck.map((e) => e.id)).size, "| confirmed:", line || "(none)");
}
