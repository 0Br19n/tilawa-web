// Listening from an ayah, and the bookmarks.
import { indexSheet } from "./index";
import { RECITERS } from "../audio";
import { arNum, ayahAt, ayahId, pageOf, pageRange, surahAt, surahName, surahs } from "../data";
import { saveSettings, settings, state } from "../store";
import { mushaf, player } from "./app";
import { reciterDownloads } from "./lazy";
import { closeSheet, esc, ICON, openSheet, toast, $ } from "./common";
import { live, starting } from "./live";
import { repLabel } from "./player";
import { ayahSheet } from "./shared";

/** the count of a repeat as shown: a number, or ∞ for without end (0) */
const countText = (n: number) => (n ? arNum(n) : "∞");
/** −/+ over 1…20 and then ∞ (stored as 0) */
const stepCount = (n: number, d: number) => (n === 0 ? (d < 0 ? 20 : 0) : n + d > 20 ? 0 : Math.max(1, n + d));

/** «خيارات التلاوة» for an ayah: this ayah alone, from it onward, or the passage options */
export function listenSheet(id: number) {
  if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
  const ay = ayahAt(id);
  const body = openSheet("خيارات التلاوة", `
    <ul class="list ls-list">
      <li><button class="row" id="ls-one"><span class="ls-ic">${ICON.play}</span><span class="main"><b>الاستماع لهذه الآية فقط</b><small>${surahName(ay.s)} ${arNum(ay.a)}${settings.repeat !== 1 ? ` · تُكرَّر ${countText(settings.repeat)}` : ""}</small></span></button></li>
      <li><button class="row" id="ls-on"><span class="ls-ic">${ICON.play}</span><span class="main"><b>بدء الاستماع من هذه الآية</b><small>ويستمر في الآيات التي بعدها</small></span></button></li>
    </ul>
    <div class="btns"><button class="btn primary wide" id="ls-more">المزيد من خيارات الاستماع</button></div>`, { back: () => ayahSheet(id) });
  void body;
  $("ls-one").onclick = () => { closeSheet(); player.play(id, id); };
  $("ls-on").onclick = () => { closeSheet(); player.play(id); };
  $("ls-more").onclick = () => listenMore(id, pageRange(pageOf(id))[1], () => listenSheet(id));
}

let lastRange: [number, number] | null = null;
/**
 * المزيد من خيارات الاستماع: a passage from an ayah to an ayah, the reciter, and how many times the passage and each
 * ayah are repeated (each up to 20, or without end). From the dock it opens on the page in view, or the last passage.
 */
export function listenMore(from?: number, to?: number, back?: () => void) {
  if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
  let [a, b] = from ? [from, to ?? from] : lastRange ?? pageRange(mushaf.page);
  const surahOpts = (sel: number) => surahs.map((m, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${arNum(i + 1)}. ${m.name}</option>`).join("");
  const ayahOpts = (s: number, sel: number) => Array.from({ length: surahAt(s).n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${arNum(i + 1)}</option>`).join("");
  const pick = (k: string, id: number) => { const y = ayahAt(id); return `<div class="ls-pick"><span>${k}</span><select class="sel" id="ls-${k === "من" ? "fs" : "ts"}" aria-label="سورة ${k}">${surahOpts(y.s)}</select><select class="sel ls-a" id="ls-${k === "من" ? "fa" : "ta"}" aria-label="آية ${k}">${ayahOpts(y.s, y.a)}</select></div>`; };
  const body = openSheet("خيارات الاستماع", `
    <h3>المقطع</h3>
    <div class="ls-range">${pick("من", a)}${pick("إلى", b)}</div>
    <h3>القارئ</h3>
    <ul class="list">
      <li><label class="row ls-rec"><span class="main"><select class="sel" id="ls-rec" aria-label="القارئ">${RECITERS.map(([v, l]) => `<option value="${v}" ${v === settings.reciter ? "selected" : ""}>${l}</option>`).join("")}</select></span></label></li>
      <li><button class="row" id="ls-dl"><span class="main"><b>الذهاب لصفحة التحميل</b><small>للاستماع بلا إنترنت</small></span></button></li>
    </ul>
    <h3>التكرار</h3>
    <div class="set"><span>تكرار المقطع</span><div class="stepper"><button data-c="segRep:-1" aria-label="أنقص تكرار المقطع">−</button><output id="ls-seg"></output><button data-c="segRep:1" aria-label="زد تكرار المقطع">+</button></div></div>
    <div class="set"><span>تكرار الآية</span><div class="stepper"><button data-c="repeat:-1" aria-label="أنقص تكرار الآية">−</button><output id="ls-rep"></output><button data-c="repeat:1" aria-label="زد تكرار الآية">+</button></div></div>
    <p class="note" id="ls-note"></p>
    <div class="btns"><button class="btn primary wide" id="ls-go">${ICON.play} استمع</button></div>`, back ? { back } : {});
  const sel = (id: string) => $<HTMLSelectElement>(id);
  const draw = () => {
    $("ls-seg").textContent = countText(settings.segRep);
    $("ls-rep").textContent = countText(settings.repeat);
    const n = b - a + 1;
    $("ls-note").textContent = `${n === 1 ? "آية واحدة" : `${arNum(n)} آية`}${settings.segRep === 0 ? " · يتكرر المقطع حتى توقفه" : settings.segRep > 1 ? ` · المقطع ${countText(settings.segRep)} مرات` : ""}`;
  };
  // (the end never before the start: moving one moves the other along)
  const read = (which: "f" | "t") => {
    const id = ayahId(+sel(`ls-${which}s`).value, +sel(`ls-${which}a`).value);
    if (which === "f") { a = id; if (b < a) b = a; } else { b = id; if (b < a) a = b; }
    for (const [k, v] of [["f", a], ["t", b]] as const) { const y = ayahAt(v); sel(`ls-${k}s`).value = String(y.s); sel(`ls-${k}a`).innerHTML = ayahOpts(y.s, y.a); }
    draw();
  };
  for (const w of ["f", "t"] as const) {
    sel(`ls-${w}s`).onchange = () => { sel(`ls-${w}a`).innerHTML = ayahOpts(+sel(`ls-${w}s`).value, 1); read(w); };
    sel(`ls-${w}a`).onchange = () => read(w);
  }
  sel("ls-rec").onchange = () => { settings.reciter = sel("ls-rec").value; saveSettings(); };
  $("ls-dl").onclick = () => reciterDownloads(settings.reciter, () => listenMore(a, b, back));
  body.querySelectorAll<HTMLElement>("[data-c]").forEach((x) => (x.onclick = () => {
    const [k, d] = x.dataset.c!.split(":") as ["segRep" | "repeat", string];
    settings[k] = stepCount(settings[k], +d); saveSettings(); repLabel(); draw();
  }));
  $("ls-go").onclick = () => { lastRange = [a, b]; closeSheet(); player.play(a, b, 0, settings.segRep); };
  draw();
}
/** the reader's bookmarks, newest first (the third tab of the index) */
export function bookmarksHtml(): string {
  const b = state.bookmarks;
  return b.length
    ? `<ul class="list">${b.slice().reverse().map((id) => { const a = ayahAt(id); return `<li><button class="row" data-go="${id}"><span class="main"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)} · صفحة ${arNum(pageOf(id))}</small></span></button></li>`; }).join("")}</ul>`
    : `<p class="empty">لا علامات بعد. اضغط رمز العلامة أعلى الصفحة، أو اضغط على آية واختر «علامة مرجعية».</p>`;
}
export function bookmarksView() { indexSheet("bm"); }
