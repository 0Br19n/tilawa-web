// 7.34: the words file made at build time (public/v1/words-v3.json, scripts/words.mjs) holds the same words as the
// engine's reference in the app's own signs (madinaText in src/data.ts), and loadData reads either to the same result.
import fs from "fs";
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const W = "/home/claude/app/web2/public/v1/words-v3.json", R = "/home/claude/app/web2/public/v3/reference/ref-v3.json";
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const full = JSON.parse(fs.readFileSync(R, "utf8")), slim = JSON.parse(fs.readFileSync(W, "utf8"));
const asked = [];
globalThis.fetch = async (u) => { asked.push(String(u)); const f = String(u).endsWith("words-v3.json") ? W : R; return { ok: true, json: async () => JSON.parse(fs.readFileSync(f, "utf8")) }; };
const { data: D } = await import("./bundle.mjs");
ok(slim.a.length === 6236 && slim.ref === full.version, `the words file holds 6236 ayahs of the reference «${slim.ref}»`);
let bad = 0, first = "";
for (let i = 0; i < 6236; i++) {
  const x = full.ayahs[i], want = `${x.s}|${x.a}|${x.w.map(D.madinaText).join(" ")}`;
  if (slim.a[i] !== want) { bad++; first ||= `${x.s}:${x.a}`; }
}
ok(bad === 0, `every ayah's words are the reference's, in the app's signs (${bad} differ${first ? ", first " + first : ""})`);
const ref = await D.loadData();
ok(asked.length === 1 && asked[0].endsWith("v1/words-v3.json"), "the app reads the words file alone, not the engine's reference: " + asked.map((u) => u.split("/").slice(-2).join("/")).join(", "));
ok(ref.ayahs.length === 6236 && Object.keys(ref.ayahs[0]).join() === "s,a,w" && ref.ayahs[6235].s === 114 && ref.ayahs[6235].a === 6, "6236 ayahs of surah, ayah and words, nothing else kept");
const a255 = D.ayahAt(D.ayahId(2, 255));
ok(a255.w.length === full.ayahs[D.ayahId(2, 255) - 1].w.length && a255.w[0] === D.madinaText(full.ayahs[D.ayahId(2, 255) - 1].w[0]), "آية الكرسي: the same words, in order");
// the size it was made for
ok(fs.statSync(W).size < fs.statSync(R).size / 5, `a fifth of the reference's size or less: ${(fs.statSync(W).size / 1e6).toFixed(1)} MB against ${(fs.statSync(R).size / 1e6).toFixed(1)}`);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
