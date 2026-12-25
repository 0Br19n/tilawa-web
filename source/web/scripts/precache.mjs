// بعد بناء نسخة الموقع: يكتب في sw.js قائمة كل الملفات اللازمة للعمل بلا إنترنت
import fs from "fs"; import path from "path"; import crypto from "crypto"; import { fileURLToPath } from "url";
const dir = process.argv[2], engine = process.argv[3]; // engine: e.g. https://tilawa.dev/v3/
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(path.relative(dir, p).split(path.sep).join("/")); } })(dir);
// (the engine's own folder, if it is part of this build, is not listed whole: its models are large and the engine saves the one it uses)
const local = files.filter((f) => f !== "sw.js" && f !== "index.html" && !f.startsWith("v3/")).map((f) => "./" + f);
// what the engine needs besides its models (it saves those itself): named in the engine's own manifest, so a new engine version needs no edit here
const manifest = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/v3/manifest.json"), "utf8"));
const remote = manifest.files.map((f) => f.path).filter((p) => !p.startsWith("models/")).map((f) => engine + f);
if (!remote.some((u) => u.endsWith(".wasm")) || !remote.some((u) => u.includes("reference/"))) throw new Error("engine manifest: runtime or reference missing");
const hash = crypto.createHash("sha1").update(files.map((f) => f + fs.statSync(path.join(dir, f)).size).join()).update(fs.readFileSync(path.join(dir, "index.html"))).digest("hex").slice(0, 10);
const sw = path.join(dir, "sw.js");
const src = fs.readFileSync(sw, "utf8");
if (!src.includes('const BUILD = "dev";') || !src.includes("const PRECACHE = [];")) throw new Error("sw.js: nothing to fill in");
fs.writeFileSync(sw, src.replace('const BUILD = "dev";', `const BUILD = "${hash}";`).replace("const PRECACHE = [];", "const PRECACHE = " + JSON.stringify([...local, ...remote]) + ";"));
// the version of this build, for the apps to find out that a newer one is out (the Android app's version is the app's version)
const mf = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../android/AndroidManifest.xml"), "utf8");
const version = /versionName="([^"]+)"/.exec(mf)?.[1];
if (!version) throw new Error("AndroidManifest.xml: no versionName");
fs.writeFileSync(path.join(dir, "version.json"), JSON.stringify({ version, apk: "https://github.com/0Br19n/tilawa-web/raw/downloads/tilawa.apk" }) + "\n");
console.log("version.json:", version);
console.log("precache:", local.length + remote.length, "files, build", hash);
