// engine 2.5.1's hearing kept as post.mjs keeps 3.1.0's: node post2.mjs <indir> <outdir> <mod> <of> [filter]
import fs from "fs"; import * as ort from "/home/claude/eng/e310/node_modules/onnxruntime-node/dist/index.js";
const D = "/home/claude/eng/e251/node_modules/@tilawa/core/dist/"; const { createListener } = await import(D + "runtime/listener.js"); const { ortBackend } = await import(D + "runtime/ort.js"); const { readWav } = await import(D + "node.js");
const MD = "/home/claude/app748/web2/public/v3/models/tilawa-v3-lite-c16-l256-int8/1/"; const man = JSON.parse(fs.readFileSync(MD + "manifest.json"));
const be = await ortBackend(ort.default ?? ort, MD + "model.onnx", "onnxruntime-node", { executionProviders: ["cpu"], intraOpNumThreads: 1 });
const [ind, outd, mod, of, filt] = process.argv.slice(2); fs.mkdirSync(outd, { recursive: true }); const t0 = Date.now(); let sec = 0;
for (const f of fs.readdirSync(ind).filter((f) => f.endsWith(".wav") && (!filt || new RegExp(filt).test(f))).filter((_, i) => i % +of === +mod)) {
  const out = `${outd}/${f.replace(".wav", ".pf")}`; if (fs.existsSync(out)) continue; const w = await readWav(`${ind}/${f}`), pcm = w.samples ?? w.pcm ?? w, sr = w.sampleRate ?? 16000; const l = createListener({ manifest: man, backend: be }, { posteriors: true, topK: 5 }); const I = [], P = [], V = [];
  const take = (cs) => { for (const c of (Array.isArray(cs) ? cs : cs ? [cs] : [])) if (c.posteriors) { const k = c.posteriors.k, n = c.posteriors.nFrames; for (let t = 0; t < n; t++) for (let j = 0; j < 5; j++) { const id = j < k ? c.posteriors.ids[t * k + j] : 0; I.push(id === 1 ? 0 : id); P.push(j < k ? c.posteriors.probs[t * k + j] : 0); } const ss = c.heads?.aux?.speechState; for (let t = 0; t < 2 * n; t++) V.push(ss ? 1 - ss[t * 3] : 1); } };
  for (let i = 0; i < pcm.length; i += sr) take(await l.push(pcm.subarray(i, i + sr), sr)); take(await l.end());
  const n = I.length / 5, b = Buffer.alloc(4 + n * 25 + V.length * 4); b.writeUInt32LE(n, 0); Buffer.from(Uint8Array.from(I)).copy(b, 4); Buffer.from(Float32Array.from(P).buffer).copy(b, 4 + n * 5); Buffer.from(Float32Array.from(V).buffer).copy(b, 4 + n * 25); fs.writeFileSync(out, b); sec += pcm.length / sr; }
console.log("DONE", Math.round(sec), Math.round((Date.now() - t0) / 1000));
