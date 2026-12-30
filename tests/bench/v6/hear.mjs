// what the engine heard, greedy, with times: node hear.mjs <pf> <from s> <to s>
import { load, ref, wi } from "./teval.mjs"; import fs from "fs";
const man = JSON.parse(fs.readFileSync("m6/manifest.json")); const T = [...man.tokens]; const [f, a, b] = process.argv.slice(2); const pf = load(f); let l = 0, o = "";
for (let i = Math.round(a / 0.04); i < Math.min(pf.n, b / 0.04); i++) { const id = pf.ids[i * 5]; if (id && id !== l) o += `${T[id - 1]}${pf.probs[i * 5] < 0.7 ? "?" + (pf.ids[i * 5 + 1] ? T[pf.ids[i * 5 + 1] - 1] : "_") : ""} `; if (!id && l) o += "· "; if (i % 25 === 0) o += `[${(i * 0.04).toFixed(0)}] `; l = id; } console.log(o);
for (const w of process.argv.slice(5)) { const x = ref.words[wi.get(w)]; console.log(w, ref.phonemes.slice(x.start, x.end), "|", (ref.wordForms?.[wi.get(w)] ?? []).join(" ")); }
