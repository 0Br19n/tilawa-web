// التلقين (7.30، the owner): a passage is chosen as in the listening options, with how many times each ayah is taken and
// how many times the passage as a whole. The reciter reads an ayah, the reader repeats it after him and the app follows
// the reading; that as many times as chosen for each ayah in turn, then the same with the whole passage: the reciter
// reads it, the reader repeats it. It is a take like any other (its mistakes and its record), named «تلقين».
import { $, S, toast, openSheet, closeSheet, ICON } from "./common";
import { arNum, ayahAt, pageOf, pageRange, surahAt, surahName } from "../data";
import { mushaf, player } from "./app";
import { wkey } from "../mushaf";
import { settings } from "../store";
import { live, starting, startLive, stopLive, restartKeys, syncSeg } from "./live";
import { listenOnce } from "./learn";
import { rangePicker } from "./range";
import { unlockWird } from "./lock";
import { hifzHub } from "./hub";
import { reciterName, warm, pauseCuts } from "../audio";
import { ASSET_BASE } from "../data";


const KEY = "tasmee.talqin";
const opts = (): { each: number; whole: number } => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { each?: unknown; whole?: unknown }; const n = (x: unknown, lo: number, d: number) => (typeof x === "number" && Number.isInteger(x) && x >= lo && x <= 20 ? x : d); return { each: n(v.each, 1, 3), whole: n(v.whole, 0, 1) }; }
  catch { return { each: 3, whole: 1 }; }
};
export function talqinSheet() {
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  const page = mushaf.page, [pa, pb] = pageRange(page);
  const o = opts();
  const pick = rangePicker({ id: "tq", page, at: pa, tabs: [["range", "مقطع"], ["page", "الصفحة"], ["surah", "السورة"], ["juz", "الجزء"]], by: "range", a: pa, b: pb });
  const body = openSheet("التلقين", `
    ${pick.html}
    <div class="set"><span>تكرار كل آية<small>${settings.talqinLine ? "يقرؤها القارئ ثم تعيدها بعده · الآيات القصيرة سطراً سطراً" : "يقرؤها القارئ ثم تعيدها بعده"}</small></span><div class="stepper"><button data-tq="each:-1" aria-label="أنقص تكرار الآية">−</button><output id="tq-each"></output><button data-tq="each:1" aria-label="زد تكرار الآية">+</button></div></div>
    <div class="set"><span>تكرار المقطع كاملاً<small>بعد الآيات: يقرؤه كله ثم تعيده</small></span><div class="stepper"><button data-tq="whole:-1" aria-label="أنقص تكرار المقطع">−</button><output id="tq-whole"></output><button data-tq="whole:1" aria-label="زد تكرار المقطع">+</button></div></div>
    <p class="note">القارئ: ${reciterName(settings.reciter)} (من خيارات الاستماع) · بإنترنت أو سورة محمّلة</p>
    <div class="btns"><button class="btn primary wide" id="tq-go">${ICON.play} ابدأ التلقين</button></div>`, { back: hifzHub });
  pick.wire(body);
  const draw = () => { $("tq-each").textContent = arNum(o.each); $("tq-whole").textContent = o.whole ? arNum(o.whole) : "بلا"; };
  body.querySelectorAll<HTMLElement>("[data-tq]").forEach((b) => (b.onclick = () => {
    const [k, d] = (b.dataset.tq ?? "").split(":");
    if (k === "each") o.each = Math.min(20, Math.max(1, o.each + Number(d))); else o.whole = Math.min(20, Math.max(0, o.whole + Number(d)));
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* not kept */ }
    draw();
  }));
  draw();
  $("tq-go").onclick = () => { const [a, b] = pick.span(); closeSheet(); void talqinRun(a, b, o.each, o.whole); };
}
/**
 * (7.45, the owner: «القراءة جدا متعبة أن تسمع آية والفجر بعدين ثاني والفجر بعدين وليالي العشر… خليه كذا إن أقل شيء
 * سطر») What is taken at a time: an ayah, or, where ayahs are short, as many of them in a row as make a line of the
 * mushaf. A line is some eleven places, a word or an ayah's end mark each (الفجر ١–٤ is the mushaf's first line of it:
 * eight words and four marks). Never across two surahs; what is left under a line at the end joins what is before it;
 * a passage that is under a line is taken whole. Turned off in the advanced settings: an ayah at a time, as before.
 */
const LINE = 11;
export function talqinParts(a: number, b: number): [number, number][] {
  const out: [number, number][] = [];
  if (!settings.talqinLine) { for (let id = a; id <= b; id++) out.push([id, id]); return out; }
  let from = a, w = 0;
  for (let id = a; id <= b; id++) {
    const y = ayahAt(id);
    w += y.w.length + 1;
    const ends = id === b || ayahAt(id + 1).s !== y.s;
    if (w < LINE && !ends) continue;
    const prev = out[out.length - 1];
    // (a short end: with the part before it, when that is of the same surah)
    if (w < LINE && prev && ayahAt(prev[0]).s === y.s) prev[1] = id; else out.push([from, id]);
    from = id + 1; w = 0;
  }
  return out;
}
/** this reciter's stops in the long ayahs (see `pauseCuts`); nothing for a reciter the app has no record of */
const waqf = new Map<string, Promise<Record<string, (number | number[])[]>>>();
const rowOf = async (id: number) => {
  const rec = settings.reciter;
  let p = waqf.get(rec);
  if (!p) { p = fetch(`${ASSET_BASE}waqf/${rec}.json`).then((r) => (r.ok ? r.json() : { cuts: {} })).then((j: { cuts?: Record<string, (number | number[])[]> }) => j.cuts ?? {}).catch(() => { waqf.delete(rec); return {}; }); waqf.set(rec, p); }
  return (await p)[id] ?? [];
};
/** a part is not under this many words (a stop two or three words on is read through), and an ayah under 16 words is not parted */
const PART = 5;
/**
 * (7.45) A long ayah in parts: [first word, last word, from second, to second] each, or nothing where it is not long,
 * has no stop mark, or the reciter pauses at none of them. A part under a line joins the one beside it.
 */
export async function ayahParts(id: number): Promise<[number, number, number, number][]> {
  const n = ayahAt(id).w.length;
  if (!settings.talqinWaqf || !player.cuts || n < 16) return [];
  const row = await rowOf(id);
  if (!row.length) return [];
  let cuts: { w: number; t: number }[];
  try { cuts = await pauseCuts(id, row); } catch { return []; }
  const kept: { w: number; t: number }[] = [];
  let last = 0;
  for (const c of cuts) if (c.w - last >= PART && n - c.w >= PART) { kept.push(c); last = c.w; }
  if (!kept.length) return [];
  const out: [number, number, number, number][] = [];
  let w0 = 1, t0 = 0;
  for (const c of kept) { out.push([w0, c.w, t0, c.t]); w0 = c.w + 1; t0 = c.t; }
  out.push([w0, n, t0, 1e6]);
  return out;
}
const now = () => live;
const keysOf = (from: number, to: number) => { const out: string[] = []; for (let id = from; id <= to; id++) { const y = ayahAt(id); y.w.forEach((_, i) => out.push(wkey(y.s, y.a, i + 1))); } return out; };
export async function talqinRun(a: number, b: number, each: number, whole: number) {
  if (live || starting) return;
  unlockWird();
  // each ayah in turn, then the passage as a whole (one ayah alone is its own whole)
  const steps: { from: number; to: number; times: number; all?: boolean; tried?: boolean; part?: { w0: number; w1: number; cut: [number, number]; i: number; n: number } }[] = [];
  for (const [from, to] of talqinParts(a, b)) steps.push({ from, to, times: each });
  if (steps.length > 1 && whole > 0) steps.push({ from: a, to: b, times: whole, all: true });
  const A = ayahAt(a), B = ayahAt(b);
  mushaf.go(pageOf(a), false);
  S.nextKind = "talqin";
  await startLive(A.s === B.s ? { surah: A.s, fromAyah: A.a, toAyah: surahAt(A.s).n } : null, true);
  const l = now(); // (the take just started)
  if (!l) return;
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
      const parts = n === 0 ? await ayahParts(st.from) : [];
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
    const tq = { keys, end: { id: st.to, w: pt ? pt.w1 : z.w.length }, cue: cue("استمع للقارئ"), passed: true, onEnd: () => {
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
    // (a stretch that goes on into the next surah is not declared: a passage is one surah's, and the reading past its
    // end was not followed)
    const again = first ? null : l.reanchor(y.s === z.s ? { surah: y.s, fromAyah: y.a, toAyah: surahAt(y.s).n } : null);
    first = false;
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
  void cycle();
}
