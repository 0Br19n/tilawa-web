import fs from "fs"; import { ear } from "./ee.mjs"; import { load, name, wi } from "./teval.mjs"; const [pd, ed, jd, out] = process.argv.slice(2); const O = {};
for (const f of fs.readdirSync(pd).filter((f) => f.endsWith(".pf"))) { const n = f.slice(0, -3); let pf; try { pf = load(`${pd}/${f}`); } catch { continue; } const evf = `${ed}/${n}.ev`; const has = fs.existsSync(evf); const R = jd !== "-" ? JSON.parse(fs.readFileSync(`${jd}/${n}.json`)) : null; if (!has && !R) continue;
  O[n] = ear(pf, has ? JSON.parse(fs.readFileSync(evf)) : null, has ? 0 : wi.get(`${R.s}:${R.a}:${R.pick ? Math.min(...R.t.map((x) => x[0])) : 1}`)).map((e) => [e.type, e.now, name(e.f), name(e.t), e.margin ?? 0]); }
fs.writeFileSync(out, JSON.stringify(O));
