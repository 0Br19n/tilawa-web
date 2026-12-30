// Shared by every part of the screen: $, toast, the sheet, ask, pickers, icons, the theme, the numerals of input boxes, and S (state several parts change).
import type { CheckerEvent } from "@tilawa/core";
import { settings, state, type TakeKind, type Mistake } from "../store";
import { extra, ignored, live, liveCount, type Pos } from "./live";
import type { Exam } from "./exam";
import { setLatinDigits, arNum, usesLatinDigits, dg } from "../data";
import { booted, mushaf } from "./app";
import { syncReminder } from "./widget";
import { setTjScheme } from "../qpc";
import { blindDirty } from "./veil";
import { diag } from "./diag";

/** state shared by several parts of the screen (one object, so each part can change it) */
export const S: {
  sheetClose: (() => void) | null;
  /** a sheet of several steps: back goes one step back (true), else out */
  sheetStep: (() => boolean) | null;
  /** A question that must be answered before something is changed or stopped: resolves true only on the confirm button. */
  askClose: ((v: boolean) => void) | null;
  cancelStart: boolean;
  confirmed: Map<string, CheckerEvent>;
  /** ignore the engine's reaction to that jump back for a moment */
  quietUntil: number;
  hintsUsed: number;
  lastAutoHintAt: number;
  nextKind: TakeKind | null;
  /** pages of a wird read to their end in this take */
  passes: number;
  /** the take is ended only to go on to the next page of a set (ورد التثبيت): saved without a result sheet */
  goingOn: boolean;
  /** the ayahs hidden for a recital from memory, and shown again when the take ends */
  veilWas: { veil: boolean; blind: boolean } | null;
  /** The last take, kept until the reciter has looked at its mistakes (and removed false ones). */
  pending: { rec?: Blob | Promise<Blob | undefined>; times?: Record<number, [number, number]>; started: number; ms: number; recited: number[]; mistakes: Mistake[]; said: string[]; saved: boolean; plain?: boolean; kind?: TakeKind; hints?: number; passes?: number; sid?: string; before?: Record<string, number> } | null;
  resumeAt: number;
  /** `origin`: where the engine's evidence began when the stop was made (still the same there = the reciter never went back) */
  held: { at: Pos; msg: string; origin: string; kind: "forgot" | "moved"; key: string; far: boolean; /** stopped by the app's own ear (src/ear.ts): the word the reading went on with, and when */ to?: Pos; ms?: number; near?: { n: number; last: number }; /** more than a few words: the follow does not go along, however far he reads on */ long?: boolean } | null;
  heldBy: string;
  /** (تلقين: «استمع» while the reciter's voice plays) */
  cueSay: string | null;
  /** the page a take of the wird is leaving (its end reached, and the next one is not the page after it) */
  leaving: number;
  exam: Exam | null;
  /** the day a recital's result, being looked at, belongs to; and the day the take was begun on (data.ts: a day held) */
  examDay: string;
  takeDay: string;
  /** «اختبرني» is on: like a quiz, the place is not named */
  meQuiz: boolean;
  /** «أضف خطأ» after a question: a tap on a word picks it */
  pickWord: ((k: string) => void) | null;
  pickCancel: (() => void) | null;
  meCue: string;
  /** (7.29) the mushaf is locked to a wird's pages (ui/lock.ts): from a take started from the wird, until ✕, until the
   *  wird's reading is done, or until something else is started */
  wird: { kind: "hifz" | "thabit" | "khatm"; pages: number[]; part?: "new" | "near" | "far" | "must"; id?: string; done?: number[] } | null;
  /** (7.30) التلقين (ui/talqin.ts): the stretch to repeat after the reciter now, its last word, the line shown above, and
   *  what happens when its end is read. `passed`: its end was read (or the reciter is still reading: nothing counts) */
  talqin: { keys: string[]; end: { id: number; w: number }; cue: string; passed: boolean; onEnd: () => void; again?: () => void; go?: (d: number) => void } | null;
} = {
  sheetClose: null,
  sheetStep: null,
  askClose: null,
  cancelStart: false,
  confirmed: new Map<string, CheckerEvent>(),
  quietUntil: 0,
  hintsUsed: 0,
  lastAutoHintAt: 0,
  nextKind: null,
  passes: 0,
  goingOn: false,
  veilWas: null,
  pending: null,
  resumeAt: 0,
  held: null,
  heldBy: "",
  cueSay: null,
  leaving: 0,
  exam: null,
  examDay: "",
  takeDay: "",
  meQuiz: false,
  pickWord: null,
  pickCancel: null,
  meCue: "",
  wird: null,
  talqin: null,
};
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const CLASS_AR: Record<string, string> = {
  wrong_word: "كلمة خاطئة", omitted_word: "كلمة ناقصة", added_word: "كلمة زائدة", skipped_passage: "تخطّي مقطع",
  manual: "خطأ سجّلته", hinted: "فُتح عليك", moved: "انتقال لموضع آخر",
  // (pronunciation, when the engine reports it)
  short_vowel: "خطأ في الحركة", long_vowel: "خطأ في حرف المدّ", vowel_length: "مدّ الحركة أو قصرها", missing_shadda: "ترك الشدّة", madd_natural: "تقصير المدّ",
  consonant_h_ha: "الهاء والحاء", consonant_ain_hamza: "العين والهمزة", consonant_sad_sin: "الصاد والسين", consonant_dad_dal: "الضاد والدال",
  consonant_ta_ta: "الطاء والتاء", consonant_qaf_kaf: "القاف والكاف", consonant_dhal_zay: "الذال والزاي", consonant_tha_sin: "الثاء والسين",
  consonant_zha_dhal: "الظاء والذال", consonant_kha_ha: "الخاء والحاء", consonant_shin_sin: "الشين والسين", consonant_other: "حرف بدل حرف",
  tafkheem: "التفخيم", ghunna: "الغنّة", qalqalah: "القلقلة",
};
export const I = (d: string) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
export const ICON = {
  play: I("M7.5 4.5l12 7.5-12 7.5z"),
  repeat: I("M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"),
  plus: I("M12 5v14M5 12h14"),
  layers: I("M12 3.5l8.5 4.5-8.5 4.5-8.5-4.5zM3.5 12.5l8.5 4.5 8.5-4.5M3.5 16.5l8.5 4.5 8.5-4.5"),
  bm: I("M6.5 3.5h11v17l-5.5-4-5.5 4z"),
  copy: '<svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
  chart: I("M4 20V10M10 20V4M16 20v-7M21 20H3"),
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
  down: I("M12 4v11M7 10.5l5 5 5-5M5 20h14"),
  check: I("M5 12.5l4.5 4.5L19 7.5"),
  headph: I("M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z"),
  moon: I("M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"),
  x: I("M7 7l10 10M17 7L7 17"),
  eye: I("M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"),
  bell: I("M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"),
  mic: I("M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3"),
  grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
  sliders: I("M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"),
  book: I("M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"),
  log: I("M5 5.5h14v14H5zM5 9.5h14M9 3.5v4M15 3.5v4M8 13h3M8 16h6"),
  up: I("M12 20V9M7 13.5l5-5 5 5M5 4h14"),
};
// the last twenty errors of the page, kept on the phone: something to go back to when a reader reports a fault
export const errList = (): string[] => { try { const a = JSON.parse(localStorage.getItem("tasmee.errlog") || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };
export const errCount = () => errList().length;
export const errLog = (m: string) => { try { localStorage.setItem("tasmee.errlog", JSON.stringify([...errList(), `${new Date().toISOString().slice(0, 16)} ${__APP_VERSION__} ${m}`.slice(0, 300)].slice(-20))); } catch {} };
export const secs = (ms: number) => `${arNum(Math.floor(ms / 1000))}٫${arNum(Math.round((ms % 1000) / 100) % 10)} ث`;
/**
 * Number boxes in the numerals the reader chose. With ١٢٣ a box becomes a text box that shows and takes Arabic
 * numerals, while everything that reads its value still gets plain digits.
 */
export const INPUT_VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
export const toArDigits = (s: string) => s.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩".charAt(+d));
export const toLatDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
export function numFields(root: ParentNode) {
  if (usesLatinDigits()) return;
  root.querySelectorAll<HTMLInputElement>('input[type="number"]').forEach((el) => {
    const v = el.value;
    el.type = "text"; el.inputMode = "numeric";
    const raw = () => toLatDigits(INPUT_VALUE.get!.call(el) as string).replace(/\D/g, "");
    Object.defineProperty(el, "value", { configurable: true, get: raw, set(x) { INPUT_VALUE.set!.call(el, toArDigits(String(x ?? ""))); } });
    el.value = v;
    el.addEventListener("input", () => INPUT_VALUE.set!.call(el, toArDigits(raw())), true);
  });
}
/** how many times the app has been opened (the first opening is left to the first-run cards alone) */
export const opens = (() => { const n = (Number(localStorage.getItem("tasmee.opens")) || (localStorage.getItem("tasmee.tour") ? 1 : 0)) + 1; try { localStorage.setItem("tasmee.opens", String(n)); } catch {} return n; })();
export function applyTheme() {
  const sh = (window as unknown as { Shell?: { night?(): boolean } }).Shell;
  const systemDark = sh?.night ? sh.night() : matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = settings.theme === "dark" || (settings.theme === "auto" && systemDark);
  const de = document.documentElement;
  de.dataset.theme = dark ? "dark" : "light";
  de.dataset.accent = settings.accent;
  de.dataset.nbg = settings.nightBg;
  de.dataset.dbg = settings.dayBg;
  // the phone's own bars and the page behind the app take the background chosen
  const paper = getComputedStyle(de).getPropertyValue("--paper").trim() || (dark ? "#0C1211" : "#F7F5EF");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", paper);
  const shell = (window as unknown as { Shell?: { theme(d: boolean): void; themeColor?(d: boolean, hex: string): void } }).Shell;
  if (shell?.themeColor && /^#[0-9a-f]{6}$/i.test(paper)) shell.themeColor(dark, paper); else shell?.theme(dark);
  applyDock();
  if (booted) syncReminder(); // (the home-screen widget follows the app's look)
}
/** the bar below: its four buttons in the order chosen in المظهر, two on each side of the microphone */
export function applyDock() {
  const el = (k: string) => (k === "veil" || k === "pron" ? document.getElementById(k) : document.querySelector<HTMLElement>(`#dock [data-open="${k}"]`));
  settings.dock.forEach((k, i) => { const b = el(k); if (b) { b.style.gridColumn = String([1, 2, 4, 5][i]); b.style.gridRow = "1"; } });
  const mic = document.getElementById("mic");
  if (mic) { mic.style.gridColumn = "3"; mic.style.gridRow = "1"; }
}
// ---------- toast ----------
export function toast(html: string, cls = "", ms = 2600): HTMLElement {
  diag("say", html.replace(/<[^>]*>/g, ""));
  const t = document.createElement("div");
  t.className = "t " + cls;
  t.innerHTML = dg(html);
  // one message at a time: a new one takes the place of the last (those with a button, «تراجع», stay their time)
  $("toast").querySelectorAll(".t:not(.act)").forEach((x) => x.remove());
  $("toast").append(t);
  while ($("toast").children.length > 2) $("toast").firstElementChild!.remove();
  setTimeout(() => t.remove(), ms);
  return t;
}
/** a message with «تراجع»: a few seconds to take back what was just done */
export function undoToast(html: string, undo: () => void, ms = 5000) {
  // (one at a time: each puts back all that was there before it, so an older one pressed after a newer brought back
  // what the newer had changed, and the newer after it what the older had taken back)
  $("toast").querySelectorAll(".undo-t").forEach((x) => x.remove());
  const t = toast(`<span>${html}</span><button class="undo" type="button">تراجع</button>`, "act undo-t", ms);
  t.querySelector<HTMLElement>(".undo")!.onclick = () => { t.remove(); undo(); };
}
/** What a mistake or a record changes, as it is now: put back by the function returned. */
export function snapshot(): () => void {
  const keys = ["sessions", "wscore", "covered"].map((k) => "tasmee." + k);
  const saved = keys.map((k) => [k, localStorage.getItem(k)] as const);
  const pend = S.pending ? JSON.parse(JSON.stringify(S.pending)) as typeof S.pending : null;
  const marks = new Map(mushaf.marks), ex = new Map(extra);
  const conf = new Map(S.confirmed), ign = new Set(ignored);
  return () => {
    saved.forEach(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); });
    S.pending = pend;
    for (const k of [...mushaf.marks.keys()]) if (!marks.has(k)) mushaf.setMark(k, null);
    for (const [k, c] of marks) mushaf.setMark(k, c);
    extra.clear(); ex.forEach((v, k) => extra.set(k, v));
    S.confirmed = conf; ignored.clear(); ign.forEach((x) => ignored.add(x));
    mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
    if (live) liveCount(); blindDirty();
  };
}
// ---------- sheet ----------
export let sheetBack: (() => void) | null = null;
export function openSheet(title: string, html: string, o: { tall?: boolean; back?: () => void; onClose?: () => void } = {}) {
  $("sheet-title").textContent = title;
  $("sheet-body").innerHTML = dg(html);
  $("sheet").classList.toggle("tall", !!o.tall);
  $("sheet-back").hidden = !o.back;
  sheetBack = o.back ?? null;
  S.sheetStep = null;
  if (!$("sheet").hidden) S.sheetClose?.(); // replacing a view
  S.sheetClose = o.onClose ?? null;
  $("sheet").hidden = false;
  $("scrim").hidden = false;
  $("sheet-body").scrollTop = 0;
  return $("sheet-body");
}
export function closeSheet() {
  if ($("sheet").hidden) return false;
  $("sheet").hidden = true;
  $("scrim").hidden = true;
  const f = S.sheetClose; S.sheetClose = null; sheetBack = null; S.sheetStep = null; f?.();
  return true;
}
/**
 * The app's own list for a <select>: the system's is a white box that belongs to no theme. Selects take no touches
 * themselves (style.css); a tap inside one's box opens its options here, and choosing one fires its "change".
 */
export function pickFrom(sel: HTMLSelectElement) {
  S.askClose?.(false);
  const ov = document.createElement("div");
  ov.id = "ask"; ov.className = "pick";
  const label = sel.getAttribute("aria-label") || sel.closest(".set")?.querySelector("span")?.firstChild?.textContent || "";
  ov.innerHTML = `<div class="ask-card pick-card" role="listbox" aria-label="${label}">${label ? `<b>${label}</b>` : ""}<div class="pick-list">${[...sel.options].map((o, i) =>
    `<button class="pick-o${i === sel.selectedIndex ? " on" : ""}" role="option" aria-selected="${i === sel.selectedIndex}" data-i="${i}"><span>${o.textContent ?? ""}</span>${i === sel.selectedIndex ? ICON.check : ""}</button>`).join("")}</div></div>`;
  const done = () => { if (S.askClose !== done) return; S.askClose = null; ov.remove(); };
  S.askClose = done;
  ov.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
    if (b) {
      const i = +b.dataset.i!;
      done();
      if (i !== sel.selectedIndex && sel.isConnected) { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); }
    } else if (e.target === ov) done();
  });
  document.body.appendChild(ov);
  ov.querySelector<HTMLElement>(".pick-o.on")?.scrollIntoView({ block: "center" });
}
/** a time of day as the reader says it: «٥:٣٠ ص» */
export const timeName = (h: number, m: number) => `${arNum(h % 12 || 12)}:${arNum(Math.floor(m / 10))}${arNum(m % 10)} ${h >= 12 ? "م" : "ص"}`;
/** the app's own time chooser (the system's clock belongs to no theme): the hour, the minute, morning or evening */
export function pickTime(h0: number, m0: number): Promise<{ h: number; m: number } | null> {
  S.askClose?.(false);
  return new Promise((resolve) => {
    let pm = h0 >= 12, h = h0 % 12 || 12, m = m0;
    const ov = document.createElement("div");
    ov.id = "ask"; ov.className = "pick";
    const done = (ok: boolean) => { if (S.askClose !== done) return; S.askClose = null; ov.remove(); resolve(ok ? { h: (h % 12) + (pm ? 12 : 0), m } : null); };
    S.askClose = done;
    const mins = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    const draw = () => {
      ov.innerHTML = `<div class="ask-card time-card" role="dialog" aria-label="وقت التذكير"><b>وقت التذكير</b>
        <div class="tp-now">${timeName((h % 12) + (pm ? 12 : 0), m)}</div>
        <small>الساعة</small><div class="tp-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((x) => `<button data-h="${x}" class="${x === h ? "on" : ""}">${arNum(x)}</button>`).join("")}</div>
        <small>الدقيقة</small><div class="tp-grid">${(mins.includes(m) ? mins : [...mins, m].sort((a, b) => a - b)).map((x) => `<button data-m="${x}" class="${x === m ? "on" : ""}">${arNum(Math.floor(x / 10))}${arNum(x % 10)}</button>`).join("")}</div>
        <div class="seg wide tp-ap"><button data-ap="0" class="${pm ? "" : "on"}">صباحاً</button><button data-ap="1" class="${pm ? "on" : ""}">مساءً</button></div>
        <div class="btns"><button class="btn" data-a="no">إلغاء</button><button class="btn primary" data-a="yes">تم</button></div></div>`;
    };
    ov.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (!b) { if (e.target === ov) done(false); return; }
      if (b.dataset.a) return done(b.dataset.a === "yes");
      if (b.dataset.h) h = +b.dataset.h; else if (b.dataset.m) m = +b.dataset.m; else if (b.dataset.ap) pm = b.dataset.ap === "1";
      draw();
    });
    draw();
    document.body.appendChild(ov);
  });
}
export function ask(title: string, text: string, yes: string, o: { danger?: boolean; no?: string } = {}): Promise<boolean> {
  S.askClose?.(false);
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.id = "ask";
    ov.innerHTML = `<div class="ask-card" role="alertdialog" aria-modal="true" aria-labelledby="ask-t"><b id="ask-t">${dg(title)}</b><p>${dg(text)}</p>
      <div class="btns"><button class="btn" data-a="no">${o.no ?? "إلغاء"}</button><button class="btn ${o.danger ? "danger" : "primary"}" data-a="yes">${yes}</button></div></div>`;
    const done = (v: boolean) => { if (S.askClose !== done) return; S.askClose = null; ov.remove(); resolve(v); };
    S.askClose = done;
    ov.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-a]");
      if (b) done(b.dataset.a === "yes"); else if (e.target === ov) done(false);
    });
    document.body.appendChild(ov);
    ov.querySelector<HTMLElement>('[data-a="no"]')!.focus();
  });
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  // ---------- theme ----------
  setLatinDigits(settings.digits === "en");
  addEventListener("error", (e) => errLog(`${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));
  addEventListener("unhandledrejection", (e) => errLog("promise: " + String((e.reason as { message?: string } | undefined)?.message ?? e.reason)));
  // the phone's storage is full even after the old takes were dropped: said once, plainly
  { let told = false; addEventListener("tasmee-save-failed", () => { if (told) return; told = true; setTimeout(() => ask("تعذّر الحفظ", "تخزين الجوال ممتلئ، فآخر ما فعلته لم يُحفظ. أفرغ مساحة من الجوال، ثم احفظ نسخة احتياطية من الإعدادات.", "فهمت", { no: "إغلاق" }), 300); }); }
  new MutationObserver(() => numFields($("sheet-body"))).observe($("sheet-body"), { childList: true, subtree: true });
  applyTheme();
  setTjScheme(settings.tjScheme);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  (window as unknown as { onSystemTheme?: () => void }).onSystemTheme = applyTheme;
  document.addEventListener("visibilitychange", () => { if (!document.hidden && settings.theme === "auto") applyTheme(); });
  // a message sits where the recitation bar is: the bar steps aside while one shows, so the two are never read through each other
  new MutationObserver(() => document.body.classList.toggle("toasting", $("toast").childElementCount > 0)).observe($("toast"), { childList: true });
  document.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest?.("#ask")) return;
    for (const sel of document.querySelectorAll<HTMLSelectElement>("select.sel")) {
      const r = sel.getBoundingClientRect();
      if (r.width && !sel.disabled && sel.parentElement?.contains(e.target as Node) && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { e.preventDefault(); e.stopPropagation(); return pickFrom(sel); }
    }
  }, true);
  $("scrim").onclick = closeSheet;
  $("sheet-x").onclick = closeSheet;
  $("sheet-back").onclick = () => { if (S.sheetStep?.()) return; sheetBack?.(); };
  {
    let y0 = 0, dy = 0, dragging = false;
    const sh = $("sheet");
    sh.addEventListener("touchstart", (e) => {
      const t = e.target as HTMLElement;
      if (!t.closest(".grab, .sheet-head") && $("sheet-body").scrollTop > 0) return;
      if (t.closest("input, select")) return;
      const f = e.touches[0]; if (!f) return;
      y0 = f.clientY; dragging = true; dy = 0;
    }, { passive: true });
    sh.addEventListener("touchmove", (e) => {
      if (!dragging) return;
      const f = e.touches[0]; if (!f) return;
      dy = Math.max(0, f.clientY - y0);
      if (dy > 6) sh.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    sh.addEventListener("touchend", () => {
      if (!dragging) return;
      dragging = false; sh.style.transform = "";
      if (dy > 110) closeSheet();
    });
    // (the phone took the finger for a gesture of its own: until 7.38 the sheet stayed where it had been drawn to, and
    // the next scroll in it dragged it)
    sh.addEventListener("touchcancel", () => { dragging = false; sh.style.transform = ""; });
  }
}
