// Listening from an ayah, and the bookmarks.
import { indexSheet } from "./index";
import { RECITERS } from "../audio";
import { arNum, ayahAt, pageOf, pageRange, surahName } from "../data";
import { saveSettings, settings, state } from "../store";
import { mushaf, player } from "./app";
import { reciterDownloads } from "./lazy";
import { closeSheet, esc, ICON, openSheet, toast, $ } from "./common";
import { live, starting } from "./live";
import { repHtml, repWire } from "./player";
import { ayahSheet } from "./shared";
import { rangePicker } from "./range";
import { talqinSheet } from "./talqin";

/** «خيارات التلاوة» for an ayah: this ayah alone, from it onward, or the passage options */
export function listenSheet(id: number) {
  if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
  const ay = ayahAt(id);
  openSheet("خيارات التلاوة", `
    <ul class="list ls-list">
      <li><button class="row" id="ls-one"><span class="ls-ic">${ICON.play}</span><span class="main"><b>الاستماع لهذه الآية فقط</b><small>${surahName(ay.s)} ${arNum(ay.a)}${settings.repInf ? " · تتكرر حتى توقفها" : settings.repeat > 1 ? ` · تُكرَّر ${arNum(settings.repeat)}` : ""}</small></span></button></li>
      <li><button class="row" id="ls-on"><span class="ls-ic">${ICON.play}</span><span class="main"><b>بدء الاستماع من هذه الآية</b><small>ويستمر في الآيات التي بعدها</small></span></button></li>
    </ul>
    <div class="btns"><button class="btn primary wide" id="ls-more">المزيد من خيارات الاستماع</button></div>`, { back: () => ayahSheet(id) });
  $("ls-one").onclick = () => { closeSheet(); player.play(id, id); };
  $("ls-on").onclick = () => { closeSheet(); player.play(id); };
  $("ls-more").onclick = () => listenMore(id, () => listenSheet(id));
}

/**
 * المزيد من خيارات الاستماع: what to listen to (a passage from an ayah to an ayah, or the page, its surah or its juz),
 * the reciter, and how many times the passage and each ayah are repeated (a slider of 1 to 20, and «بلا نهاية» apart).
 * (`was`: come back to from a sheet opened from it: what was chosen there, 7.55.)
 * It always opens on «مقطع», on the page in view: from its first ayah (or the ayah it was opened from) to its last.
 */
export function listenMore(fromAyah?: number, back?: () => void, was?: { by: string; a: number; b: number }) {
  if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
  const page = fromAyah ? pageOf(fromAyah) : mushaf.page;
  const [pa, pb] = pageRange(page);
  // (7.30, the owner: «مقطع» comes first and is what it opens on: from the page's first ayah, or the ayah it was opened
  // from, to the page's last)
  const pick = rangePicker({ id: "ls", page, at: fromAyah ?? pa, tabs: [["range", "مقطع"], ["page", "الصفحة"], ["surah", "السورة"], ["juz", "الجزء"]],
    by: was?.by ?? "range", a: was?.a ?? fromAyah ?? pa, b: was?.b ?? pb });
  const again = () => { const [a, b] = pick.span(), by = pick.by(); return () => listenMore(fromAyah, back, { by, a, b }); };
  const body = openSheet("خيارات الاستماع", `
    ${pick.html}
    <h3>القارئ</h3>
    <ul class="list">
      <li><label class="row ls-rec"><span class="main"><select class="sel" id="ls-rec" aria-label="القارئ">${RECITERS.map(([v, l]) => `<option value="${v}" ${v === settings.reciter ? "selected" : ""}>${l}</option>`).join("")}</select></span></label></li>
      <li><button class="row" id="ls-dl"><span class="main"><b>الذهاب لصفحة التحميل</b><small>للاستماع بلا إنترنت</small></span></button></li>
    </ul>
    <h3>التكرار</h3>
    ${repHtml("ls-seg", "تكرار المقطع")}
    ${repHtml("ls-rep", "تكرار الآية")}
    <div class="btns"><button class="btn primary wide" id="ls-go">${ICON.play} استمع</button></div>
    <div class="btns"><button class="btn wide" id="ls-tq">تلقين: يقرأ القارئ وتعيد بعده</button></div>`, back ? { back } : {});
  pick.wire(body);
  const sel = (id: string) => $<HTMLSelectElement>(id);
  sel("ls-rec").onchange = () => { settings.reciter = sel("ls-rec").value; saveSettings(); };
  $("ls-dl").onclick = () => reciterDownloads(settings.reciter, again());
  repWire("ls-seg", "segRep", "segInf");
  repWire("ls-rep", "repeat", "repInf");
  $("ls-go").onclick = () => { const [a, b] = pick.span(); closeSheet(); player.play(a, b, 0, settings.segInf ? 0 : settings.segRep); };
  // (7.48, the owner: «التلقين مكانه يكون مع السماع… يحدد اللي يبي يسمعه كل شيء، بعدين يقدر يختار تلقين»)
  $("ls-tq").onclick = () => { const [a, b] = pick.span(); talqinSheet(a, b, again()); };
}
/** the reader's bookmarks, newest first (the third tab of the index) */
export function bookmarksHtml(): string {
  const b = state.bookmarks;
  return b.length
    ? `<ul class="list">${b.slice().reverse().map((id) => { const a = ayahAt(id); return `<li><button class="row" data-go="${id}"><span class="main"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)} · صفحة ${arNum(pageOf(id))}</small></span></button></li>`; }).join("")}</ul>`
    : `<p class="empty">لا علامات بعد. اضغط رمز العلامة أعلى الصفحة، أو اضغط على آية واختر «علامة مرجعية».</p>`;
}
export function bookmarksView() { indexSheet("bm"); }
