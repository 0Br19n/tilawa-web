// المصاحف المطبوعة: مصحف المدينة (مجمع الملك فهد، طبعة ١٤٢١هـ) بخطوط الصفحات (QPC V2)، ونسخته الملوّنة بأحكام التجويد (V4).
// كل صفحة خط مستقل؛ كل كلمة فيه حرف واحد، فتبقى المتابعة كلمة كلمة كما هي.
import { ASSET_BASE } from "./data";
import { isFull, FULL_MSG } from "./full";

export type MushafKind = "app" | "madina" | "tajweed";
export const MUSHAFS: { id: Exclude<MushafKind, "app">; name: string; sub: string; size: string; url: (p: number) => string }[] = [
  {
    id: "madina", name: "مصحف المدينة", sub: "طبعة مجمع الملك فهد ١٤٢١هـ، كما في المصحف الورقي", size: "قرابة ٩٨ ميجا",
    url: (p) => `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${p}.woff2`,
  },
  {
    id: "tajweed", name: "مصحف التجويد", sub: "مصحف المدينة بألوان أحكام التجويد المعتمدة في «مصحف التجويد»", size: "قرابة ٥١ ميجا",
    url: (p) => `https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p${p}.woff2`,
  },
];
export const mushafInfo = (k: MushafKind) => MUSHAFS.find((m) => m.id === k);
/** (Earlier versions of the Android app carried the Madina pages inside it. Now they are downloaded, as on the site,
 * which keeps the app small; the app asks for the download the first time it opens.) */
export const BUNDLED = false;
export const isBundled = (k: MushafKind) => BUNDLED && k === "madina";
const localUrl = (p: number) => `/qpc/madina/p${p}.woff2`;

/** each page: lines of word glyphs, or "h<surah>" (surah title line) / "b" (basmala line) */
export type Layout = { pageStart: number[]; pages: (string | string[])[][] };
let layout: Layout | null = null;
export async function loadLayout(): Promise<Layout> {
  if (layout) return layout;
  const r = await fetch(ASSET_BASE + "mushaf-v2.json");
  if (!r.ok) throw new Error(String(r.status));
  layout = await r.json();
  return layout!;
}

const cacheName = (k: MushafKind) => `mushaf-${k}`;
const families = new Map<string, Promise<string>>();
const faces = new Map<string, FontFace>();
export const family = (k: MushafKind, p: number) => `qpc-${k}-${p}`;
// Every page is a font of its own. Reading on and on (a khatm) would keep hundreds of them in memory, so only the
// latest pages stay loaded; the mushaf draws nine pages at most, and an older page loads again from the phone if reopened.
const KEEP_FONTS = 40;
function trimFonts() {
  for (const fam of families.keys()) {
    if (families.size <= KEEP_FONTS) break;
    const f = faces.get(fam);
    if (!f) continue; // still loading
    document.fonts.delete(f);
    faces.delete(fam); families.delete(fam);
  }
}

/** is page p's font loaded now? (it is let go when many others came after it: see KEEP_FONTS) */
export const fontHere = (k: MushafKind, p: number) => faces.has(family(k, p));
/** Load page p's font (from the phone if downloaded, else from the internet, keeping a copy). */
export function pageFont(k: MushafKind, p: number): Promise<string> {
  const fam = family(k, p);
  if (k === "tajweed" && p > 1 && Math.abs(p - around) > AROUND - 5) { around = p; paletteCss(); }
  let pr = families.get(fam);
  if (pr) { families.delete(fam); families.set(fam, pr); return pr; } // used again: the latest
  pr = (async () => {
    const info = mushafInfo(k)!;
    const url = info.url(p);
    const cache = await caches.open(cacheName(k));
    let res = isBundled(k) ? await fetch(localUrl(p)).then((r) => (r.ok ? r : undefined)).catch(() => undefined) : undefined;
    res ??= await cache.match(url);
    if (!res) {
      const net = await fetch(url, { mode: "cors" });
      if (!net.ok) throw new Error(String(net.status));
      await cache.put(url, net.clone()).catch(() => {});
      res = net;
    }
    const face = new FontFace(fam, await res.arrayBuffer(), { display: "block" });
    // (what was kept is not a font — a page of a network's sign-in, a file cut short: not kept, so that it is fetched
    // again; until 7.38 that page stayed without its font for good)
    try { await face.load(); } catch (e) { await cache.delete(url).catch(() => false); throw e; }
    document.fonts.add(face);
    faces.set(fam, face);
    trimFonts();
    return fam;
  })();
  pr.catch(() => families.delete(fam)); // let a later try fetch it again
  families.set(fam, pr);
  return pr;
}

// The tajweed pages carry their colours in the font (COLR). Its base colour is black, so the night theme
// switches to the font's own dark palette, and a mistake paints the letters red while keeping nothing else.
/**
 * The colours are those of مصحف التجويد (the colour coding of Dar al-Maʿrifa, which these fonts carry): reds for the
 * madd by its length, green for the ghunna, dark blue for tafkhim, light blue for qalqala, grey for what is written
 * and not pronounced.
 * (7.46, the owner sent the printed mushaf itself, دار المعرفة's «مصحف التجويد الملوّن»: «حط هذي الالوان وخليها هي
 * الاساسية») The day colours are that print's inks, measured on its scan (the key's eight dots and the letters of
 * three pages) and brought back from the scan's fading (its black ink to black, its paper to white): deeper and
 * calmer than the font's own (to which «واضحة» is the nearest). The print's dark blue is all but black; it is a
 * little lighter here so that it is told from the text. By night the same eight, lightened to read on a dark page.
 * `i`: the font's palette entries that carry the rule.
 */
export const TAJWEED: { i: number[]; light: string; dark: string; name: string; rule: string; note: string }[] = [
  { i: [3], light: "#7F2A38", dark: "#D0606E", name: "أحمر غامق", rule: "مدّ لازم", note: "٦ حركات، مثل: ٱلضَّآلِّينَ" },
  { i: [9], light: "#E8323A", dark: "#FF6B6B", name: "أحمر", rule: "مدّ واجب", note: "٤ أو ٥ حركات، مثل: ٱلسَّمَآءِ" },
  { i: [4], light: "#E9712F", dark: "#FF9A55", name: "برتقالي", rule: "مدّ جائز", note: "٢ أو ٤ أو ٦ حركات: المنفصل والعارض للسكون" },
  { i: [5], light: "#A07628", dark: "#D2A65A", name: "كمّوني", rule: "مدّ طبيعي", note: "حركتان، مثل: قَالَ" },
  { i: [6], light: "#2F6E48", dark: "#5DB683", name: "أخضر", rule: "غنّة وإخفاء", note: "حركتان: النون والميم المشددتان، والإخفاء، والإدغام بغنة، والإقلاب" },
  { i: [7], light: "#1F4A85", dark: "#4F93E6", name: "أزرق غامق", rule: "تفخيم الراء", note: "الراء المفخّمة، مثل: رَبِّ" },
  { i: [8], light: "#2272D0", dark: "#7AD6FF", name: "أزرق فاتح", rule: "قلقلة", note: "حروف (قطب جد) الساكنة" },
  { i: [1, 2], light: "#8C8F93", dark: "#8E9698", name: "رمادي", rule: "لا يُلفظ", note: "ما يُكتب ولا يُنطق: اللام الشمسية، والحرف المدغم، وهمزة الوصل بعد حرف متصل بها" },
];
/**
 * Other colours for the same rules, chosen in the settings (the owner: «أي مصحف تجويد يريد»). Only colours change:
 * the rules marked are the Complex's own. `classic` is the font's (the printed tajweed mushaf's).
 * Each list follows TAJWEED's order: لازم، واجب، جائز، طبيعي، غنة، تفخيم، قلقلة، لا يلفظ — as [day, night].
 */
export type TjScheme = "classic" | "soft" | "bold";
export const TJ_SCHEMES: { id: TjScheme; name: string; c: [string, string][] }[] = [
  { id: "classic", name: "الأصلية", c: TAJWEED.map((t) => [t.light, t.dark]) },
  { id: "soft", name: "هادئة", c: [["#9E3B3B", "#D9776F"], ["#C25B4E", "#E99085"], ["#C28A45", "#E3B074"], ["#A8925A", "#CDB884"], ["#4E8F5E", "#7DBF8C"], ["#3F689F", "#7FA5DB"], ["#4C93B8", "#93CFE8"], ["#A3A39B", "#7E8784"]] },
  { id: "bold", name: "واضحة", c: [["#8B0000", "#FF4D4D"], ["#E00000", "#FF7A7A"], ["#E65C00", "#FFA040"], ["#B8860B", "#FFD24D"], ["#008A00", "#3DE07A"], ["#0A48C4", "#5B9BFF"], ["#0091EA", "#6FE0FF"], ["#8C8C8C", "#9AA5A2"]] },
];
let tjScheme: TjScheme = "classic";
export const tjColors = (s: TjScheme = tjScheme) => (TJ_SCHEMES.find((x) => x.id === s) ?? TJ_SCHEMES[0]!).c;
export function setTjScheme(s: TjScheme) { tjScheme = s; paletteCss(); }

// The font and the print do not colour the same letters. (7.65, the owner, with a page of the print: «بعضها ملوّن لون في
// المصحف وعندك لون ثاني») Every word of the font was compared with the scan of the whole printed mushaf, and the print's
// colouring is kept:
//  - dark blue is the heavy ra alone; the font gives it to every heavy letter and to the lam of «الله» as well;
//  - a word before a waqf mark inside an ayah is coloured as it is read on; the font colours it as when stopping (the madd
//    of «ٱلۡعَٰلَمِينَۖ», the qalqala of «ٱلۡكِتَٰبَۖ», a ra made heavy or light by stopping), and rings what stopping drops;
//  - the hamza of wasl is grey only after a letter joined to it (وَٱ، فَٱ، بِٱ), and the ayah marks are ink.
// A word's glyph has one layer a colour, so a whole colour is changed by a palette. Where one layer holds both a ra and
// other letters (صِرَٰطَ), it is left out of the word and drawn twice over it, each part within its own clip.
// tajweed-v1.json: `t` the kinds of word («4>5 7>0 /7»: colour 4 as 5, 7 as ink, 7 drawn in two parts, `<` under the word and not over it), `p` a page's words
// (a letter each, the index in `t`), `r` the ra's rectangles of its two-part words (x0,x1,y0,y1 in 250ths of an em).
type TjData = { t: string[]; p: string[]; r: string[] };
let tj: TjData | null = null;
const B62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
let used = false; // (the tajweed mushaf is the one shown: its palettes are written only then)
export async function loadTajweed(): Promise<void> {
  if (tj) return;
  used = true;
  try {
    const r = await fetch(ASSET_BASE + "tajweed-v1.json");
    if (!r.ok) throw new Error(String(r.status));
    tj = await r.json();
  } finally { paletteCss(); } // (without the file: the font's own colouring, in the app's colours)
}
const em = (n: number) => `${+(n / 250).toFixed(3)}em`;
/** for page p's words in their order: the word's class, and what is drawn over it */
export function tjWords(p: number): (code: string) => { cls: string; over: string } {
  const kinds = tj?.p[p - 1], rects = (tj?.r[p - 1] ?? "").split(";");
  let n = 0, two = 0;
  return (code) => {
    const i = kinds ? B62.indexOf(kinds[n++] ?? "0") : 0;
    const kind = tj?.t[i] ?? "", cut = /\/(\d+)/.exec(kind)?.[1];
    if (!cut) return { cls: i > 0 ? ` t${i}` : "", over: "" };
    const R = (rects[two++] ?? "").split(" ").map((q) => q.split(",").map(Number));
    // (one outline through all the rectangles, back to the first corner after each)
    const at = (x: number, y: number) => `${em(x)} ${em(y)}`;
    const o = at(R[0]![0]!, R[0]![2]!);
    const holes = R.map(([a, b, c, d]) => `${at(a!, c!)},${at(b!, c!)},${at(b!, d!)},${at(a!, d!)},${at(a!, c!)},${o}`).join(",");
    const all = `${at(-150, -150)},${at(3000, -150)},${at(3000, 800)},${at(-150, 800)},${at(-150, -150)}`;
    const part = (c: string, clip: string) => `<i class="tj ${c}${cut}${kind.endsWith("<") ? " under" : ""}" data-g="${code}" style="clip-path:polygon(${clip})"></i>`;
    return { cls: ` t${i} two`, over: part("ta", holes) + part("tb", `evenodd,${all},${holes},${at(-150, -150)}`) };
  };
}
const INK = { day: "#1A2220", night: "#ECE5D3", dayErr: "#C0392B", nightErr: "#EE7A6C" };
const NONE = "transparent";
const AROUND = 25;
let around = 1;
let paletteTimer = 0;
function paletteCss() {
  if (!used) return;
  clearTimeout(paletteTimer);
  paletteTimer = window.setTimeout(() => {
    let el = document.getElementById("tj-palettes");
    if (!el) { el = document.createElement("style"); el.id = "tj-palettes"; document.head.append(el); }
    // (for the pages around the one shown, and page 1 for the basmala: written again with every page, the whole mushaf's
    // styles were drawn anew at each turn; for all the 604 at once, opening the app waited for it)
    const near = [1]; for (let i = Math.max(2, around - AROUND); i <= Math.min(604, around + AROUND); i++) near.push(i);
    const fams = near.map((i) => `"${family("tajweed", i)}"`).join(",");
    const out: string[] = [];
    const page = `body[data-mushaf="tajweed"] .qlines`;
    for (const night of [false, true]) for (const err of [false, true]) {
      const ink = night ? (err ? INK.nightErr : INK.night) : err ? INK.dayErr : INK.day;
      const rule = new Map<number, string>();
      TAJWEED.forEach((t, k) => t.i.forEach((i) => rule.set(i, tjColors()[k]?.[night ? 1 : 0] ?? (night ? t.dark : t.light))));
      const full = new Map<number, string>([[0, ink], ...rule, [10, ink], [11, ink], [12, NONE], [13, ink], [14, NONE], [15, ink]]);
      const put = (name: string, sel: string, c: Map<number, string>) => {
        const id = `--tj-${night ? "d" : "l"}${err ? "e" : ""}-${name}`;
        out.push(`@font-palette-values ${id} { font-family: ${fams}; base-palette: ${night ? 1 : 0}; override-colors: ${[...c].map(([i, v]) => `${i} ${v}`).join(", ")}; }`);
        out.push(`${night ? `[data-theme="dark"] ` : ""}${page}${err ? " .w.m" : ""}${sel} { font-palette: ${id}; }`);
      };
      put("0", "", full);
      const cuts = new Set<string>();
      (tj?.t ?? []).forEach((t, i) => {
        if (!i) return;
        const c = new Map(full);
        for (const [, a, b] of t.matchAll(/(\d+)>(\d+)/g)) c.set(Number(a), full.get(Number(b))!);
        const cut = /\/(\d+)/.exec(t)?.[1];
        if (cut) { cuts.add(cut); for (const x of cut) c.set(Number(x), NONE); }
        put(`${i}`, err ? `.t${i}` : ` .t${i}`, c);
      });
      for (const cut of cuts) for (const part of ["ta", "tb"] as const) {
        const c = new Map([...full.keys()].map((k) => [k, NONE]));
        // a ra: blue, the rest ink; a last letter whose qalqala is only for stopping: ink, the rest as it was
        const v = cut === "8" ? (part === "ta" ? ink : full.get(8)!) : part === "ta" ? full.get(7)! : ink;
        for (const x of cut) c.set(Number(x), v);
        put(part + cut, ` .${part}${cut}`, c);
      }
    }
    el.textContent = out.join("\n");
  }, 30);
}

export async function downloadedPages(k: MushafKind): Promise<number> {
  if (isBundled(k)) return 604;
  try { return (await (await caches.open(cacheName(k))).keys()).length; } catch { return 0; }
}

/** Download every page so the mushaf works without internet. */
export async function downloadMushaf(k: MushafKind, onProgress: (done: number) => void, signal: { cancelled: boolean }) {
  navigator.storage?.persist?.().catch(() => {});
  const info = mushafInfo(k)!;
  const cache = await caches.open(cacheName(k));
  const have = new Set((await cache.keys()).map((r) => r.url));
  let done = 0, next = 1, failed = 0, noRoom = false;
  const worker = async () => {
    while (next <= 604 && !signal.cancelled) {
      const p = next++;
      const url = info.url(p);
      if (!have.has(url)) {
        let ok = false;
        for (let t = 0; t < 3 && !ok && !signal.cancelled; t++) {
          try {
            const res = await fetch(url, { mode: "cors" });
            if (res.ok) { await cache.put(url, res); ok = true; }
          } catch (e) { if (isFull(e)) { noRoom = true; signal.cancelled = true; break; } await new Promise((z) => setTimeout(z, 1000 * (t + 1))); }
        }
        if (!ok) failed++;
      }
      onProgress(++done);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (noRoom) throw new Error(FULL_MSG);
  if (failed && !signal.cancelled) throw new Error("انقطع الاتصال أثناء تحميل المصحف. أكمل التحميل عند توفر الإنترنت.");
}
export async function removeMushaf(k: MushafKind) {
  await caches.delete(cacheName(k));
}
