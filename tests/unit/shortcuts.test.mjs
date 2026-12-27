// 7.55: where «قصير» of التلقين parts an ayah (src/shortcuts.ts), over the whole mushaf
import fs from "fs";
globalThis.document = { baseURI: "http://x/" }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { shortcuts } = await import("./bundle.mjs");
const { shortCuts } = shortcuts;
const D = "/home/claude/app/web2/public/v1/";
const AY = JSON.parse(fs.readFileSync(D + "words-v3.json", "utf8")).a.map((x) => { const [s, a, w] = x.split("|"); return { r: s + ":" + a, w: w.split(" ") }; });
const ST = JSON.parse(fs.readFileSync(D + "waqf/stops.json", "utf8")).stops;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const bare = (w) => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/[\u0671\u0622\u0623]/g, "ا").replace(/\u0649/g, "ي");
const by = new Map(AY.map((y, i) => [y.r, i]));
const parts = (r, pauses = []) => { const i = by.get(r), y = AY[i], e = [0, ...shortCuts(y.r, y.w, ST[i + 1] ?? [], pauses), y.w.length]; return e.slice(0, -1).map((a, k) => y.w.slice(a, e[k + 1])); };
const has = (r, ...ws) => parts(r).some((p) => { const t = p.map(bare); return ws.every((w) => t.includes(w)); });
// the ones found in the review of 7.54
ok(has("5:64", "اليهود", "الله", "مغلولة"), "5:64: «يد الله مغلولة» with who said it");
ok(has("3:181", "قالوا", "فقير", "اغنياء"), "3:181: with «الذين قالوا»");
ok(has("9:30", "اليهود", "عزير", "ابن", "الله") && has("9:30", "النصري", "المسيح", "ابن", "الله"), "9:30: each saying whole, with who said it");
ok(has("5:73", "قالوا", "ثالث", "ثلثة"), "5:73: with «قالوا»");
ok(has("5:17", "قالوا", "المسيح", "مريم") && has("5:72", "قالوا", "المسيح", "مريم"), "5:17, 5:72: likewise");
ok(has("5:116", "قلت", "اتخذوني", "إلهين"), "5:116: «اتخذوني وأمي إلهين» with «أأنت قلت للناس»");
ok(has("2:255", "الله", "إله", "إلا", "هو") && has("10:90", "إله", "إلا", "الذي"), "«لا إله إلا هو» whole");
ok(parts("2:255").length >= 14 && parts("2:282").length >= 38, "7.62: آية الكرسي in " + parts("2:255").length + " parts, آية الدين in " + parts("2:282").length);
ok(has("4:43", "الصلوة", "سكري"), "4:43: «لا تقربوا الصلاة وأنتم سكارى»");
ok(has("9:3", "بريء", "المشركين"), "9:3: «بريء من المشركين»");
ok(has("60:1", "الرسول", "وإياكم", "تؤمنوا"), "60:1: «يخرجون الرسول وإياكم أن تؤمنوا»");
ok(!has("42:6", "اولياء", "الله"), "42:6: a stop after «أولياء»");
// the whole mushaf, with no pauses of a reciter known, and with pauses anywhere (every 3rd, 5th, 7th word)
for (const step of [0, 3, 5, 7]) {
  let n = 0, five = 0, longest = 0, short = 0, neg = 0, illa = 0, name = 0, said = 0, plus = 0;
  AY.forEach((y, i) => {
    if (y.w.length < 5) return;
    const st = ST[i + 1] ?? [], pauses = step ? y.w.map((_, k) => k + 1).filter((k) => k % step === 0 && k < y.w.length) : [];
    const c = shortCuts(y.r, y.w, st, pauses);
    if (c.some((w, k) => w <= (c[k - 1] ?? 0) || w < 1 || w >= y.w.length)) plus++;
    const e = [0, ...c, y.w.length];
    for (let k = 0; k + 1 < e.length; k++) { const l = e[k + 1] - e[k]; n++; if (l > 5) five++; if (l < 2) short++; longest = Math.max(longest, l); }
    for (const w of c) {
      if (st.includes(w)) continue;
      const cur = bare(y.w[w - 1]), next = bare(y.w[w]);
      if (/^[وف]?(لا|لم|لن|ما|ليس|هل)$/.test(cur)) { neg++; if (!step) console.log(y.r, y.w.slice(Math.max(0, w - 4), w + 3).join(" "), "@", y.w[w - 1]); }
      if (/^[وف]?إلا$/.test(next)) illa++;
      if (/^(الله|لله)$/.test(next) && y.r !== "42:6") name++;
      if (/^[وف]?(قال|قالوا|قالت|قل|يقولون|يقول)$/.test(cur) && !/^[وبفعك]?ما$|^مما$/.test(bare(y.w[w - 2] ?? ""))) said++;
    }
  });
  // (7.62: a stop before «إلّا», before Allah's name or after «قالوا» only where the part would be seven words without it)
  ok(!plus && !neg && illa < 45 && name < 15 && said < 25, `pauses every ${step || "—"}: never after a negation (${neg}), before «إلّا» (${illa}), before Allah's name (${name}), after «قالوا» (${said})`);
  ok(five / n < 0.04 && short / n < 0.01 && longest <= 15 && AY.reduce((m, y) => m + (y.w.length < 5 ? 0 : y.w.length), 0) / n < 3.6, `${n} parts · over five words ${(100 * five / n).toFixed(1)}% · longest ${longest} · of one word ${short}`);
}
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
