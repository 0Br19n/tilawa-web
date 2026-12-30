import { defineConfig, defaultClientConditions } from "vite";
import fs from "fs";
import { early, EARLY_FILE } from "./scripts/early.mjs";
// the version shown in the settings is the Android app's own (one number for the app and the site)
const manifest = fs.readFileSync(new URL("../android/AndroidManifest.xml", import.meta.url), "utf8");
const version = /versionName="([^"]+)"/.exec(manifest)?.[1] ?? "";
/**
 * (7.34) The engine library's microphone tap sends the screen's thread a message for every 128 samples: 375 a second
 * at 48 kHz, each passed on to the engine's worker, which answers each one: some 750 messages a second on the screen's
 * thread all through a recitation. Here its worklet is replaced, when the app is built, by one that sends 40 ms of
 * sound at a time (25 messages a second); the rest of the library's microphone code is as it is. Should the library
 * change that code, the build stops here rather than ship the old tap unnoticed.
 */
const TAP = `registerProcessor("tilawa-tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.max(128, Math.round(sampleRate * 0.04 / 128) * 128); this.b = new Float32Array(this.n); this.i = 0; }
  process(inputs) {
    const c = inputs[0] && inputs[0][0];
    if (c) {
      if (this.i + c.length > this.n) { this.port.postMessage(this.b.slice(0, this.i)); this.i = 0; }
      this.b.set(c, this.i); this.i += c.length;
      if (this.i >= this.n) { this.port.postMessage(this.b.slice(0)); this.i = 0; }
    }
    return true;
  }
});`;
let tapped = 0;
const micBatch = {
  name: "tilawa-mic-batch",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (!/[\\/]@tilawa[\\/]core[\\/]dist[\\/](runtime[\\/])?web\.js$/.test(id.split("?")[0]!)) return null;
    const a = code.indexOf("const WORKLET = `"), b = a < 0 ? -1 : code.indexOf("`;", a);
    if (a < 0 || b < 0 || !code.slice(a, b).includes("this.port.postMessage(c.slice(0))")) throw new Error("tilawa-mic-batch: the library's microphone worklet is not as expected in " + id);
    tapped++;
    return { code: code.slice(0, a) + "const WORKLET = `" + TAP.replace(/`/g, "") + code.slice(b), map: null };
  },
  buildEnd() { if (!tapped) throw new Error("tilawa-mic-batch: the library's microphone worklet was not found: nothing was replaced"); },
};
/** the engine's verifier asked half a second after a suspicion (scripts/early.mjs), in the worker, where the engine runs.
 *  (The app has another worker, the recorder's; so whether it was added is looked at when the whole build is done.) */
let vetted = 0;
const earlyVet = {
  name: "tilawa-early-vet",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (!EARLY_FILE.test(id.split("?")[0]!)) return null;
    vetted++;
    return { code: early(code), map: null };
  },
};
const earlyVetCheck = { name: "tilawa-early-vet-check", closeBundle() { if (!vetted) throw new Error("tilawa-early-vet: the engine's session was not found: nothing was added"); } };
export default defineConfig({
  plugins: [micBatch, earlyVetCheck],
  base: "/",
  define: { __APP_VERSION__: JSON.stringify(version) },
  // onnxruntime-web's non-bundled build: the SDK loads its .mjs/.wasm from <engine>/runtime/ort/<version>/,
  // so don't inline them into the worker or copy the 29.5 MB .wasm into dist/assets.
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", ...defaultClientConditions] },
  worker: { format: "es", plugins: () => [earlyVet] },
  build: {
    target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 5000,
    // The page itself takes only the microphone helpers from @tilawa/core/web; the engine and onnxruntime run in the
    // worker (its own build, below). Their modules are imported for their exports only, so what the page does not use
    // of them is left out of its bundle (onnxruntime alone was ~860 KB of it).
    rollupOptions: { treeshake: { moduleSideEffects: (id: string) => !/[\\/]node_modules[\\/](@tilawa[\\/]core|onnxruntime-web)[\\/]/.test(id) } },
  },
});
