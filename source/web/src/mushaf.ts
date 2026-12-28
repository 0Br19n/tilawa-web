import { TOTAL_PAGES, arNum, quNum, ayahAt, ayahId, itemAt, juzOf, rubOf, madinaText, isRubStart, isSajda, pageOf, pageRange, surahAt, ayahsN } from "./data";
import { settings } from "./store";
import { family, fontHere, pageFont, tjWords, type Layout, type MushafKind } from "./qpc";

/** words the printed mushaf writes as one (بعدما، إلياسين): the glyph at this position stands for two of our words */
const MERGED: Record<string, number> = { "2:181": 3, "8:6": 4, "13:37": 8, "37:130": 3 };

export const wkey = (s: number, a: number, w: number) => `${s}:${a}:${w}`;
/** a word's key back to [surah, ayah, word]: the inverse of wkey (a part that is not there is NaN) */
export const unkey = (k: string): [number, number, number] => { const [s = NaN, a = NaN, w = NaN] = k.split(":").map(Number); return [s, a, w]; };

type Listener = (p: number) => void;

/** Horizontal, RTL, scroll-snapped pager over the 604 pages; pages render lazily near the viewport. */
/** the page's corners: its juz and hizb on one side, its number on the other; each opens a strip to move by it */
export const RUB_AR = ["", "¼", "½", "¾"];
function pageFoot(p: number) {
  const [from] = pageRange(p), r = rubOf(from), q = (r - 1) % 4;
  return `<footer class="pg-foot"><span class="pf-side"><button data-scrub="juz">الجزء ${arNum(juzOf(from))}</button><button data-scrub="rub">${q ? `${RUB_AR[q]} ` : ""}الحزب ${arNum(Math.ceil(r / 4))}</button></span><button class="pf-num" data-scrub="page">${arNum(p)}</button></footer>`;
}
const BASMALA = ["بِسْمِ", "ٱللَّهِ", "ٱلرَّحْمَـٰنِ", "ٱلرَّحِيمِ"].map(madinaText).join(" ");
/** a surah's heading: its name in a plain framed band, where it was revealed and its ayahs either side */
const surahBand = (sm: { name: string; mk: boolean; n: number }, cls: string) =>
  `<div class="${cls}"><span class="sb-side">${sm.mk ? "مكية" : "مدنية"}</span><span class="sb-name">سورة ${sm.name}</span><span class="sb-side">${ayahsN(sm.n)}</span></div>`;

/**
 * A finger on what is being read: nothing scrolls by itself under it, nor for a few seconds after it is lifted from a
 * scroll or a long press; then the view follows the reading again (the owner: holding a word to mark it, the page
 * moved under the finger and another word was marked). A short tap, which only shows or hides the bars, does not hold
 * the follow back (the owner: «أضغط أخفي الشريط، بعدين ما يتحرك معي»). One for every view: the pages, the hidden
 * page, the running text with no mushaf, and a quiz.
 */
export const touchHold = { until: 0, on: () => Date.now() < touchHold.until };
const HOLD_AFTER = 4000, TAP_MS = 350, TAP_PX = 10;
let thDown = 0, thX = 0, thY = 0, thMoved = false, thWired = false, thWas = 0;
export function watchTouch(el: HTMLElement) {
  el.addEventListener("pointerdown", (e) => {
    thDown = Date.now(); thX = e.clientX; thY = e.clientY; thMoved = false;
    if (touchHold.until !== Infinity) thWas = touchHold.until; // (what a short tap gives back: a tap changes nothing)
    touchHold.until = Infinity;
  }, true);
  el.addEventListener("pointermove", (e) => { if (thDown && (Math.abs(e.clientX - thX) > TAP_PX || Math.abs(e.clientY - thY) > TAP_PX)) thMoved = true; }, true);
  el.addEventListener("scroll", () => { if (thDown) thMoved = true; }, { capture: true, passive: true });
  // (the phone takes the finger over once it starts to scroll: a quick flick is over before the page has moved)
  el.addEventListener("pointercancel", () => { if (thDown) thMoved = true; }, true);
  if (thWired) return;
  thWired = true;
  // (a finger that starts scrolling is "cancelled" as a pointer while it is still down: the touch itself says when
  // it is lifted)
  const lift = () => {
    if (!thDown) return;
    const tap = !thMoved && Date.now() - thDown < TAP_MS;
    thDown = 0;
    if (touchHold.until === Infinity) touchHold.until = tap ? thWas : Date.now() + HOLD_AFTER;
  };
  window.addEventListener("pointerup", lift, true);
  const touchLift = (e: TouchEvent) => { if (!e.touches.length) lift(); };
  window.addEventListener("touchend", touchLift, { capture: true, passive: true }); window.addEventListener("touchcancel", touchLift, { capture: true, passive: true });
}
export class Mushaf {
  readonly el: HTMLElement;
  private slides: HTMLElement[] = [];
  /** the slide of page p (all 604 are made at the start) */
  private slide(p: number) { return itemAt(this.slides, p - 1); }
  /** (7.29) the pages that can be shown, in order: a wird's own while the mushaf is locked to it; null: all of them.
   *  The others are taken out of the pager, so a swipe goes from one of the wird's pages to its next. */
  private only: number[] | null = null;
  private idx(p: number) { return this.only ? this.only.indexOf(p) : p - 1; }
  private pageAt(i: number) { return this.only ? this.only[Math.min(this.only.length - 1, Math.max(0, i))] ?? this.cur : Math.min(TOTAL_PAGES, Math.max(1, i + 1)); }
  /** can this page be shown now? */
  shows(p: number) { return !this.only || this.only.includes(p); }
  get locked() { return !!this.only; }
  setOnly(pages: number[] | null) {
    const want = pages && pages.length ? [...new Set(pages)].filter((x) => Number.isInteger(x) && x >= 1 && x <= TOTAL_PAGES).sort((a, b) => a - b) : null;
    if ((want?.join() ?? "") === (this.only?.join() ?? "")) return;
    this.only = want && want.length ? want : null;
    const keep = this.only ? new Set(this.only) : null;
    // (a page out of the pager is not laid out: it is drawn afresh when it comes back)
    for (const q of [...this.rendered]) if (keep && !keep.has(q)) { this.slide(q).innerHTML = ""; this.rendered.delete(q); }
    this.el.replaceChildren(...(this.only ? this.only.map((q) => this.slide(q)) : this.slides));
    // the page in view stays if it is one of them; else the nearest of them
    const was = this.cur;
    const to = this.only ? (keep!.has(was) ? was : this.only.reduce((b, q) => (Math.abs(q - was) < Math.abs(b - was) ? q : b), itemAt(this.only, 0))) : was;
    this.ensure(to);
    this.el.scrollTo({ left: -this.idx(to) * this.width(), behavior: "auto" });
    if (to !== was) { this.cur = to; this.listeners.forEach((f) => f(to)); }
  }
  private rendered = new Set<number>();
  private cur = 1;
  private listeners: Listener[] = [];
  /** word state survives page re-renders */
  readonly marks = new Map<string, string>(); // key → mistake class
  readonly said = new Set<string>();
  readonly hints = new Set<string>(); // words revealed by الفتح
  readonly owed = new Set<string>(); // words the engine says were read past (not yet a confirmed mistake)
  /** the word the reading is stopped at (read from elsewhere than here): shown as the place of a mistake, not revealed */
  stop: string | null = null;
  heat: Record<string, number> = {}; // past mistakes per word, 1..5
  private curWord: string | null = null;
  private playingAyah: number | null = null;
  private flashAyah: number | null = null;
  private part = new Set<string>(); // the words to recite now, coloured
  private segEnd: string | null = null; // last word of today's half page (ورد الحفظ)
  onWordTap: (s: number, a: number, w: number) => void = () => {};
  /** a word held down (about half a second) */
  onWordLong: (s: number, a: number, w: number) => void = () => {};
  /** a tap on the page that is not on a word */
  onBlankTap: () => void = () => {};
  /** which mushaf is drawn: our resizable one, or a printed one (fixed layout from its page fonts) */
  kind: MushafKind = "app";
  private layout: Layout | null = null;
  private alias = new Map<string, string>(); // second word of a merged glyph → the glyph's key
  onMissingFont: (p: number) => void = () => {};
  /** a corner of the page was tapped: move by pages, juz or quarters */
  onScrub: (by: "page" | "juz" | "rub") => void = () => {};

  constructor(host: HTMLElement) {
    this.el = host;
    const frag = document.createDocumentFragment();
    for (let p = 1; p <= TOTAL_PAGES; p++) {
      const s = document.createElement("section");
      s.className = "slide";
      s.dataset.p = String(p);
      frag.append(s);
      this.slides.push(s);
    }
    host.append(frag);
    let t = 0;
    host.addEventListener("scroll", () => {
      cancelAnimationFrame(t);
      t = requestAnimationFrame(() => this.sync());
    }, { passive: true });
    // a long press on a word: its own action, and the click that follows it is not a tap
    let lp = 0, longDone = false, sx = 0, sy = 0;
    const cancel = () => clearTimeout(lp);
    host.addEventListener("pointerdown", (e) => {
      longDone = false; cancel();
      const w = (e.target as HTMLElement).closest<HTMLElement>(".w");
      if (!w) return;
      sx = e.clientX; sy = e.clientY;
      lp = window.setTimeout(() => {
        longDone = true;
        const [s, a, i] = (w.dataset.k ?? "").split(":").map(Number);
        if (s === undefined || a === undefined || i === undefined) return; // (every word has surah:ayah:word)
        navigator.vibrate?.(30);
        // the finger is still down, and what opens under it (the ayah's sheet) has text: the phone would start
        // selecting it. Nothing can be selected until the finger is lifted
        document.body.classList.add("nosel");
        const free = () => {
          window.removeEventListener("pointerup", free, true); window.removeEventListener("pointercancel", free, true); window.removeEventListener("touchend", free, true);
          setTimeout(() => { document.body.classList.remove("nosel"); getSelection()?.removeAllRanges(); }, 350);
        };
        window.addEventListener("pointerup", free, true); window.addEventListener("pointercancel", free, true); window.addEventListener("touchend", free, true);
        setTimeout(free, 4000); // (should the lift never be reported)
        this.onWordLong(s, a, i);
      }, 500);
    });
    host.addEventListener("pointermove", (e) => { if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) cancel(); });
    watchTouch(host);
    host.addEventListener("pointerup", cancel);
    host.addEventListener("pointercancel", cancel);
    host.addEventListener("scroll", cancel, { passive: true });
    host.addEventListener("contextmenu", (e) => e.preventDefault()); // (the phone's own menu on a long press)
    host.addEventListener("click", (e) => {
      if (longDone) { longDone = false; return; }
      const sc = (e.target as HTMLElement).closest<HTMLElement>("[data-scrub]");
      if (sc) return this.onScrub(sc.dataset.scrub as "page" | "juz" | "rub");
      const w = (e.target as HTMLElement).closest<HTMLElement>(".w, .am, .qe");
      if (!w) return this.onBlankTap();
      const [s, a, i] = (w.dataset.k ?? "").split(":").map(Number);
      if (s === undefined || a === undefined) return;
      this.onWordTap(s, a, i || 0); // 0: the ayah-number ring
    });
    // refit once the size has settled, and only when it really changed: a phone fires this again and again while
    // it turns, and when the keyboard opens over a sheet (only the height changes then: the page must not shrink)
    let rz = 0, lw = 0, lh = 0;
    window.addEventListener("resize", () => {
      clearTimeout(rz);
      rz = window.setTimeout(() => {
        const w = this.el.clientWidth, h = this.el.clientHeight;
        const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "");
        if ((w === lw && h === lh) || (typing && w === lw)) return;
        lw = w; lh = h;
        this.rendered.forEach((p) => this.fit(p));
        this.go(this.cur, false);
      }, 120);
    });
  }

  onPage(f: Listener) { this.listeners.push(f); }
  /** the pages' room changed (bars hidden or shown): lay them out again */
  refit() {
    // (7.34) the page in view at once, and the pages beside it one at a time after it has been drawn: all five
    // measured in the tap that hides the bars made that tap slow to answer
    const cur = this.cur;
    if (this.rendered.has(cur)) this.fit(cur);
    this.go(cur, false);
    const rest = [...this.rendered].filter((p) => p !== cur).sort((x, y) => Math.abs(x - cur) - Math.abs(y - cur));
    const step = () => { const p = rest.shift(); if (p === undefined) return; if (this.rendered.has(p)) this.fit(p); setTimeout(step, 0); };
    requestAnimationFrame(() => setTimeout(step, 0));
  }
  get page() { return this.cur; }

  private width() { return this.el.clientWidth || window.innerWidth; }

  private sync() {
    const p = this.pageAt(Math.round(Math.abs(this.el.scrollLeft) / this.width()));
    this.ensure(p);
    if (p !== this.cur) {
      this.cur = p;
      this.listeners.forEach((f) => f(p));
    }
  }

  go(p: number, smooth = true) {
    p = Math.min(TOTAL_PAGES, Math.max(1, p));
    if (!this.shows(p)) return; // (locked to a wird: a page outside it is not gone to)
    this.ensure(p);
    const far = Math.abs(this.idx(p) - this.idx(this.cur)) > 2;
    this.el.scrollTo({ left: -this.idx(p) * this.width(), behavior: smooth && !far ? "smooth" : "auto" });
    if (p !== this.cur) {
      this.cur = p;
      this.listeners.forEach((f) => f(p));
    }
  }

  private ensT = 0;
  /** the page and the ones on either side drawn now; the next ones out drawn (and far ones let go) once the swipe
   *  has settled and the phone is idle: drawing a page in the middle of a swipe made it stutter */
  private ensure(p: number) {
    // (the neighbours are the pages on either side in the pager: with a wird's pages alone, its next and its one before)
    const around = (c: number, n: number) => { const i = this.idx(c), out: number[] = []; if (i < 0) return out; for (let j = i - n; j <= i + n; j++) { if (this.only ? j >= 0 && j < this.only.length : j >= 0 && j < TOTAL_PAGES) out.push(this.pageAt(j)); } return out; };
    // (7.34) nothing drawn yet (the app opening): the page itself first, and its neighbours once it has been shown.
    // Three pages measured before the first one appeared was most of the wait at opening on a slow phone
    if (!this.rendered.size) {
      this.render(p);
      requestAnimationFrame(() => setTimeout(() => { for (const q of around(this.cur, 1)) if (!this.rendered.has(q)) this.render(q); }, 0));
    } else for (const q of around(p, 1)) if (!this.rendered.has(q)) this.render(q);
    clearTimeout(this.ensT);
    this.ensT = window.setTimeout(() => {
      const later = (f: () => void) => ((window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback ?? ((g: () => void) => setTimeout(g, 0)))(f, { timeout: 800 });
      later(() => {
        const at = this.cur;
        for (const q of around(at, 2)) if (!this.rendered.has(q)) this.render(q);
        const near = new Set(around(at, 4));
        for (const q of [...this.rendered]) if (!near.has(q)) {
          this.slide(q).innerHTML = "";
          this.rendered.delete(q);
        }
      });
    }, 300);
  }

  setHeat(h: Record<string, number>) {
    this.heat = h;
    // the colours of the words drawn now, changed in place (drawing every page again made each mistake marked or
    // removed slow on a phone)
    const via = new Map<string, number>();
    for (const [from, to] of this.alias) { const v = h[from]; if (v) via.set(to, Math.max(via.get(to) ?? 0, v)); }
    this.el.querySelectorAll<HTMLElement>(".w[data-k]").forEach((el) => {
      const k = el.dataset.k!, v = Math.max(h[k] ?? 0, via.get(k) ?? 0);
      const c = el.className.replace(/(^|\s)h\d+(?=\s|$)/g, "");
      el.className = v ? `${c} h${v}` : c;
    });
  }

  rerenderAll() {
    for (const q of [...this.rendered]) { this.holdScroll(q); this.rendered.delete(q); this.render(q); } // (held before: render() holds only a page still drawn)
  }

  /** switch between our mushaf and a printed one */
  /** `show`: false at opening, when the page to show is not yet set (page 1 was drawn and measured for nothing) */
  setKind(kind: MushafKind, layout: Layout | null, show = true) {
    this.kind = kind;
    this.layout = layout; // (our own mushaf draws its words with the printed pages' glyphs too)
    document.body.classList.toggle("printed", kind !== "app");
    document.body.dataset.mushaf = kind;
    this.rerenderAll();
    if (show) this.go(this.cur, false);
  }

  /** `k2`: the second of two words a printed mushaf writes as one glyph; the glyph shows what either of them carries */
  private wordClass(k: string, k2?: string) {
    let c = "w";
    if (this.said.has(k) || (k2 && this.said.has(k2))) c += " said";
    if (this.hints.has(k) || (k2 && this.hints.has(k2))) c += " hint";
    if (this.owed.has(k) || (k2 && this.owed.has(k2))) c += " due";
    if (this.stop && (this.stop === k || this.stop === k2)) c += " stop";
    const h = Math.max(this.heat[k] ?? 0, k2 ? this.heat[k2] ?? 0 : 0);
    if (h) c += " h" + h;
    const m = this.marks.get(k) ?? (k2 ? this.marks.get(k2) : undefined);
    if (m) c += " m " + m;
    if (k === this.curWord || (k2 && k2 === this.curWord)) c += " cur";
    if (k === this.segEnd || (k2 && k2 === this.segEnd)) c += " seg-end";
    if (this.part.has(k) || (k2 && this.part.has(k2))) c += " in-part";
    return c;
  }

  private renderPrinted(p: number) {
    const slide = this.slide(p);
    const lines = itemAt(this.layout!.pages, p - 1);
    const [from, to] = pageRange(p);
    const out: string[] = [];
    out.push(`<div class="page qpc${p <= 2 ? " opening" : ""}"><div class="pg-body"><div class="qlines" style="font-family:'${family(this.kind, p)}'">`);
    let id = from, pos = 1;
    const colour = this.kind === "tajweed" ? tjWords(p) : null;
    const count = (x: number) => { const a = ayahAt(x); return a.w.length - (MERGED[`${a.s}:${a.a}`] ? 1 : 0); };
    for (const line of lines) {
      if (typeof line === "string") {
        out.push(line === "b"
          ? `<div class="ql qb">${BASMALA}</div>`
          : surahBand(surahAt(Number(line.slice(1))), "ql qh"));
        continue;
      }
      out.push(`<div class="ql">`);
      for (const code of line) {
        const ay = ayahAt(id);
        const ac = `ay${id === this.playingAyah ? " playing" : ""}${id === this.flashAyah ? " flash" : ""}`;
        if (pos > count(id)) { // the ayah-number glyph
          out.push(`<span class="${ac}" data-id="${id}"><span class="qe${`${ay.s}:${ay.a}:0` === this.segEnd ? " seg-end" : ""}" data-k="${ay.s}:${ay.a}:0">${code}</span></span>`);
          id++; pos = 1;
          continue;
        }
        const m = MERGED[`${ay.s}:${ay.a}`];
        const w = m && pos > m ? pos + 1 : pos;
        const k = wkey(ay.s, ay.a, w);
        const k2 = m && pos === m ? wkey(ay.s, ay.a, m + 1) : undefined;
        if (k2) this.alias.set(k2, k);
        const tj = colour?.(code);
        out.push(`<span class="${ac}" data-id="${id}"><span class="${this.wordClass(k, k2)}${tj?.cls ?? ""}" data-k="${k}">${code}${tj?.over ?? ""}</span></span>`);
        pos++;
      }
      out.push(`</div>`);
    }
    if (id !== to + 1) console.warn("mushaf layout out of step on page", p, id, to);
    out.push(`</div><div class="qpc-msg">جارٍ تحميل الصفحة…</div></div>${pageFoot(p)}</div>`);
    this.holdScroll(p);
    slide.innerHTML = out.join("");
    this.rendered.add(p); this.partEnds(slide);
    const kind = this.kind;
    // (the tajweed mushaf's basmala has its colours too: it is written with the glyphs of al-Fatiha's first ayah)
    const bs = colour ? slide.querySelectorAll<HTMLElement>(".qb") : null;
    if (bs?.length) pageFont(kind, 1).then((fam) => {
      const w = tjWords(1), codes = this.layout!.pages[0]!.find((l) => typeof l !== "string")!.slice(0, 4) as string[];
      const html = codes.map((c) => { const t = w(c); return `<span class="${t.cls.trim()}">${c}${t.over}</span>`; }).join("");
      bs.forEach((b) => { b.style.fontFamily = `'${fam}'`; b.classList.add("own"); b.innerHTML = html; });
    }).catch(() => {});
    pageFont(kind, p).then(() => {
      if (this.kind !== kind || !this.rendered.has(p)) return;
      slide.querySelector(".page")?.classList.add("ready");
      this.fit(p);
    }).catch(() => {
      const msg = slide.querySelector(".qpc-msg");
      if (msg) msg.innerHTML = `هذه الصفحة غير محمّلة على جوالك.<br><button class="btn" data-dl-mushaf>حمّل المصحف</button>`;
      msg?.querySelector("button")?.addEventListener("click", (e) => { e.stopPropagation(); this.onMissingFont(p); });
    });
  }

  private natW = new Map<string, number[]>();
  /** printed pages keep their lines: one size that fits the widest line and all 15 lines on the screen */
  private fitPrinted(p: number) {
    const page = this.slide(p).querySelector<HTMLElement>(".page.ready");
    const body = page?.querySelector<HTMLElement>(".pg-body");
    const box = body?.querySelector<HTMLElement>(".qlines");
    if (!page || !body || !box) return;
    // a wide screen (the phone turned): the page keeps its lines but fills the width, and scrolls down like a
    // printed page held close; recitation keeps the current word in view
    // (the pager's size, not the page's: a page laid out wide is wider than the screen until it is laid out again)
    // Only where the height is a phone's: on a tablet or a computer the whole page fits as it is.
    const wide = this.el.clientWidth > this.el.clientHeight * 1.15 && this.el.clientHeight < 560;
    page.classList.toggle("wide", wide);
    const H = body.clientHeight, W = body.clientWidth;
    if (!H) return void requestAnimationFrame(() => this.fitPrinted(p));
    const rows = [...box.querySelectorAll<HTMLElement>(".ql")];
    const opening = page.classList.contains("opening");
    // (the lines' own widths, measured once a page: they do not change with the room)
    const nk = `${p}|${this.kind}|${rows.length}|${box.textContent?.length ?? 0}`;
    let nat = this.natW.get(nk);
    if (!nat) {
      box.style.fontSize = "100px";
      box.style.width = "";
      box.classList.add("measure");
      nat = rows.map((r) => (r.classList.contains("qh") || r.classList.contains("qb") ? 0 : r.scrollWidth));
      box.classList.remove("measure");
      if (nat.some((x) => x > 0)) { if (this.natW.size > 400) this.natW.clear(); this.natW.set(nk, nat); }
    }
    const maxW = Math.max(1, ...nat);
    const n = opening ? 15 : rows.length;
    const byW = (W * 0.97 * 100) / maxW;
    // (a long, narrow phone turned: the width alone makes three lines a screen, too big to read on; there the size
    // shows some five lines, and the page is narrower than the screen. A squarer phone keeps the full width.)
    const byLines = this.wideLines() ? this.screenH() / (this.wideLines() * 1.75) : Infinity;
    const fs = wide ? (opening ? Math.min(byW, H / 4) : Math.min(byW, byLines)) : Math.min((W * 0.985 * 100) / maxW, H / (n * 1.45));
    const lh = opening ? fs * 1.9 : wide ? fs * 1.75 : H / n;
    body.classList.toggle("scroll", wide);
    if (!wide) body.scrollTop = 0; else this.restoreScroll(p, body);
    box.style.fontSize = fs + "px";
    box.style.setProperty("--lh", lh + "px");
    const boxW = (maxW * fs) / 100;
    box.style.width = boxW + "px";
    rows.forEach((r, i) => { const w = nat[i] ?? 0; r.classList.toggle("c", opening || (w > 0 && (w * fs) / 100 < boxW * 0.8)); }); // (nat: one per row)
  }

  render(p: number) {
    if (this.kind !== "app" && this.layout) return this.renderPrinted(p);
    const slide = this.slide(p);
    const [from, to] = pageRange(p);
    const out: string[] = [];
    // the words as the Madina mushaf writes them (its own page font), when that page's font is on the phone or
    // can be fetched; else the same words in the Complex's plain Hafs font
    const g = this.layout && !this.plainPages.has(p) ? this.pageGlyphs(p) : null;
    const txt = g ? `<div class="txt" style="font-family:'${family("madina", p)}'">` : `<div class="txt">`;
    out.push(`<div class="page${p <= 2 ? " opening" : ""}${g ? " gl" : ""}"><div class="pg-body">${txt}`);
    for (let id = from; id <= to; id++) {
      const ay = ayahAt(id);
      if (ay.a === 1) {
        const sm = surahAt(ay.s);
        out.push(`</div>${surahBand(sm, "sh")}`);
        if (ay.s !== 1 && ay.s !== 9) out.push(`<div class="basmala">${BASMALA}</div>`);
        out.push(txt);
      }
      if (isRubStart(id) && ay.a !== 1) out.push(`<span class="rub" title="ربع حزب">۞</span> `);
      const cls = ["ay"];
      if (id === this.playingAyah) cls.push("playing");
      if (id === this.flashAyah) cls.push("flash");
      out.push(`<span class="${cls.join(" ")}" data-id="${id}">`);
      const m = g ? MERGED[`${ay.s}:${ay.a}`] : 0;
      ay.w.forEach((w, i) => {
        const k = wkey(ay.s, ay.a, i + 1);
        if (!g) { this.alias.delete(k); out.push(`<span class="${this.wordClass(k)}" data-k="${k}">${w}</span> `); return; }
        if (m && i + 1 === m + 1) return; // written with the word before it, as one glyph
        const k2 = m && i + 1 === m ? wkey(ay.s, ay.a, m + 1) : undefined;
        if (k2) this.alias.set(k2, k);
        out.push(`<span class="${this.wordClass(k, k2)}" data-k="${k}">${g.words.get(k) ?? w}</span> `);
      });
      const end = g?.ends.get(id);
      const seg = `${ay.s}:${ay.a}:0` === this.segEnd ? " seg-end" : "";
      out.push(end
        ? `<span class="qe${seg}" data-k="${ay.s}:${ay.a}:0">${end}</span></span> `
        : `<span class="am${seg}" data-k="${ay.s}:${ay.a}:0"><span>${quNum(ay.a)}</span></span>${isSajda(id) ? '<span class="sajda">۩</span>' : ""}</span> `);
    }
    out.push(`</div></div>${pageFoot(p)}</div>`);
    this.holdScroll(p);
    slide.innerHTML = out.join("").replace(/<div class="txt"[^>]*><\/div>/g, "");
    this.rendered.add(p); this.partEnds(slide);
    // (a page in its own font is hidden until the font is there: laid out then, not twice)
    if (!g || this.fontReady(p)) this.fit(p);
    if (!g) { if (this.layout && this.plainPages.has(p)) this.askFont(p); return; }
    // shown once the page's font is there; if it cannot be had (never downloaded, no internet), in the plain font
    const plain = () => { if (this.kind !== "app" || this.plainPages.has(p)) return; this.plainPages.add(p); this.asked.set(p, Date.now()); if (this.rendered.has(p)) { this.holdScroll(p); this.rendered.delete(p); this.render(p); } };
    const late = setTimeout(plain, 4000);
    pageFont("madina", p).then(() => {
      clearTimeout(late);
      if (this.kind !== "app" || !this.rendered.has(p)) return;
      if (this.plainPages.delete(p)) { this.holdScroll(p); this.rendered.delete(p); return this.render(p); } // it came after all
      slide.querySelector(".page")?.classList.add("ready");
      this.fit(p);
    }).catch(() => { clearTimeout(late); plain(); });
  }

  /** pages drawn in the plain font because their Madina font could not be had */
  private plainPages = new Set<number>();
  private glyphMemo = new Map<number, { words: Map<string, string>; ends: Map<number, string> } | null>();
  /** (7.38: asked of the fonts themselves. A list of its own said «ready» of a font since let go, and the page was then
   *  measured in another font, and the wrong size kept) */
  private fontReady(p: number) { return fontHere("madina", p); }
  /** A page shown in the plain font for want of its own asks for it again, unseen, at most once a minute: the internet
   *  may be back, or the pages downloaded (until 7.38 it stayed plain until the app was closed). */
  private asked = new Map<number, number>();
  private askFont(p: number) {
    if (Date.now() - (this.asked.get(p) ?? 0) < 60000) return;
    this.asked.set(p, Date.now());
    pageFont("madina", p).then(() => {
      if (!this.plainPages.delete(p) || this.kind !== "app" || !this.rendered.has(p)) return;
      this.holdScroll(p); this.rendered.delete(p); this.render(p);
    }).catch(() => {});
  }
  /** the Madina pages were downloaded, or the internet is back: asked for now */
  retryFonts() { this.asked.clear(); for (const p of this.plainPages) if (this.rendered.has(p)) this.askFont(p); }
  /**
   * A word as the Madina mushaf writes it (its page's own glyph and font), for text drawn outside the pages (تسميع بلا
   * مصحف). Null when the page's font is not on the phone yet: it is fetched, and `onFont` is told when it is there.
   * `skip`: the second of two words the mushaf writes as one glyph (shown with the first).
   */
  glyphWord(s: number, a: number, w: number, onFont: () => void): { t: string; fam: string; skip?: boolean } | null {
    if (!this.layout) return null;
    const id = ayahId(s, a), p = pageOf(id);
    if (this.plainPages.has(p)) return null;
    if (!this.glyphMemo.has(p)) this.glyphMemo.set(p, this.pageGlyphs(p));
    const g = this.glyphMemo.get(p);
    if (!g) return null;
    if (!this.fontReady(p)) { pageFont("madina", p).then(onFont).catch(() => {}); return null; }
    const m = MERGED[`${s}:${a}`];
    if (m && w === m + 1) return { t: "", fam: family("madina", p), skip: true };
    const t = w === 0 ? g.ends.get(id) : g.words.get(wkey(s, a, w));
    return t ? { t, fam: family("madina", p) } : null;
  }
  /** the printed page's glyph for each word of page p, and for each ayah's end */
  private pageGlyphs(p: number): { words: Map<string, string>; ends: Map<number, string> } | null {
    const lines = itemAt(this.layout!.pages, p - 1);
    const [from, to] = pageRange(p);
    const words = new Map<string, string>(), ends = new Map<number, string>();
    let id = from, pos = 1;
    const count = (x: number) => { const a = ayahAt(x); return a.w.length - (MERGED[`${a.s}:${a.a}`] ? 1 : 0); };
    for (const line of lines) {
      if (typeof line === "string") continue;
      for (const code of line) {
        if (id > to) return null;
        const ay = ayahAt(id);
        if (pos > count(id)) { ends.set(id, code); id++; pos = 1; continue; }
        const m = MERGED[`${ay.s}:${ay.a}`];
        words.set(wkey(ay.s, ay.a, m && pos > m ? pos + 1 : pos), code);
        pos++;
      }
    }
    return id === to + 1 ? { words, ends } : null; // (out of step: the plain font)
  }

  /** a phone turned sideways (not a tablet or a computer): wide, and a phone's height */
  private isWide() { return this.el.clientWidth > this.el.clientHeight * 1.15 && this.el.clientHeight < 560; }
  /** how many lines a sideways screen shows: more on a long narrow phone, none set on a squarer one (full width) */
  private wideLines() { const a = innerWidth / Math.max(1, innerHeight); return a > 2.1 ? 5.5 : a > 1.9 ? 5 : 0; }
  /** the screen's height: the lines are counted on it (the bars come and go over the page) */
  private screenH() { return innerHeight; }
  /** fitted sizes, kept on the phone between openings: a page read before opens without being measured again */
  private fitSize: Map<string, number> = (() => { try { const o = JSON.parse(localStorage.getItem("tasmee.fit") ?? "{}"); return new Map(o.v === __APP_VERSION__ && o.m ? Object.entries(o.m as Record<string, number>).filter(([, x]) => typeof x === "number" && x > 0) : []); } catch { return new Map(); } })();
  private fitSaveT = 0;
  /** the size the last page fitted at, by the room it was fitted in */
  private fitNear = new Map<string, number>();
  private fitAgain = new Set<number>();
  /** Largest font size at which the page fits without scrolling (the mushaf look), scaled by the user's setting. */
  fit(p: number) {
    if (this.kind !== "app") return void this.fitPrinted(p);
    const body = this.slide(p).querySelector<HTMLElement>(".pg-body");
    if (!body) return;
    const H = body.clientHeight;
    if (!H) return void requestAnimationFrame(() => this.fit(p));
    const W = body.clientWidth;
    // the size that fits is found once for a page in a room of this size (seven layouts of the whole page each time
    // were most of the work of turning a page)
    const key = `${p}|${W}|${H}|${body.textContent?.length ?? 0}|${this.plainPages.has(p)}|${this.fontReady(p)}`;
    let lo = this.fitSize.get(key) ?? 0;
    if (!lo) {
      // (7.57, the owner: «كبرت الشاشة والخط ما كبر معها») The page slides to its new place when the bars go, and while
      // it slides its text reaches past its box: measured then, every size but the old one seemed too large, and that
      // answer was kept. Measured standing still.
      body.getAnimations?.({ subtree: true }).forEach((a) => a.finish());
      lo = 14; let hi = Math.min(40, W / 11), n = 7;
      const fits = (x: number) => { body.style.fontSize = x + "px"; return body.scrollHeight <= H + 1; };
      // (7.34) in the mushaf's own glyphs most pages have the same lines, so the size of the page fitted before in this
      // room is tried first:
      // two layouts of the page where there were seven (the heaviest thing at opening and at a first turn)
      const shape = `${W}|${H}|${this.plainPages.has(p)}|${this.fontReady(p)}`, g = this.fitNear.get(shape) ?? 0;
      if (this.fontReady(p) && g > lo && g + .3 < hi) {
        // (the larger first: when it does not fit and the size itself does, the page is left laid out at its size,
        // and nothing more is measured)
        if (fits(g + .3)) lo = g + .3;
        else if (fits(g)) { lo = g; n = 0; }
        else { hi = g; n = 6; }
      }
      for (let i = 0; i < n; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
      this.fitNear.set(shape, lo);
      // (kept only when measured in the fonts the page is shown in: before they are in, the size is a guess)
      if (document.fonts.status === "loaded" && document.fonts.check('16px "Quran"')) {
        if (this.fitSize.size > 1500) this.fitSize.clear();
        this.fitSize.set(key, lo);
        clearTimeout(this.fitSaveT);
        this.fitSaveT = window.setTimeout(() => { try { localStorage.setItem("tasmee.fit", JSON.stringify({ v: __APP_VERSION__, m: Object.fromEntries(this.fitSize) })); } catch { /* full: measured again next time */ } }, 2000);
      } else if (document.fonts.status === "loading" && !this.fitAgain.has(p)) {
        // …and the page is measured again once they are
        this.fitAgain.add(p);
        document.fonts.ready.then(() => setTimeout(() => { this.fitAgain.delete(p); if (this.kind === "app" && this.rendered.has(p)) this.fit(p); }, 50), () => this.fitAgain.delete(p));
      }
    }
    // A phone turned sideways: nobody turns it to see the whole page small. The words are as big as on a printed
    // page held sideways (some five lines a screen), and the page scrolls; reciting keeps the word in view.
    if (this.isWide()) lo = Math.max(lo, Math.min(W / 13, this.screenH() / ((this.wideLines() || 4.5) * 1.95)));
    // enlarged: scale the fitted size, but never past ~6 words a line (short pages already fit big)
    const scaled = settings.fontScale > 1 ? Math.max(lo, Math.min(lo * settings.fontScale, W / 6)) : lo * settings.fontScale;
    body.style.fontSize = scaled + "px";
    body.classList.toggle("scroll", settings.fontScale > 1.01 || this.isWide() || body.scrollHeight > H + 1);
    this.restoreScroll(p, body);
  }
  /** An enlarged page drawn again (a mistake removed, a mark changed) stays where it was scrolled to, not at its top. */
  private keptScroll = new Map<number, { y: number; t: number }>();
  private holdScroll(p: number) {
    const b = this.rendered.has(p) ? this.slide(p).querySelector<HTMLElement>(".pg-body.scroll") : null;
    if (b && b.scrollTop > 0) this.keptScroll.set(p, { y: b.scrollTop, t: Date.now() });
  }
  private restoreScroll(p: number, body: HTMLElement) {
    const k = this.keptScroll.get(p);
    if (!k) return;
    if (Date.now() - k.t > 3000) return void this.keptScroll.delete(p);
    if (body.classList.contains("scroll")) body.scrollTop = k.y;
  }
  /** an enlarged page back to where its reading starts again: its top, or the line of the word `k` (a half of the page,
   *  a part being learnt: the owner, 7.57: «المفروض يرجع للآيات اللي أنا أريد أقرأها») */
  toStart(p: number, k?: string) {
    this.keptScroll.delete(p);
    const b = this.slide(p).querySelector<HTMLElement>(".pg-body.scroll");
    if (!b) return;
    const w = k ? this.q(k) : null;
    let top = 0;
    if (w && b.contains(w)) {
      const r = w.getBoundingClientRect(), y = r.top - b.getBoundingClientRect().top + b.scrollTop;
      if (w !== b.querySelector(".w[data-k]") && y > r.height * 1.5) top = Math.max(0, y - r.height * 0.35); // (the page's first word: its own top, with the surah's name)
    }
    b.scrollTo({ top, behavior: "smooth" });
  }

  /** (7.34) the words found before, by key: a word marked as read was looked for through every page drawn (a few
   *  thousand elements) each time, several times for every word heard. A page drawn again leaves its old elements out
   *  of the document, and they are then looked for anew. */
  private found = new Map<string, HTMLElement>();
  private q(k: string) {
    k = this.alias.get(k) ?? k;
    const hit = this.found.get(k);
    if (hit && hit.isConnected && this.el.contains(hit)) return hit;
    const el = this.el.querySelector<HTMLElement>(`.w[data-k="${k}"]`);
    if (el) { if (this.found.size > 8000) this.found.clear(); this.found.set(k, el); } else this.found.delete(k);
    return el;
  }

  /** (the follow held back by a touch: see `touchHold`) */
  get touchUntil() { return touchHold.until; }
  set touchUntil(v: number) { touchHold.until = v; }
  setCurrent(k: string | null) {
    if (this.curWord) this.q(this.curWord)?.classList.remove("cur");
    this.curWord = k;
    if (!k) return;
    const el = this.q(k);
    el?.classList.add("cur");
    // keep the word visible on scrollable (enlarged) pages
    if (el && !touchHold.on() && el.closest(".pg-body.scroll")) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  markSaid(keys: string[]) {
    for (const k of keys) {
      if (this.said.has(k)) continue;
      this.said.add(k);
      this.q(k)?.classList.add("said");
    }
  }

  markHint(keys: string[]) {
    for (const k of keys) { this.hints.add(k); this.q(k)?.classList.add("hint"); }
  }

  unsay(keys: string[]) {
    for (const k of keys) { this.said.delete(k); this.hints.delete(k); this.q(k)?.classList.remove("said", "hint"); }
  }

  /** the part of the page to recite now (a half page, or a part being learnt): its words are coloured, the rest dimmed */
  setPart(keys: string[] | null) {
    const next = new Set(keys ?? []);
    if (next.size === this.part.size && [...next].every((k) => this.part.has(k))) return;
    this.part = next;
    const shown = new Set([...next].map((k) => this.alias.get(k) || k));
    document.body.classList.toggle("has-part", next.size > 0);
    this.el.querySelectorAll<HTMLElement>(".w[data-k]").forEach((e) => e.classList.toggle("in-part", shown.has(e.dataset.k!)));
    this.partEnds();
    // (what is to be read now is brought into view: on an enlarged page the second half was below the screen)
    const first = keys?.[0];
    if (first) { const [a, b] = unkey(first); this.toStart(pageOf(ayahId(a, b)), first); }
  }
  /** (7.57) the numbers of the ayahs that end in the part to recite are as clear as its words */
  private partEnds(root: ParentNode = this.el) {
    if (!this.part.size && !document.body.classList.contains("has-part")) return;
    root.querySelectorAll<HTMLElement>(".am[data-k], .qe[data-k]").forEach((e) => {
      const [a, b] = unkey(e.dataset.k!), id = a && b ? ayahId(a, b) : 0;
      e.classList.toggle("in-part", !!id && this.part.has(wkey(a, b, ayahAt(id).w.length)));
    });
  }

  setSegEnd(k: string | null) {
    if (k === this.segEnd) return;
    const el = (x: string) => this.el.querySelector<HTMLElement>(`[data-k="${this.alias.get(x) || x}"]`);
    if (this.segEnd) el(this.segEnd)?.classList.remove("seg-end");
    this.segEnd = k;
    if (k) el(k)?.classList.add("seg-end");
  }

  /** a word read past and still owed: shown quietly until the engine confirms it or takes it back */
  setOwed(k: string, on: boolean) {
    if (on) this.owed.add(k); else this.owed.delete(k);
    this.q(k)?.classList.toggle("due", on);
  }
  setStop(k: string | null) {
    if (this.stop) this.q(this.stop)?.classList.remove("stop");
    this.stop = k;
    if (k) this.q(k)?.classList.add("stop");
  }
  setMark(k: string, cls: string | null) {
    const el = this.q(k);
    const old = this.marks.get(k);
    if (old) el?.classList.remove("m", old);
    if (cls) { this.marks.set(k, cls); el?.classList.add("m", cls); }
    else this.marks.delete(k);
  }

  clearSession() {
    const kinds = new Set(this.marks.values()); // (whatever kind of mistake was marked, its colour goes too)
    this.el.querySelectorAll(".m").forEach((e) => kinds.forEach((c) => e.classList.remove(c)));
    this.said.clear();
    this.hints.clear();
    this.owed.clear();
    this.marks.clear();
    this.curWord = null;
    this.stop = null;
    this.el.querySelectorAll(".said, .m, .cur, .hint, .due, .stop").forEach((e) => e.classList.remove("said", "m", "cur", "hint", "due", "stop", "wrong_word", "omitted_word", "added_word", "skipped_passage", "manual", "hinted", "moved"));
  }

  setPlaying(id: number | null) {
    this.el.querySelectorAll(".ay.playing").forEach((e) => e.classList.remove("playing"));
    this.playingAyah = id;
    if (id) this.el.querySelectorAll(`.ay[data-id="${id}"]`).forEach((e) => e.classList.add("playing"));
  }

  flash(id: number) {
    this.flashAyah = id;
    this.el.querySelectorAll<HTMLElement>(`.ay[data-id="${id}"]`).forEach((el) => {
      el.classList.remove("flash");
      void el.offsetWidth;
      el.classList.add("flash");
    });
    setTimeout(() => { if (this.flashAyah === id) this.flashAyah = null; }, 2600);
  }

  /** words of the page in order, for "reveal everything up to here" */
  pageWordKeys(p: number) {
    const [from, to] = pageRange(p);
    const ks: string[] = [];
    for (let id = from; id <= to; id++) {
      const ay = ayahAt(id);
      ay.w.forEach((_, i) => ks.push(wkey(ay.s, ay.a, i + 1)));
    }
    return ks;
  }
}
