import meta from "./meta.json";
import waqf from "./waqf.json";

export type RefAyah = { s: number; a: number; w: string[] };
export type Ref = { ayahs: RefAyah[] };
export type SurahMeta = { first: number; n: number; mk: boolean; order: number; name: string };

export const ASSET_BASE = new URL("v1/", document.baseURI).href; // the app's own data (mushaf layout, tafsir)
/** a mirror of tilawa.dev/v6/: the Tilawa v6 models (engine 3.0.0, from 7.50), the reference and the ONNX runtime */
// The web build sets VITE_ENGINE_BASE=https://tilawa.dev/v6/ (the engine author's CDN), so the site itself stays small;
// the Android app bundles its own copy and works offline from the first run.
export const ENGINE_BASE = (import.meta.env.VITE_ENGINE_BASE as string | undefined) || new URL("v6/", document.baseURI).href;
export const TOTAL_PAGES = 604;
export const surahs: SurahMeta[] = meta.surahs as SurahMeta[];
let pageStart: number[] = meta.pageStart; // ayahId where each page starts (index = page-1)
/** The printed mushafs break a few pages one ayah earlier or later than the default layout. */
export function setPageStarts(starts: number[] | null) { pageStart = starts ?? meta.pageStart; layoutVersion++; }
/** changes whenever the page layout does: whatever was worked out from page numbers must be worked out again */
export let layoutVersion = 0;
/** a day as a key, in the phone's own time: what "today" is for the wirds, the streak and the daily goal */
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
/** (7.38) What was begun on a day belongs to it: a take or a recital that goes on past midnight, and what was counted
 *  from the widget on a day whose wird is still the one kept. While it lasts, the wird made for that day is still
 *  «today's»; the new day's is made after it. (Until then a quiz ended at 00:05 was counted passed for the new day's
 *  pages, not read yet, and the day it was for stayed without it.) */
let heldBy: () => string = () => "", forced = "";
export const holdDayBy = (f: () => string) => { heldBy = f; };
export const isHeldDay = (k: string | undefined) => !!k && k === (forced || heldBy());
/** the day the wirds shown now are of: today, or the one held */
export const dayNow = () => forced || heldBy() || dayKey();
export function onDay<T>(day: string, f: () => T): T { const was = forced; forced = day; try { return f(); } finally { forced = was; } }

const juzStart: number[] = meta.juzStart;
const rubStart: number[] = meta.rubStart;
const sajda = new Set<number>(meta.sajda);

export let ref: Ref;
let normIndex: string[] = [];

export async function loadData(): Promise<Ref> {
  if (ref) return ref;
  // (7.34) The words alone, made from the engine's reference when the app is built (scripts/words.mjs), already in
  // the Madina mushaf's signs. Until 7.34 the engine's whole reference was fetched and parsed here at every opening
  // (8.5 MB against 1.4) and all of it stayed in memory: on a weak phone, most of the wait before the mushaf showed.
  try {
    const r = await fetch(ASSET_BASE + "words-v3.json");
    const j = r.ok ? ((await r.json()) as { a?: unknown }) : null;
    if (j && Array.isArray(j.a) && j.a.length === 6236 && j.a.every((x) => typeof x === "string")) {
      ref = { ayahs: (j.a as string[]).map((x) => { const i = x.indexOf("|"), k = x.indexOf("|", i + 1); return { s: +x.slice(0, i), a: +x.slice(i + 1, k), w: x.slice(k + 1).split(" ") }; }) };
      return ref;
    }
  } catch { /* not there (an older build's files): the engine's own reference, as before */ }
  const r = await fetch(ENGINE_BASE + "reference/ref-v3.json"); // same words as the engine's reference
  const full = (await r.json()) as Ref;
  // the mushaf's own signs for a sukun and the like (the reference's are plain Unicode); the engine's other fields are let go
  ref = { ayahs: full.ayahs.map((x) => ({ s: x.s, a: x.a, w: x.w.map(madinaText) })) };
  return ref;
}

/**
 * The engine's text (Tanzil's encoding) in the King Fahd Complex's: there the plain sukun is the head of khah
 * (U+06E1) and the round one marks a letter not read (U+0652, Tanzil's U+06DF); the dagger alef sits on the letter
 * itself, with no tatweel; and the two rare marks Tanzil has are those the Complex's own text uses.
 * Only what is shown changes: words are matched by their place, never by their letters.
 */
export function madinaText(w: string): string {
  return w
    .replace(/\u0652/g, "\u06E1")
    .replace(/\u06DF/g, "\u0652")
    .replace(/\u0640(?=[\u064B-\u0652\u06E1]*\u0670)/g, "")
    .replace(/\u06EB/g, "\u06EC")
    .replace(/\u06E3/g, "\u06DC");
}

/** an item of a table that must be there (an id or number out of its range is a fault, said plainly) */
function must<T>(v: T | undefined, what: string, n: number): T {
  if (v === undefined) throw new RangeError(`${what} ${n} out of range`);
  return v;
}
/** a[i] where i is inside a by construction (a loop's bound, a list checked not to be empty): outside, a fault said plainly */
export function itemAt<T>(a: readonly T[], i: number): T { return must(a[i], `item of ${a.length}:`, i); }
/** a surah by its number (1–114) */
export const surahAt = (s: number) => must(surahs[s - 1], "surah", s);
/** 1-based ayah id from (surah, ayah) */
export const ayahId = (s: number, a: number) => surahAt(s).first + a - 1;
/** the ayah with this id (1–6236) */
export const ayahAt = (id: number) => must(ref.ayahs[id - 1], "ayah", id);
/** the ayah with this id, or nothing past either end of the mushaf (for walking up to an edge) */
export const ayahOr = (id: number): RefAyah | undefined => ref.ayahs[id - 1];

function bsearch(starts: number[], id: number) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= id) lo = mid; else hi = mid - 1; // (lo <= mid <= hi: inside the table)
  }
  return lo + 1;
}
export const pageOf = (id: number) => bsearch(pageStart, id);
export const juzOf = (id: number) => bsearch(juzStart, id);
export const rubOf = (id: number) => bsearch(rubStart, id);
export const isSajda = (id: number) => sajda.has(id);
export const isRubStart = (id: number) => rubStart.includes(id);
export const juzFirstAyah = (j: number) => must(juzStart[j - 1], "juz", j);
export const juzFirstPage = (j: number) => pageOf(must(juzStart[j - 1], "juz", j));
/** the ayah a quarter of a hizb begins with */
export const rubFirstAyah = (r: number) => must(rubStart[r - 1], "quarter", r);
export const rubFirstPage = (r: number) => pageOf(rubFirstAyah(r));
export const surahFirstPage = (s: number) => pageOf(surahAt(s).first);

export function pageRange(p: number): [number, number] {
  const from = must(pageStart[p - 1], "page", p);
  const to = p < TOTAL_PAGES ? must(pageStart[p], "page", p + 1) - 1 : 6236;
  return [from, to];
}
/**
 * Where to stop for half a page: the end of an ayah near the middle of the page,
 * or failing that a pause mark (ۚ ۗ ۖ ۘ) inside an ayah. Returns the last word of the first half,
 * or null when the page can't be split sensibly (e.g. one long ayah with no pause near the middle).
 */
export function pageSplit(p: number): { id: number; w: number } | null {
  const [from, to] = pageRange(p);
  let total = 0;
  for (let id = from; id <= to; id++) total += ayahAt(id).w.length;
  if (total < 14) return null;
  let best: { id: number; w: number } | null = null, bestScore = Infinity, c = 0;
  const consider = (pos: number, at: { id: number; w: number }, penalty: number) => {
    const f = pos / total;
    if (f < 0.3 || f > 0.7) return;
    const score = Math.abs(f - 0.5) + penalty;
    if (score < bestScore) { bestScore = score; best = at; }
  };
  for (let id = from; id <= to; id++) {
    const n = ayahAt(id).w.length;
    for (const st of (waqf as Record<string, number[]>)[id] ?? []) if (st > 0 && st < n) consider(c + st, { id, w: st }, 0.12);
    c += n;
    // the end of a surah, or the start of a quarter (ربع الحزب), is where the meaning naturally breaks
    if (id < to) consider(c, { id, w: n }, ayahAt(id + 1).a === 1 ? -0.12 : rubStart.includes(id + 1) ? -0.1 : 0);
  }
  return best;
}
/** the surah the page begins in */
export const firstSurahOfPage = (p: number) => ayahAt(pageRange(p)[0]).s;
const headMemo = new Map<number, number[]>();
let surahWords: number[] | null = null;
/**
 * The surahs named at the top of the page in the printed mushaf of Madinah (checked against the headers of all its 51
 * pages that hold more than one surah): every surah whose larger part is on this page, in order; and when there is
 * none, the surah that takes most of the page (the first of them when equal). So 604 is الإخلاص والفلق والناس,
 * 587 is الانفطار alone (only the first ayahs of المطففين are on it), and 106 is المائدة.
 */
export function pageSurahs(p: number): number[] {
  let h = headMemo.get(p);
  if (h) return h;
  // (the room an ayah takes in print: its letters and the spaces between its words. By words alone page 580 would be
  // الإنسان, and it is headed المرسلات)
  const room = (a: { w: string[] }) => a.w.reduce((t, x) => t + x.replace(/[^\u0621-\u064A\u0671]/g, "").length + 1, 0);
  if (!surahWords) { surahWords = []; for (const a of ref.ayahs) surahWords[a.s] = (surahWords[a.s] ?? 0) + room(a); }
  const [from, to] = pageRange(p);
  const n = new Map<number, number>();
  for (let id = from; id <= to; id++) { const a = ayahAt(id); n.set(a.s, (n.get(a.s) ?? 0) + room(a)); }
  h = [...n.keys()].filter((s) => n.get(s)! * 2 > (surahWords![s] ?? 0));
  if (!h.length) { let s = ayahAt(from).s; for (const [k, v] of n) if (v > n.get(s)!) s = k; h = [s]; }
  headMemo.set(p, h);
  return h;
}
/** the first of the page's surahs (as named at its top), and the first ayah of it on the page */
export function pageHead(p: number): { s: number; a: number } {
  const s = itemAt(pageSurahs(p), 0), [from, to] = pageRange(p);
  for (let id = from; id <= to; id++) { const a = ayahAt(id); if (a.s === s) return { s, a: a.a }; }
  return { s, a: 1 };
}
/** the page's surah names as at its top: one, or several joined with و */
export const pageNames = (p: number) => pageSurahs(p).map(surahName).join(" و");
export function surahOfPage(p: number) {
  return pageHead(p).s;
}

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/** the reader's choice of numerals: ١٢٣ (the default) or 123 */
let latinDigits = false;
export const setLatinDigits = (v: boolean) => { latinDigits = v; };
export const usesLatinDigits = () => latinDigits;
/** a number of the mushaf itself (an ayah's number in its ring): always ١٢٣ */
export const quNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS.charAt(+d));
export const arNum = (n: number) => (latinDigits ? String(n) : quNum(n));
/** does this number take the noun in the plural? ٣ to ١٠, and ١٠٣ to ١١٠ and so on («١٠٥ صفحات», but «١١١ صفحة») */
export const few = (n: number) => n === 0 || (n % 100 >= 3 && n % 100 <= 10);
/** a surah's length: «٧ آيات», «٢٨٦ آية» */
export const ayahsN = (n: number) => `${arNum(n)} ${few(n) ? "آيات" : "آية"}`;
/** fixed text with numerals written in it, in the numerals the reader chose */
export const dg = (s: string) => (latinDigits ? s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/٪/g, "%").replace(/٫/g, ".") : s);
export const surahName = (s: number) => surahAt(s).name;

// ---------- search ----------
export function normalize(t: string) {
  return t
    .replace(/[\u0648\u0649]\u0670/g, "\u0627")
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}
/** spelling-independent skeleton: Uthmani script drops or moves alif and hamza (ءالاء / آلاء, العلمين / العالمين) */
export const skeleton = (t: string) => normalize(t).replace(/[اءۥۦ]/g, "").replace(/\s+/g, " ").trim();
let skelIndex: string[] = [];
export function searchAyahs(q: string, limit = 60): number[] {
  if (!normIndex.length) {
    normIndex = ref.ayahs.map((a) => normalize(a.w.join(" ")));
    skelIndex = ref.ayahs.map((a) => skeleton(a.w.join(" ")));
  }
  const n = normalize(q), k = skeleton(q);
  if (k.replace(/ /g, "").length < 2) return [];
  const exact: number[] = [], words: number[] = [], loose: number[] = [];
  const kw = ` ${k} `;
  skelIndex.forEach((sk, i) => {
    if (normIndex[i]!.includes(n)) exact.push(i + 1); // (both made from the same list of ayahs)
    else if (` ${sk} `.includes(kw)) words.push(i + 1);
    else if (sk.includes(k)) loose.push(i + 1);
  });
  return [...exact, ...words, ...loose].slice(0, limit);
}

/** (7.32) a name not borne by another wird of its kind: the same name typed again gets a number after it */
export function uniqName(nm: string, taken: string[]): string {
  if (!taken.includes(nm)) return nm;
  for (let i = 2; ; i++) { const x = `${nm.slice(0, 27)} ${arNum(i)}`; if (!taken.includes(x)) return x; }
}
