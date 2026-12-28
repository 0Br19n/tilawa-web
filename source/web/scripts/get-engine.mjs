// The engine's files (listening models, runtime, reference) are not in this repository: they are the Tilawa project's.
// This brings them from tilawa.dev into public/v3/, checks each against the engine's own manifest, and skips what is
// already here. Run once before the first build: npm run engine
import fs from "fs"; import path from "path"; import crypto from "crypto"; import { fileURLToPath } from "url";
const BASE = "https://tilawa.dev/v3/", dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/v3");
const get = async (p) => { const r = await fetch(BASE + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const raw = await get("manifest.json"), { ort, files } = JSON.parse(raw);
const want = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url))).dependencies["onnxruntime-web"];
if (ort !== want) console.warn(`tilawa.dev now serves the runtime ${ort}, this app is built on ${want}: the engine may have moved on (see package.json)`);
for (const f of files) {
  const to = path.join(dir, f.path);
  if (fs.existsSync(to) && sha(fs.readFileSync(to)) === f.sha256) { console.log("here ", f.path); continue; }
  const b = await get(f.path);
  if (sha(b) !== f.sha256) throw new Error(`${f.path}: not the file the manifest names`);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, b); console.log("saved", f.path, (b.length / 1e6).toFixed(1) + " MB");
}
fs.writeFileSync(path.join(dir, "manifest.json"), raw);
