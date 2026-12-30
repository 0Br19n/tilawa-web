// the engine's own hearing kept: node post.mjs <indir> <outdir> <mod> <of> [filter]   → .pf: header n, then ids u8[n*5], probs f32[n*5], vad f32[n*2]
import fs from "fs"; import * as ort from "/home/claude/eng/e310/node_modules/onnxruntime-node/dist/index.js";
const D = "/home/claude/eng/e310/node_modules/@tilawa/core/dist/";
const { createV6StreamListener } = await import(D + "runtime/v6-listener.js"); const { ortBackend } = await import(D + "runtime/ort.js"); const { readWav } = await import(D + "node.js");
const man = JSON.parse(fs.readFileSync("/home/claude/eng/m6/manifest.json"));
const be = await ortBackend(ort.default ?? ort, "/home/claude/eng/m6/model.onnx", "onnxruntime-node", { executionProviders: ["cpu"], intraOpNumThreads: 1 });
const [ind, outd, mod, of, filt] = process.argv.slice(2); fs.mkdirSync(outd, { recursive: true });
const t0 = Date.now(); let sec = 0;
for (const f of fs.readdirSync(ind).filter((f) => f.endsWith(".wav") && (!filt || new RegExp(filt).test(f))).filter((_, i) => i % +of === +mod)) {
  const out = `${outd}/${f.replace(".wav", ".pf")}`; if (fs.existsSync(out)) continue;
  const w = await readWav(`${ind}/${f}`), pcm = w.samples ?? w.pcm ?? w, sr = w.sampleRate ?? 16000; const l = createV6StreamListener(man, be, { topK: 5 }); const I = [], P = [], V = [];
  const take = (cs) => { for (const c of cs) if (c.evidence.posteriors) { I.push(...c.evidence.posteriors.ids); P.push(...c.evidence.posteriors.probs); for (let i = 0; i < c.nFrames20ms; i++) V.push(c.vadProbs20ms[i * 3 + 1]); } };
  for (let i = 0; i < pcm.length; i += sr) take(await l.pushAudio(pcm.subarray(i, i + sr), sr)); take(await l.end());
  const n = I.length / 5, b = Buffer.alloc(4 + n * 5 + n * 20 + V.length * 4); b.writeUInt32LE(n, 0); Buffer.from(Uint8Array.from(I)).copy(b, 4); Buffer.from(Float32Array.from(P).buffer).copy(b, 4 + n * 5); Buffer.from(Float32Array.from(V).buffer).copy(b, 4 + n * 25);
  fs.writeFileSync(out, b); sec += pcm.length / sr;
}
console.log("DONE", Math.round(sec), Math.round((Date.now() - t0) / 1000));
