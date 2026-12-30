import fs from "fs"; import { ear } from "./ee.mjs"; import { load, name, wi } from "./teval.mjs";
const T = JSON.parse(fs.readFileSync("truth.json")); let ok = 0; const bad = [];
for (const f of fs.readdirSync("pf/real").filter((f) => f.endsWith(".pf"))) { const n = f.slice(0, -3); let pf; try { pf = load("pf/real/" + f); } catch { continue; } const evf = `out/real6e/${n}.ev`; if (!fs.existsSync(evf)) continue;
  for (const g of ear(pf, JSON.parse(fs.readFileSync(evf))).filter((e) => e.type === "gap")) { const m = (T[n] ?? []).find((x) => g.f + 1 <= wi.get(`${x[1]}:${x[2]}:${x[4]}`) + 2 && g.t - 1 >= wi.get(`${x[1]}:${x[2]}:${x[3]}`) - 2); if (m) ok++; else bad.push([n, name(g.f), name(g.t), g.now]); } }
console.log("annotated", ok, "not", bad.length); for (const b of bad) console.log(b.join(" "));
