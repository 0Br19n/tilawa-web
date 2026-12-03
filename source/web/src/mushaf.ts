import { TOTAL_PAGES, arNum, ayahAt, isRubStart, isSajda, pageRange, surahs } from "./data";
import { settings } from "./store";
import { family, pageFont, type Layout, type MushafKind } from "./qpc";

/** words the printed mushaf writes as one (بعدما، إلياسين): the glyph at this position stands for two of our words */
const MERGED: Record<string, number> = { "2:181": 3, "8:6": 4, "13:37": 8, "37:130": 3 };

export const wkey = (s: number, a: number, w: number) => `${s}:${a}:${w}`;

type Listener = (p: number) => void;

/** Horizontal, RTL, scroll-snapped pager over the 604 pages; pages render lazily near the viewport. */
export class Mushaf {
  readonly el: HTMLElement;
  private slides: HTMLElement[] = [];
  private rendered = new Set<number>();
  private cur = 1;
  private listeners: Listener[] = [];
  /** word state survives page re-renders */
  readonly marks = new Map<string, string>(); // key → mistake class
  readonly said = new Set<string>();
  readonly hints = new Set<string>(); // words revealed by الفتح
  readonly owed = new Set<string>(); // words the engine says were read past (not yet a confirmed mistake)
  heat: Record<string, number> = {}; // past mistakes per word, 1..5
  private curWord: string | null = null;
  private playingAyah: number | null = null;
  private flashAyah: number | null = null;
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
    host.addEventListener("pointerup", cancel);
    host.addEventListener("pointercancel", cancel);
    host.addEventListener("scroll", cancel, { passive: true });
    host.addEventListener("contextmenu", (e) => e.preventDefault()); // (the phone's own menu on a long press)
    host.addEventListener("click", (e) => {
      if (longDone) { longDone = false; return; }
      const w = (e.target as HTMLElement).closest<HTMLElement>(".w, .am, .qe");
      if (!w) return this.onBlankTap();
      const [s, a, i] = (w.dataset.k ?? "").split(":").map(Number);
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
  refit() { this.rendered.forEach((p) => this.fit(p)); this.go(this.cur, false); }
  get page() { return this.cur; }

  private width() { return this.el.clientWidth || window.innerWidth; }

  private sync() {
    const p = Math.min(TOTAL_PAGES, Math.max(1, Math.round(Math.abs(this.el.scrollLeft) / this.width()) + 1));
    this.ensure(p);
    if (p !== this.cur) {
      this.cur = p;
      this.listeners.forEach((f) => f(p));
    }
  }

  go(p: number, smooth = true) {
    p = Math.min(TOTAL_PAGES, Math.max(1, p));
    this.ensure(p);
    const far = Math.abs(p - this.cur) > 2;
    this.el.scrollTo({ left: -(p - 1) * this.width(), behavior: smooth && !far ? "smooth" : "auto" });
    if (p !== this.cur) {
      this.cur = p;
      this.listeners.forEach((f) => f(p));
    }
  }

  private ensure(p: number) {
    for (let q = p - 2; q <= p + 2; q++) if (q >= 1 && q <= TOTAL_PAGES && !this.rendered.has(q)) this.render(q);
    for (const q of [...this.rendered]) if (Math.abs(q - p) > 4) {
      this.slides[q - 1].innerHTML = "";
      this.rendered.delete(q);
    }
  }

  setHeat(h: Record<string, number>) {
    this.heat = h;
    this.rerenderAll();
  }

  rerenderAll() {
    for (const q of [...this.rendered]) { this.rendered.delete(q); this.render(q); }
  }

  /** switch between our mushaf and a printed one */
  setKind(kind: MushafKind, layout: Layout | null) {
    this.kind = kind;
    this.layout = kind === "app" ? null : layout;
    document.body.classList.toggle("printed", kind !== "app");
    document.body.dataset.mushaf = kind;
    this.rerenderAll();
    this.go(this.cur, false);
  }

  /** `k2`: the second of two words a printed mushaf writes as one glyph; the glyph shows what either of them carries */
  private wordClass(k: string, k2?: string) {
    let c = "w";
    if (this.said.has(k) || (k2 && this.said.has(k2))) c += " said";
    if (this.hints.has(k) || (k2 && this.hints.has(k2))) c += " hint";
    if (this.owed.has(k) || (k2 && this.owed.has(k2))) c += " due";
    const h = Math.max(this.heat[k] ?? 0, k2 ? this.heat[k2] ?? 0 : 0);
    if (h) c += " h" + h;
    const m = this.marks.get(k) ?? (k2 ? this.marks.get(k2) : undefined);
    if (m) c += " m " + m;
    if (k === this.curWord || (k2 && k2 === this.curWord)) c += " cur";
    if (k === this.segEnd || (k2 && k2 === this.segEnd)) c += " seg-end";
    return c;
  }

  private renderPrinted(p: number) {
    const slide = this.slides[p - 1];
    const lines = this.layout!.pages[p - 1];
    const [from, to] = pageRange(p);
    const out: string[] = [];
    out.push(`<div class="page qpc${p <= 2 ? " opening" : ""}"><div class="pg-body"><div class="qlines" style="font-family:'${family(this.kind, p)}'">`);
    let id = from, pos = 1;
    const count = (x: number) => { const a = ayahAt(x); return a.w.length - (MERGED[`${a.s}:${a.a}`] ? 1 : 0); };
    for (const line of lines) {
      if (typeof line === "string") {
        out.push(line === "b"
          ? `<div class="ql qb">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>`
          : `<div class="ql qh"><span>سورة ${surahs[Number(line.slice(1)) - 1].name}</span></div>`);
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
        out.push(`<span class="${ac}" data-id="${id}"><span class="${this.wordClass(k, k2)}" data-k="${k}">${code}</span></span>`);
        pos++;
      }
      out.push(`</div>`);
    }
    if (id !== to + 1) console.warn("mushaf layout out of step on page", p, id, to);
    out.push(`</div><div class="qpc-msg">جارٍ تحميل الصفحة…</div></div><footer class="pg-foot">${arNum(p)}</footer></div>`);
    slide.innerHTML = out.join("");
    this.rendered.add(p);
    const kind = this.kind;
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

  /** printed pages keep their lines: one size that fits the widest line and all 15 lines on the screen */
  private fitPrinted(p: number) {
    const page = this.slides[p - 1].querySelector<HTMLElement>(".page.ready");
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
    if (!H) return requestAnimationFrame(() => this.fitPrinted(p));
    const rows = [...box.querySelectorAll<HTMLElement>(".ql")];
    const opening = page.classList.contains("opening");
    box.style.fontSize = "100px";
    box.style.width = "";
    box.classList.add("measure");
    const nat = rows.map((r) => (r.classList.contains("qh") || r.classList.contains("qb") ? 0 : r.scrollWidth));
    const maxW = Math.max(1, ...nat);
    box.classList.remove("measure");
    const n = opening ? 15 : rows.length;
    const byW = (W * 0.97 * 100) / maxW;
    const fs = wide ? (opening ? Math.min(byW, H / 4) : byW) : Math.min((W * 0.985 * 100) / maxW, H / (n * 1.45));
    const lh = opening ? fs * 1.9 : wide ? fs * 1.75 : H / n;
    body.classList.toggle("scroll", wide);
    if (!wide) body.scrollTop = 0;
    box.style.fontSize = fs + "px";
    box.style.setProperty("--lh", lh + "px");
    const boxW = (maxW * fs) / 100;
    box.style.width = boxW + "px";
    rows.forEach((r, i) => r.classList.toggle("c", opening || (nat[i] > 0 && (nat[i] * fs) / 100 < boxW * 0.8)));
  }

  render(p: number) {
    if (this.kind !== "app" && this.layout) return this.renderPrinted(p);
    const slide = this.slides[p - 1];
    const [from, to] = pageRange(p);
    const out: string[] = [];
    out.push(`<div class="page${p <= 2 ? " opening" : ""}"><div class="pg-body"><div class="txt">`);
    for (let id = from; id <= to; id++) {
      const ay = ayahAt(id);
      if (ay.a === 1) {
        const sm = surahs[ay.s - 1];
        out.push(`</div><div class="sh"><span class="sh-name">سورة ${sm.name}</span><span class="sh-meta">${sm.mk ? "مكية" : "مدنية"} · ${arNum(sm.n)} آية</span></div>`);
        if (ay.s !== 1 && ay.s !== 9) out.push(`<div class="basmala">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ</div>`);
        out.push(`<div class="txt">`);
      }
      if (isRubStart(id) && ay.a !== 1) out.push(`<span class="rub" title="ربع حزب">۞</span> `);
      const cls = ["ay"];
      if (id === this.playingAyah) cls.push("playing");
      if (id === this.flashAyah) cls.push("flash");
      out.push(`<span class="${cls.join(" ")}" data-id="${id}">`);
      ay.w.forEach((w, i) => {
        const k = wkey(ay.s, ay.a, i + 1);
        out.push(`<span class="${this.wordClass(k)}" data-k="${k}">${w}</span> `);
      });
      out.push(`<span class="am${`${ay.s}:${ay.a}:0` === this.segEnd ? " seg-end" : ""}" data-k="${ay.s}:${ay.a}:0"><span>${arNum(ay.a)}</span></span>${isSajda(id) ? '<span class="sajda">۩</span>' : ""}</span> `);
    }
    out.push(`</div></div><footer class="pg-foot">${arNum(p)}</footer></div>`);
    slide.innerHTML = out.join("").replace(/<div class="txt"><\/div>/g, "");
    this.rendered.add(p);
    this.fit(p);
  }

  /** Largest font size at which the page fits without scrolling (the mushaf look), scaled by the user's setting. */
  fit(p: number) {
    if (this.kind !== "app") return this.fitPrinted(p);
    const body = this.slides[p - 1].querySelector<HTMLElement>(".pg-body");
    if (!body) return;
    const H = body.clientHeight;
    if (!H) return requestAnimationFrame(() => this.fit(p));
    const W = body.clientWidth;
    let lo = 14, hi = Math.min(40, W / 11);
    for (let i = 0; i < 7; i++) {
      const mid = (lo + hi) / 2;
      body.style.fontSize = mid + "px";
      if (body.scrollHeight <= H + 1) lo = mid; else hi = mid;
    }
    // enlarged: scale the fitted size, but never past ~6 words a line (short pages already fit big)
    const scaled = settings.fontScale > 1 ? Math.max(lo, Math.min(lo * settings.fontScale, W / 6)) : lo * settings.fontScale;
    body.style.fontSize = scaled + "px";
    body.classList.toggle("scroll", settings.fontScale > 1.01 || body.scrollHeight > H + 1);
  }

  private q(k: string) {
    if (this.kind !== "app") k = this.alias.get(k) ?? k;
    return this.el.querySelector<HTMLElement>(`.w[data-k="${k}"]`);
  }

  setCurrent(k: string | null) {
    if (this.curWord) this.q(this.curWord)?.classList.remove("cur");
    this.curWord = k;
    if (!k) return;
    const el = this.q(k);
    el?.classList.add("cur");
    // keep the word visible on scrollable (enlarged) pages
    if (el && el.closest(".pg-body.scroll")) el.scrollIntoView({ block: "center", behavior: "smooth" });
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

  setSegEnd(k: string | null) {
    if (k === this.segEnd) return;
    const el = (x: string) => this.el.querySelector<HTMLElement>(`[data-k="${(this.kind !== "app" && this.alias.get(x)) || x}"]`);
    if (this.segEnd) el(this.segEnd)?.classList.remove("seg-end");
    this.segEnd = k;
    if (k) el(k)?.classList.add("seg-end");
  }

  /** a word read past and still owed: shown quietly until the engine confirms it or takes it back */
  setOwed(k: string, on: boolean) {
    if (on) this.owed.add(k); else this.owed.delete(k);
    this.q(k)?.classList.toggle("due", on);
  }
  setMark(k: string, cls: string | null) {
    const el = this.q(k);
    const old = this.marks.get(k);
    if (old) el?.classList.remove("m", old);
    if (cls) { this.marks.set(k, cls); el?.classList.add("m", cls); }
    else this.marks.delete(k);
  }

  clearSession() {
    this.said.clear();
    this.hints.clear();
    this.owed.clear();
    this.marks.clear();
    this.curWord = null;
    this.el.querySelectorAll(".said, .m, .cur, .hint, .due").forEach((e) => e.classList.remove("said", "m", "cur", "hint", "due", "wrong_word", "omitted_word", "added_word", "skipped_passage", "manual", "hinted", "moved"));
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
