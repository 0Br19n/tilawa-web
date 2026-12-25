// التلقين (7.30، the owner): a passage is chosen as in the listening options, with how many times each ayah is taken and
// how many times the passage as a whole. The reciter reads an ayah, the reader repeats it after him and the app follows
// the reading; that as many times as chosen for each ayah in turn, then the same with the whole passage: the reciter
// reads it, the reader repeats it. It is a take like any other (its mistakes and its record), named «تلقين».
import { $, S, toast, openSheet, closeSheet, ICON } from "./common";
import { arNum, ayahAt, pageOf, surahName } from "../data";
import { mushaf, player } from "./app";
import { wkey } from "../mushaf";
import { settings } from "../store";
import { live, starting, startLive, stopLive, restartKeys, syncSeg, declared } from "./live";
import { listenOnce } from "./learn";
import { unlockWird } from "./lock";
import { RECITERS, warm, pauseCuts } from "../audio";
import { ASSET_BASE } from "../data";


const KEY = "tasmee.talqin";
/** how much is taken at a time (7.47, the owner: «في ناس عاجم ما يعرفون شي فيبون الكمية اللي يتلقونها أصغر») */
export type TqSize = "s" | "m" | "l";
const sizeNow = (): TqSize => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { size?: unknown }; if (v.size === "s" || v.size === "m" || v.size === "l") return v.size; } catch { /* as it comes */ }
  return settings.talqinLine ? "m" : "s";
};
/** (7.52, the owner: «تقدر تستعمل تكرارات القراءة نفسها، فليش تروح تفتح صفحة تكرارات ثانية؟ حرفياً بس اختار قصير ولا
 *  طويل») How many times: the listening's own counts, set in the sheet this one is opened from: «تكرار الآية» for each
 *  part taken, «تكرار المقطع» for the passage as a whole after its parts. («بلا نهاية» has no meaning here: the count.) */
export const talqinTimes = () => ({ each: Math.min(20, Math.max(1, Math.round(settings.repeat) || 1)), whole: Math.min(20, Math.max(1, Math.round(settings.segRep) || 1)) });
/** what is left to choose for التلقين once the passage, the reciter and the counts are chosen in the listening's
 *  options: how much is taken at a time */
export function talqinSheet(a: number, b: number, back: () => void) {
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  let size = sizeNow();
  const A = ayahAt(a), B = ayahAt(b), t = talqinTimes();
  const what = a === b ? `${surahName(A.s)} ${arNum(A.a)}` : `${surahName(A.s)} ${arNum(A.a)} إلى ${A.s !== B.s ? `${surahName(B.s)} ` : ""}${arNum(B.a)}`;
  const body = openSheet("التلقين", `
    <p class="note" id="tq-what">${what} · ${RECITERS.find(([v]) => v === settings.reciter)?.[1] ?? ""} · كل مقدار ×${arNum(t.each)}${a === b ? "" : ` ثم المقطع ×${arNum(t.whole)}`}</p>
    <div class="set"><span>مقدار كل مرة</span><div class="seg" id="tq-size">${([["s", "قصير"], ["m", "سطر"], ["l", "أطول"]] as const).map(([v, n]) => `<button data-v="${v}" class="${v === size ? "on" : ""}">${n}</button>`).join("")}</div></div>
    <div class="btns"><button class="btn primary wide" id="tq-go">${ICON.play} ابدأ التلقين</button></div>`, { back });
  body.querySelectorAll<HTMLElement>("#tq-size button").forEach((x) => (x.onclick = () => {
    size = x.dataset.v as TqSize;
    body.querySelectorAll("#tq-size button").forEach((y) => y.classList.toggle("on", y === x));
    try { localStorage.setItem(KEY, JSON.stringify({ size })); } catch { /* not kept */ }
  }));
  $("tq-go").onclick = () => { closeSheet(); const n = talqinTimes(); void talqinRun(a, b, n.each, n.whole, size); };
}
const now = () => live;
const keysOf = (from: number, to: number) => { const out: string[] = []; for (let id = from; id <= to; id++) { const y = ayahAt(id); y.w.forEach((_, i) => out.push(wkey(y.s, y.a, i + 1))); } return out; };
/**
 * (7.45, the owner: «القراءة جدا متعبة أن تسمع آية والفجر بعدين ثاني والفجر بعدين وليالي العشر… خليه كذا إن أقل شيء
 * سطر») What is taken at a time: an ayah, or, where ayahs are short, as many of them in a row as make a line of the
 * mushaf. A line is some eleven places, a word or an ayah's end mark each (الفجر ١–٤ is the mushaf's first line of it:
 * eight words and four marks). Never across two surahs; what is left under a line at the end joins what is before it;
 * a passage that is under a line is taken whole. Turned off in the advanced settings: an ayah at a time, as before.
 */
const LINE = 11;
/** `size`: «قصير» an ayah at a time; «سطر» a line; «أطول» two lines */
export function talqinParts(a: number, b: number, size: TqSize = "m"): [number, number][] {
  const out: [number, number][] = [];
  if (size === "s") { for (let id = a; id <= b; id++) out.push([id, id]); return out; }
  const LINE_ = size === "l" ? LINE * 2 : LINE;
  let from = a, w = 0;
  for (let id = a; id <= b; id++) {
    const y = ayahAt(id);
    w += y.w.length + 1;
    const ends = id === b || ayahAt(id + 1).s !== y.s;
    if (w < LINE_ && !ends) continue;
    const prev = out[out.length - 1];
    // (a short end: with the part before it, when that is of the same surah)
    if (w < LINE_ && prev && ayahAt(prev[0]).s === y.s) prev[1] = id; else out.push([from, id]);
    from = id + 1; w = 0;
  }
  return out;
}
/** the word times of this reciter (see `pauseCuts`): ayah id → the tenth of a second each word ends at. Nothing for
 *  a reciter the app has no record of. And the mushaf's stop marks: ayah id → after which words. */
const times = new Map<string, Promise<Record<string, number[]>>>();
let marks: Promise<Record<string, number[]>> | null = null;
const endsOf = async (id: number) => {
  const rec = settings.reciter;
  let p = times.get(rec);
  if (!p) { p = fetch(`${ASSET_BASE}waqf/${rec}.json`).then((r) => (r.ok ? r.json() : { cuts: {} })).then((j: { cuts?: Record<string, number[]> }) => j.cuts ?? {}).catch(() => { times.delete(rec); return {}; }); times.set(rec, p); }
  return (await p)[id] ?? [];
};
const stopsOf = async (id: number) => {
  marks ??= fetch(`${ASSET_BASE}waqf/stops.json`).then((r) => r.json()).then((j: { stops: Record<string, number[]> }) => j.stops).catch(() => { marks = null; return {}; });
  return (await marks)[id] ?? [];
};
/** a part is not under this many words (a pause a word or two on is read through), and an ayah under LONG is whole.
 *  «قصير»: an ayah over a line, at every pause of the reciter; «سطر» and «أطول»: a long ayah, at the stop marks. */
const PART = { s: 2, m: 5, l: 10 }, LONG = { s: 8, m: 16, l: 16 };
/**
 * (7.52, the owner: «القراءة القصيرة خليها قصير جداً، حتى لو المعنى ما يصير واضح، لكن أهم شيء ما يصير في معنى مشكل.
 * لأن إلى الآن هو أحياناً يقرأ سطر ونص») «قصير»: no part over SHORT words. Between two pauses of the reciter that are
 * further apart, the ayah is parted at a word's end by his word times, where he does not pause (the sound fades in
 * and out there: audio.ts). Never where the part would say something else than the ayah: not before «إلّا» («لا إله»
 * alone), nor after a word that hangs on the next (a negation, a preposition, «إنّ», «الذي»…).
 */
const SHORT = 5;
const plain = (w: string) => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/[\u0671\u0622\u0623\u0625]/g, "ا").replace(/\u0649/g, "ي");
const HANG = new Set(["لا", "ما", "لم", "لن", "ان", "من", "في", "علي", "الي", "عن", "حتي", "ثم", "او", "ام", "بل", "قد", "يا", "اذا", "اذ", "لو", "كل", "غير", "الذي", "الذين", "التي", "الا", "ليس", "كان", "لكن", "ولا", "وما", "ولم", "ولن", "وان", "فلا", "فما", "فلم", "فان", "ومن", "وفي", "وعلي", "والي", "يايها", "بين", "عند", "دون", "مع", "هل", "كي", "لعل", "ولكن", "والذين", "والذي"]);
/** parting the ayah after its word `w` (from 1) would leave a part saying something else, or a word hanging */
const NEG = /^(و|ف)?(لا|ما|لم|لن|ليس|ان|هل)$/, ILLA = /^(و|ف)?الا$/;
export const badCut = (words: string[], w: number) => {
  if (HANG.has(plain(words[w - 1] ?? "")) || ILLA.test(plain(words[w] ?? ""))) return true;
  // (between a negation and its «إلّا», a few words on: «لا يكلّف الله نفساً» alone says what the ayah does not)
  for (let j = w + 1; j <= Math.min(words.length, w + 6); j++) {
    if (!ILLA.test(plain(words[j - 1] ?? ""))) continue;
    for (let i = w; i >= Math.max(1, j - 9); i--) if (NEG.test(plain(words[i - 1] ?? ""))) return true;
  }
  return false;
};
/**
 * An ayah in parts: [first word, last word, from second, to second] each, or nothing where it is not long enough, or
 * the reciter does not pause in it where asked. A part too short joins the one beside it.
 */
export async function ayahParts(id: number, size: TqSize = "m"): Promise<[number, number, number, number][]> {
  const n = ayahAt(id).w.length;
  if (!settings.talqinWaqf || !player.cuts || n < LONG[size]) return [];
  const ends = await endsOf(id);
  if (ends.length !== n) return [];
  const stops = size === "s" ? null : await stopsOf(id);
  if (stops && !stops.length) return [];
  let cuts: { w: number; t: number }[];
  try { cuts = await pauseCuts(id, ends, stops); } catch { return []; }
  let kept: { w: number; t: number }[] = [];
  let last = 0;
  const min = PART[size], words = ayahAt(id).w;
  for (const c of cuts) if (c.w - last >= min && n - c.w >= min && !(size === "s" && badCut(words, c.w))) { kept.push(c); last = c.w; }
  if (size === "s") {
    // (what is still over SHORT words between two pauses: parted evenly, at the nearest word's end that may be one)
    const more: { w: number; t: number }[] = [];
    const edges = [0, ...kept.map((c) => c.w), n];
    for (let k = 0; k + 1 < edges.length; k++) {
      const a = edges[k]!, b = edges[k + 1]!, len = b - a;
      if (len <= SHORT) continue;
      const parts = Math.ceil(len / 4);
      let prev = a;
      for (let j = 1; j < parts; j++) {
        const want = a + Math.round((j * len) / parts);
        const w = [want, want - 1, want + 1].find((x) => x - prev >= min && b - x >= min && !badCut(words, x));
        if (w === undefined) continue;
        more.push({ w, t: (ends[w - 1] ?? 0) / 10 }); prev = w;
      }
    }
    kept = [...kept, ...more].sort((x, y) => x.w - y.w);
  }
  if (!kept.length) return [];
  const out: [number, number, number, number][] = [];
  let w0 = 1, t0 = 0;
  for (const c of kept) { out.push([w0, c.w, t0, c.t]); w0 = c.w + 1; t0 = c.t; }
  out.push([w0, n, t0, 1e6]);
  return out;
}
export async function talqinRun(a: number, b: number, each: number, whole: number, size: TqSize = "m") {
  if (live || starting) return;
  unlockWird();
  // each ayah in turn, then the passage as a whole (one ayah alone is its own whole)
  const steps: { from: number; to: number; times: number; all?: boolean; tried?: boolean; part?: { w0: number; w1: number; cut: [number, number]; i: number; n: number } }[] = [];
  for (const [from, to] of talqinParts(a, b, size)) steps.push({ from, to, times: each });
  if (steps.length > 1 && whole > 0) steps.push({ from: a, to: b, times: whole, all: true });
  mushaf.go(pageOf(a), false);
  S.nextKind = "talqin";
  await startLive(declared(a, b), true);
  const l = now(); // (the take just started)
  if (!l) return;
  $("tq-rec").textContent = RECITERS.find(([v]) => v === settings.reciter)?.[1] ?? "";
  $("tq-stop").onclick = () => $("mic").click();
  // (7.52, the owner: «خل فيه خيار للرجوع مثل شريط السماع») «رجوع»: the bar put away for the dock (its «إخفاء», its
  // «وضع القراءة»); the dock's «السماع» brings it back (ui/backup.ts). Each التلقين begins with its bar.
  document.body.classList.remove("tq-mini");
  $("tq-min").onclick = () => document.body.classList.add("tq-mini");
  $("tq-again").onclick = () => S.talqin?.again?.();
  $("tq-prev").onclick = () => S.talqin?.go?.(-1);
  $("tq-next").onclick = () => S.talqin?.go?.(1);
  let i = 0, n = 0, first = true;
  const done = () => {
    S.talqin = null;
    void stopLive().then(() => toast("أتممت التلقين ✓", "", 3000));
  };
  const cycle = async () => {
    if (live !== l) return;
    let st = steps[i];
    if (!st) return done();
    // (a long ayah come to: taken in parts where the reciter pauses at a stop mark, each part as many times)
    if (st.from === st.to && !st.all && !st.tried && !st.part) {
      st.tried = true;
      const parts = n === 0 ? await ayahParts(st.from, size) : [];
      if (live !== l) return;
      if (parts.length > 1) {
        const id = st.from, times = st.times;
        steps.splice(i, 1, ...parts.map(([w0, w1, t0, t1], k) => ({ from: id, to: id, times, part: { w0, w1, cut: [t0, t1] as [number, number], i: k + 1, n: parts.length } })));
        st = steps[i]!;
      }
    }
    const y = ayahAt(st.from), z = ayahAt(st.to), pt = st.part;
    const keys = pt ? y.w.map((_, k) => wkey(y.s, y.a, k + 1)).slice(pt.w0 - 1, pt.w1) : keysOf(st.from, st.to);
    const name = pt ? `${surahName(y.s)} ${arNum(y.a)} · جزء ${arNum(pt.i)} من ${arNum(pt.n)}` : st.from === st.to ? `${surahName(y.s)} ${arNum(y.a)}` : `${st.all ? "المقطع كاملاً · " : ""}${surahName(y.s)} ${arNum(y.a)} إلى ${y.s !== z.s ? `${surahName(z.s)} ` : ""}${arNum(z.a)}`;
    const cue = (say: string) => `<b>${say}</b><small>${name}${st.times > 1 ? ` · ${arNum(n + 1)} من ${arNum(st.times)}` : ""}</small>`;
    const tq: NonNullable<typeof S.talqin> = { keys, end: { id: st.to, w: pt ? pt.w1 : z.w.length }, cue: cue("استمع للقارئ"), passed: true, onEnd: () => {
      if (settings.vibrate) navigator.vibrate?.(30);
      n++;
      if (n >= st.times) { i++; n = 0; }
      setTimeout(() => void cycle(), 700);
    } };
    S.talqin = tq;
    // (the sound of this stretch and of the one after it is fetched ahead: the reciter starts at once)
    { const nx = steps[n + 1 >= st.times ? i + 1 : i]; const ids: number[] = []; for (const x of [st, nx]) if (x) for (let id = x.from; id <= x.to && ids.length < 40; id++) ids.push(id); void warm(ids); }
    restartKeys(keys, pageOf(st.from), 0);
    syncSeg();
    // (the engine hears nothing while the reciter's voice plays)
    l.muted = true;
    // (the engine begins again at the stretch's first ayah: it does not follow a reading that goes back. Not for the
    // very first stretch, where the take itself has just begun there)
    // (7.52: a stretch that goes on into the next surah is declared too, as a range. Until then: a passage is one surah's, and the reading past its
    // end was not followed)
    const hear = async (anew: boolean) => {
      const again = anew ? l.reanchor(declared(st.from, st.to)) : null;
      await new Promise<void>((r) => setTimeout(r, 300));
      if (now() !== l || S.talqin !== tq) return; // (stopped in the meantime: the reciter does not start)
      const heard = await listenOnce(st.from, st.to, pt?.cut);
      await again;
      if (now() !== l || S.talqin !== tq) return;
      if (!heard) { S.talqin = null; void stopLive().then(() => toast("تعذّر تشغيل صوت القارئ<br><small>تأكد من الاتصال أو حمّل السورة للاستماع بلا إنترنت</small>", "err", 5000)); return; }
      l.muted = false;
      restartKeys(keys, pageOf(st.from), 1200);
      tq.cue = cue("أعد بعد القارئ"); tq.passed = false;
      syncSeg();
    };
    // (7.47, the owner: «زر يخليك ترجع تعيد السماع، عشان لو ما عرفت تنطق تعيد السماع») In the reader's turn: the
    // reciter reads the same again, and the turn begins anew; it is not counted as one of the times.
    tq.again = () => {
      if (now() !== l || S.talqin !== tq || tq.passed) return;
      tq.cue = cue("استمع للقارئ"); tq.passed = true;
      l.muted = true;
      restartKeys(keys, pageOf(st.from), 0);
      syncSeg();
      void hear(true);
    };
    // (7.48, the owner: «يقدر يقدم ويرجع») To the part after this one or the one before it, from its first time; past
    // the last one the تلقين is done. What the reciter was reading is cut short.
    tq.go = (d: number) => {
      if (now() !== l || S.talqin !== tq) return;
      S.talqin = null;
      if (player.id) player.stop();
      i = Math.max(0, i + d); n = 0;
      void cycle();
    };
    const anew = !first;
    first = false;
    await hear(anew);
  };
  void cycle();
}
