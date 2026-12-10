import { defineConfig, defaultClientConditions } from "vite";
import fs from "fs";
// the version shown in the settings is the Android app's own (one number for the app and the site)
const manifest = fs.readFileSync(new URL("../android/AndroidManifest.xml", import.meta.url), "utf8");
const version = /versionName="([^"]+)"/.exec(manifest)?.[1] ?? "";
export default defineConfig({
  base: "/",
  define: { __APP_VERSION__: JSON.stringify(version) },
  // onnxruntime-web's non-bundled build: the SDK loads its .mjs/.wasm from <engine>/runtime/ort/<version>/,
  // so don't inline them into the worker or copy the 29.5 MB .wasm into dist/assets.
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", ...defaultClientConditions] },
  worker: { format: "es" },
  build: {
    target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 5000,
    // The page itself takes only the microphone helpers from @tilawa/core/web; the engine and onnxruntime run in the
    // worker (its own build, below). Their modules are imported for their exports only, so what the page does not use
    // of them is left out of its bundle (onnxruntime alone was ~860 KB of it).
    rollupOptions: { treeshake: { moduleSideEffects: (id: string) => !/[\\/]node_modules[\\/](@tilawa[\\/]core|onnxruntime-web)[\\/]/.test(id) } },
  },
});
