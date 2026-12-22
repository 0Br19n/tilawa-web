// The words of the mushaf alone, made from the engine's reference when the app is built: public/v1/words-v3.json.
// (7.34) Until then the app fetched and parsed the engine's whole reference at every opening (8.5 MB: the words, and
// the engine's own phonemes, tajweed marks and waqf forms beside them) to read the words out of it, on the screen's own
// thread, and kept all of it in memory. The words are a ninth of it. They are written here as the app shows them (the
// Madina mushaf's signs: the same changes as `madinaText` in src/data.ts; tests/unit/words.test.mjs holds the two
// together), one string an ayah: "surah|ayah|word word word".
import fs from "node:fs";
const root = new URL("..", import.meta.url).pathname;
const src = root + "public/v3/reference/ref-v3.json", out = root + "public/v1/words-v3.json";
const ref = JSON.parse(fs.readFileSync(src, "utf8"));
const madina = (w) => w
  .replace(/\u0652/g, "\u06E1")
  .replace(/\u06DF/g, "\u0652")
  .replace(/\u0640(?=[\u064B-\u0652\u06E1]*\u0670)/g, "")
  .replace(/\u06EB/g, "\u06EC")
  .replace(/\u06E3/g, "\u06DC");
if (!Array.isArray(ref.ayahs) || ref.ayahs.length !== 6236) throw new Error("words.mjs: the reference does not hold 6236 ayahs");
const a = ref.ayahs.map((x) => {
  const w = x.w.map(madina);
  if (w.some((t) => !t || /[ |]/.test(t))) throw new Error(`words.mjs: a word of ${x.s}:${x.a} cannot be written in this form`);
  return `${x.s}|${x.a}|${w.join(" ")}`;
});
const text = JSON.stringify({ v: 1, ref: ref.version, n: a.length, a });
let old = ""; try { old = fs.readFileSync(out, "utf8"); } catch {}
if (old !== text) fs.writeFileSync(out, text);
console.log(`words-v3.json: ${a.length} ayahs, ${(text.length / 1e6).toFixed(2)} MB of characters${old === text ? " (unchanged)" : ""}`);
