// التلقين (7.30، the owner): a passage is chosen as in the listening options, with how many times each ayah is taken and
// how many times the passage as a whole. The reciter reads an ayah, the reader repeats it after him and the app follows
// the reading; that as many times as chosen for each ayah in turn, then the same with the whole passage: the reciter
// reads it, the reader repeats it. It is a take like any other (its mistakes and its record), named «تلقين».
import { $, S, toast, openSheet, closeSheet, ICON } from "./common";
import { arNum, ayahAt, pageOf, pageRange, surahAt, surahName } from "../data";
import { mushaf } from "./app";
import { wkey } from "../mushaf";
import { settings } from "../store";
import { live, starting, startLive, stopLive, restartKeys, syncSeg } from "./live";
import { listenOnce } from "./learn";
import { rangePicker } from "./range";
import { unlockWird } from "./lock";
import { hifzHub } from "./hub";
import { reciterName, warm } from "../audio";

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
    <div class="set"><span>تكرار كل آية<small>يقرؤها القارئ ثم تعيدها بعده</small></span><div class="stepper"><button data-tq="each:-1" aria-label="أنقص تكرار الآية">−</button><output id="tq-each"></output><button data-tq="each:1" aria-label="زد تكرار الآية">+</button></div></div>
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
const now = () => live;
const keysOf = (from: number, to: number) => { const out: string[] = []; for (let id = from; id <= to; id++) { const y = ayahAt(id); y.w.forEach((_, i) => out.push(wkey(y.s, y.a, i + 1))); } return out; };
export async function talqinRun(a: number, b: number, each: number, whole: number) {
  if (live || starting) return;
  unlockWird();
  // each ayah in turn, then the passage as a whole (one ayah alone is its own whole)
  const steps: { from: number; to: number; times: number }[] = [];
  for (let id = a; id <= b; id++) steps.push({ from: id, to: id, times: each });
  if (b > a && whole > 0) steps.push({ from: a, to: b, times: whole });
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
    const st = steps[i];
    if (!st) return done();
    const keys = keysOf(st.from, st.to), y = ayahAt(st.from), z = ayahAt(st.to);
    const name = st.from === st.to ? `${surahName(y.s)} ${arNum(y.a)}` : `المقطع كاملاً · ${surahName(y.s)} ${arNum(y.a)} إلى ${y.s !== z.s ? `${surahName(z.s)} ` : ""}${arNum(z.a)}`;
    const cue = (say: string) => `<b>${say}</b><small>${name}${st.times > 1 ? ` · ${arNum(n + 1)} من ${arNum(st.times)}` : ""}</small>`;
    const tq = { keys, end: { id: st.to, w: z.w.length }, cue: cue("استمع للقارئ"), passed: true, onEnd: () => {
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
    const heard = await listenOnce(st.from, st.to);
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
