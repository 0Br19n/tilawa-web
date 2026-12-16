// Listening from an ayah, and the bookmarks.
import { indexSheet } from "./index";
import { RECITERS } from "../audio";
import { arNum, ayahAt, ayahId, juzFirstAyah, juzOf, pageNames, pageOf, pageRange, surahAt, surahName, surahs } from "../data";
import { saveSettings, settings, state } from "../store";
import { mushaf, player } from "./app";
import { reciterDownloads } from "./lazy";
import { closeSheet, esc, ICON, openSheet, toast, $ } from "./common";
import { live, starting } from "./live";
import { repHtml, repWire } from "./player";
import { ayahSheet } from "./shared";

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

type By = "page" | "surah" | "juz" | "range";
/**
 * المزيد من خيارات الاستماع: what to listen to (the page, its surah or its juz, or a passage from an ayah to an ayah),
 * the reciter, and how many times the passage and each ayah are repeated (a slider of 1 to 20, and «بلا نهاية» apart).
 * It always opens on the page in view (or on the ayah it was opened from, to that page's end).
 */
export function listenMore(fromAyah?: number, back?: () => void) {
  if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
  const page = fromAyah ? pageOf(fromAyah) : mushaf.page;
  const at = fromAyah ?? pageRange(page)[0];
  let by: By = fromAyah ? "range" : "page";
  let [a, b] = fromAyah ? [fromAyah, pageRange(page)[1]] : pageRange(page);
  // page, surah, juz: from one to another, both where the reader is at first
  const here = (u: By) => (u === "page" ? page : u === "surah" ? ayahAt(at).s : juzOf(at));
  let uf = here("page"), ut = uf;
  const unitN = (u: By) => (u === "page" ? 604 : u === "surah" ? 114 : 30);
  const unitName = (u: By, i: number) => (u === "page" ? `${arNum(i)} · ${pageNames(i)}` : u === "surah" ? `${arNum(i)}. ${surahs[i - 1]!.name}` : `الجزء ${arNum(i)}`);
  const unitOpts = (u: By, sel: number) => Array.from({ length: unitN(u) }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${unitName(u, i + 1)}</option>`).join("");
  const unitSpan = (u: By, x: number, y: number): [number, number] => {
    const first = (i: number) => (u === "page" ? pageRange(i)[0] : u === "surah" ? surahAt(i).first : juzFirstAyah(i));
    const last = (i: number) => (u === "page" ? pageRange(i)[1] : u === "surah" ? surahAt(i).first + surahAt(i).n - 1 : i < 30 ? juzFirstAyah(i + 1) - 1 : 6236);
    return [first(x), last(y)];
  };
  const surahOpts = (sel: number) => surahs.map((m, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${arNum(i + 1)}. ${m.name}</option>`).join("");
  const ayahOpts = (s: number, sel: number) => Array.from({ length: surahAt(s).n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${arNum(i + 1)}</option>`).join("");
  const pick = (k: "f" | "t", id: number) => { const y = ayahAt(id); return `<div class="ls-pick"><span>${k === "f" ? "من" : "إلى"}</span><select class="sel" id="ls-${k}s" aria-label="سورة ${k === "f" ? "البداية" : "النهاية"}">${surahOpts(y.s)}</select><select class="sel ls-a" id="ls-${k}a" aria-label="آية ${k === "f" ? "البداية" : "النهاية"}">${ayahOpts(y.s, y.a)}</select></div>`; };
  const upick = (k: "f" | "t") => `<div class="ls-pick u"><span>${k === "f" ? "من" : "إلى"}</span><select class="sel" id="ls-u${k}" aria-label="${k === "f" ? "البداية" : "النهاية"}"></select></div>`;
  const body = openSheet("خيارات الاستماع", `
    <div class="seg wide ls-by" id="ls-by"><button data-v="page">الصفحة</button><button data-v="surah">السورة</button><button data-v="juz">الجزء</button><button data-v="range">مقطع</button></div>
    <div class="ls-range" id="ls-unit">${upick("f")}${upick("t")}</div>
    <div class="ls-range" id="ls-range">${pick("f", a)}${pick("t", b)}</div>
    <p class="ls-what" id="ls-what"></p>
    <h3>القارئ</h3>
    <ul class="list">
      <li><label class="row ls-rec"><span class="main"><select class="sel" id="ls-rec" aria-label="القارئ">${RECITERS.map(([v, l]) => `<option value="${v}" ${v === settings.reciter ? "selected" : ""}>${l}</option>`).join("")}</select></span></label></li>
      <li><button class="row" id="ls-dl"><span class="main"><b>الذهاب لصفحة التحميل</b><small>للاستماع بلا إنترنت</small></span></button></li>
    </ul>
    <h3>التكرار</h3>
    ${repHtml("ls-seg", "تكرار المقطع")}
    ${repHtml("ls-rep", "تكرار الآية")}
    <div class="btns"><button class="btn primary wide" id="ls-go">${ICON.play} استمع</button></div>`, back ? { back } : {});
  const sel = (id: string) => $<HTMLSelectElement>(id);
  const setRange = (x: number, y: number) => {
    [a, b] = [x, y];
    for (const [k, v] of [["f", a], ["t", b]] as const) { const q = ayahAt(v); sel(`ls-${k}s`).value = String(q.s); sel(`ls-${k}a`).innerHTML = ayahOpts(q.s, q.a); }
  };
  const fillUnits = () => { if (by === "range") return; sel("ls-uf").innerHTML = unitOpts(by, uf); sel("ls-ut").innerHTML = unitOpts(by, ut); };
  const draw = () => {
    body.querySelectorAll<HTMLElement>("#ls-by button").forEach((x) => x.classList.toggle("on", x.dataset.v === by));
    $("ls-range").hidden = by !== "range";
    $("ls-unit").hidden = by === "range";
    const fa = ayahAt(a), ta = ayahAt(b), n = b - a + 1;
    const nm = by === "page" ? ["صفحة", "صفحات"] : by === "surah" ? ["سورة", "سور"] : ["جزء", "أجزاء"];
    $("ls-what").textContent = by === "range"
      ? `${surahName(fa.s)} ${arNum(fa.a)}${fa.s !== ta.s ? ` إلى ${surahName(ta.s)} ${arNum(ta.a)}` : n > 1 ? ` إلى ${arNum(ta.a)}` : ""}`
      : ut === uf ? `${nm[0]} ${by === "juz" ? "واحد" : "واحدة"}` : `${arNum(ut - uf + 1)} ${ut - uf + 1 <= 10 ? nm[1] : nm[0]}`;
    $("ls-what").textContent += ` · ${n === 1 ? "آية واحدة" : `${arNum(n)} آية`}`;
  };
  // (the end never before the start: moving one moves the other along)
  const read = (which: "f" | "t") => {
    const id = ayahId(+sel(`ls-${which}s`).value, +sel(`ls-${which}a`).value);
    if (which === "f") setRange(id, Math.max(id, b)); else setRange(Math.min(a, id), id);
    draw();
  };
  for (const w of ["f", "t"] as const) {
    sel(`ls-${w}s`).onchange = () => { sel(`ls-${w}a`).innerHTML = ayahOpts(+sel(`ls-${w}s`).value, 1); read(w); };
    sel(`ls-${w}a`).onchange = () => read(w);
  }
  const readUnit = (which: "f" | "t") => {
    const v = +sel(`ls-u${which}`).value;
    if (which === "f") { uf = v; ut = Math.max(ut, v); } else { ut = v; uf = Math.min(uf, v); }
    fillUnits(); setRange(...unitSpan(by, uf, ut)); draw();
  };
  sel("ls-uf").onchange = () => readUnit("f");
  sel("ls-ut").onchange = () => readUnit("t");
  body.querySelectorAll<HTMLElement>("#ls-by button").forEach((x) => (x.onclick = () => {
    by = x.dataset.v as By;
    if (by !== "range") { uf = ut = here(by); fillUnits(); setRange(...unitSpan(by, uf, ut)); }
    draw();
  }));
  sel("ls-rec").onchange = () => { settings.reciter = sel("ls-rec").value; saveSettings(); };
  $("ls-dl").onclick = () => reciterDownloads(settings.reciter, () => listenMore(fromAyah, back));
  repWire("ls-seg", "segRep", "segInf");
  repWire("ls-rep", "repeat", "repInf");
  $("ls-go").onclick = () => { closeSheet(); player.play(a, b, 0, settings.segInf ? 0 : settings.segRep); };
  fillUnits();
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
