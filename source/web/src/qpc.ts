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
    if (colourFamilies.delete(fam)) paletteCss();
  }
}

/** is page p's font loaded now? (it is let go when many others came after it: see KEEP_FONTS) */
export const fontHere = (k: MushafKind, p: number) => faces.has(family(k, p));
/** Load page p's font (from the phone if downloaded, else from the internet, keeping a copy). */
export function pageFont(k: MushafKind, p: number): Promise<string> {
  const fam = family(k, p);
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
    if (k === "tajweed") { colourFamilies.add(fam); paletteCss(); }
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
  { i: [7], light: "#1F4A85", dark: "#7C8FE0", name: "أزرق غامق", rule: "تفخيم", note: "الراء المفخّمة" },
  { i: [8], light: "#2272D0", dark: "#55C0FF", name: "أزرق فاتح", rule: "قلقلة", note: "حروف (قطب جد) الساكنة" },
  { i: [1, 2, 15], light: "#8C8F93", dark: "#8E9698", name: "رمادي", rule: "لا يُلفظ", note: "ما يُكتب ولا يُنطق: اللام الشمسية، وهمزة الوصل، والحرف المدغم" },
];
/**
 * Other colours for the same rules, chosen in the settings (the owner: «أي مصحف تجويد يريد»). Only colours change:
 * the rules marked are the Complex's own. `classic` is the font's (the printed tajweed mushaf's).
 * Each list follows TAJWEED's order: لازم، واجب، جائز، طبيعي، غنة، تفخيم، قلقلة، لا يلفظ — as [day, night].
 */
export type TjScheme = "classic" | "soft" | "bold";
export const TJ_SCHEMES: { id: TjScheme; name: string; c: [string, string][] }[] = [
  { id: "classic", name: "الأصلية", c: TAJWEED.map((t) => [t.light, t.dark]) },
  { id: "soft", name: "هادئة", c: [["#9E3B3B", "#D9776F"], ["#C25B4E", "#E99085"], ["#C28A45", "#E3B074"], ["#A8925A", "#CDB884"], ["#4E8F5E", "#7DBF8C"], ["#4F5FA8", "#93A3E6"], ["#4C93B8", "#82BFDD"], ["#A3A39B", "#7E8784"]] },
  { id: "bold", name: "واضحة", c: [["#8B0000", "#FF4D4D"], ["#E00000", "#FF7A7A"], ["#E65C00", "#FFA040"], ["#B8860B", "#FFD24D"], ["#008A00", "#3DE07A"], ["#1A1AFF", "#8FA0FF"], ["#0091EA", "#4FD3FF"], ["#8C8C8C", "#9AA5A2"]] },
];
let tjScheme: TjScheme = "classic";
export const tjColors = (s: TjScheme = tjScheme) => (TJ_SCHEMES.find((x) => x.id === s) ?? TJ_SCHEMES[0]!).c;
export function setTjScheme(s: TjScheme) { tjScheme = s; paletteCss(); }
const tjOver = (night: boolean) => TAJWEED.flatMap((t, k) => t.i.map((i) => `${i} ${tjColors()[k]?.[night ? 1 : 0] ?? (night ? t.dark : t.light)}`)).join(", ");
const colourFamilies = new Set<string>();
let paletteTimer = 0;
function paletteCss() {
  clearTimeout(paletteTimer);
  paletteTimer = window.setTimeout(() => {
    let el = document.getElementById("tj-palettes");
    if (!el) { el = document.createElement("style"); el.id = "tj-palettes"; document.head.append(el); }
    const fams = [...colourFamilies].map((f) => `"${f}"`).join(", ");
    el.textContent = `
@font-palette-values --tj-light { font-family: ${fams}; base-palette: 0; override-colors: 0 #1A2220, 13 #1A2220, 14 #1A2220, ${tjOver(false)}; }
@font-palette-values --tj-dark { font-family: ${fams}; base-palette: 1; override-colors: 0 #ECE5D3, 13 #ECE5D3, 14 #ECE5D3, ${tjOver(true)}; }
@font-palette-values --tj-err-light { font-family: ${fams}; base-palette: 0; override-colors: 0 #C0392B, 13 #C0392B, 14 #C0392B, ${tjOver(false)}; }
@font-palette-values --tj-err-dark { font-family: ${fams}; base-palette: 1; override-colors: 0 #EE7A6C, 13 #EE7A6C, 14 #EE7A6C, ${tjOver(true)}; }`;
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
