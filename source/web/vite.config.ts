import { defineConfig } from "vite";
import fs from "fs";
// the version shown in the settings is the Android app's own (one number for the app and the site)
const manifest = fs.readFileSync(new URL("../android/AndroidManifest.xml", import.meta.url), "utf8");
const version = /versionName="([^"]+)"/.exec(manifest)?.[1] ?? "";
export default defineConfig({ base: "/", define: { __APP_VERSION__: JSON.stringify(version) }, worker: { format: "es" }, build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 5000 } });
