// بعد بناء نسخة الموقع: يكتب في sw.js قائمة كل الملفات اللازمة للعمل بلا إنترنت
import fs from "fs"; import path from "path"; import crypto from "crypto";
const dir = process.argv[2], engine = process.argv[3]; // engine: e.g. https://tilawa.dev/v2/
const files = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); fs.statSync(p).isDirectory() ? walk(p) : files.push(path.relative(dir, p).split(path.sep).join("/")); } })(dir);
const local = files.filter((f) => f !== "sw.js" && f !== "index.html").map((f) => "./" + f);
const remote = ["reference/ref-v3.json", "runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.mjs", "runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.wasm"].map((f) => engine + f);
const hash = crypto.createHash("sha1").update(files.map((f) => f + fs.statSync(path.join(dir, f)).size).join()).update(fs.readFileSync(path.join(dir, "index.html"))).digest("hex").slice(0, 10);
const sw = path.join(dir, "sw.js");
fs.writeFileSync(sw, fs.readFileSync(sw, "utf8").replace('const BUILD = "dev";', `const BUILD = "${hash}";`).replace("const PRECACHE = [];", "const PRECACHE = " + JSON.stringify([...local, ...remote]) + ";"));
console.log("precache:", local.length + remote.length, "files, build", hash);
