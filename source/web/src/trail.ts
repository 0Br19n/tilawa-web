// The app's own ear for a word or an ayah left out (the trial of 12-30, on the engine's 3.1.0).
//
// The engine follows the reading and is slow to give up the place it expects: an ayah passed over is noticed some four to
// twelve seconds later, a word one to three. Here what the engine hears (its sounds, frame by frame) is laid against the
// text around the place at once: going on as written, a word or a few left out, another ayah begun, words read again, or
// something that is not the text. Each way has its price, and the cheapest wins. A gap is told when the reading fits what
// comes after it clearly better than any way without it: usually a word or so after the reader has gone on.
//
// It is a Viterbi search over the sounds of the words of a few pages: each sound a state and a silence after it.

export type TrailRef = {
  words: readonly { surah: number; ayah: number; word: number; start: number; end: number }[];
  phonemes: string;
  wordForms?: readonly (readonly string[])[];
};
/** words `from`+1 … `to`-1 (indexes of the reference) were passed over; `at` ms, how much better than any other way */
export type Gap = { from: number; to: number; at: number; margin: number; labels: number; /** something was said in place of the words */ other: boolean; pace: number; /** ms of speech just before it in which the engine made out nothing */ deaf: number; /** long enough for the words to have been said in it: not left out, as far as can be told */ unheard: boolean };
/** the reading went back: after word `from`, word `to` was read (again) */
export type Back = { from: number; to: number; at: number };
/** one stretch of the engine's hearing: for each 40 ms frame its five likeliest sounds */
export type Heard = { startFrame: number; nFrames: number; k: number; ids: ArrayLike<number>; probs: ArrayLike<number>; /** for each frame, how surely someone is speaking */ voice?: ArrayLike<number> };

export const P = {
  floor: 7, blankFloor: 3.2, del: 2.6, delEnd: 0.9, cut: 4,
  omit: 3, omitMore: 0.6, ayah: 9, ayahMore: 0.12, any: 12.5,
  backNear: 4.5, backAyah: 7, backAny: 10,
  noiseIn: 4, noise: 1.7,
  margin: 6, labels: 5, few: 3, fewLabels: 5, fewFast: 5, fast: 8, gallop: 12, // (sounds a second)
  deafMin: 800, deaf: 60, // ms of speech unheard for each sound left out, to put it down to the engine
  trust: 3, // words followed before a gap is believed
  idle: 75, // frames of voice with no word gone on to: the place is no longer sure
  behind: 160, ahead: 240,
};
const NEG = -1e9;
const SHORT = new Set(["a", "i", "u"]);

export class Trail {
  private a = 0; private b = 0; // the words in view: [a, b)
  // the chains: one for each way of saying a word
  private tok = new Int16Array(0); private word = new Int32Array(0); private first = new Uint8Array(0); private last = new Uint8Array(0); private delc = new Float32Array(0);
  private T = new Float64Array(0); private B = new Float64Array(0);
  private Tk = new Int32Array(0); private Bk = new Int32Array(0); private Tn = new Int32Array(0); private Bn = new Int32Array(0);
  private G = new Float64Array(0); private Gk = new Int32Array(0); private Gn = new Int32Array(0);
  private via = new Uint8Array(0); // (this word was left through something that is not the text)
  private E = new Float64Array(0); private Ek = new Int32Array(0); private En = new Int32Array(0);
  private I = new Float64Array(0); private Ik = new Int32Array(0); private In = new Int32Array(0);
  private ayahStart = new Uint8Array(0);
  private frame = 0; private on = false;
  private row = new Float64Array(64);
  constructor(private ref: TrailRef, private id: (ch: string) => number, private ns: number) {}
  get active() { return this.on; }
  stop() { this.on = false; }
  /** the reading is at this word now (it has been said, or is being said) */
  anchor(wi: number) { this.build(wi); this.E.fill(NEG); this.G.fill(NEG); this.T.fill(NEG); this.B.fill(NEG); const n = wi - this.a; this.G[n] = 0; this.Gk[n] = 0; this.Gn[n] = 0; this.on = true; this.way = [[wi - 1, this.frame], [wi, this.frame]]; this.here = wi; this.movedVoiced = this.voiced; }
  private build(center: number) {
    const W = this.ref.words, a = Math.max(0, center - P.behind), b = Math.min(W.length, center + P.ahead), n = b - a;
    const tok: number[] = [], word: number[] = [], first: number[] = [], last: number[] = [], delc: number[] = [];
    let prevLast = 0;
    for (let w = a; w < b; w++) {
      const x = W[w]!, forms = this.ref.wordForms?.[w] ?? [this.ref.phonemes.slice(x.start, x.end)];
      const seen = new Set<string>();
      for (const f of forms) {
        const L: number[] = [], C: string[] = [];
        for (const ch of f) { const t = this.id(ch); if (t > 0 && L[L.length - 1] !== t) { L.push(t); C.push(ch); } }
        const key = L.join(); if (!L.length || seen.has(key)) continue; seen.add(key);
        L.forEach((t, i) => {
          tok.push(t); word.push(w - a); first.push(i ? 0 : 1); last.push(i === L.length - 1 ? 1 : 0);
          delc.push(!i && t === prevLast ? 0 : i === L.length - 1 && L.length > 1 && SHORT.has(C[i]!) ? P.delEnd : P.del); // (one sound shared with the word before: said once)
        });
        if (f === forms[0]) prevLast = L[L.length - 1] ?? 0;
      }
    }
    const S = tok.length;
    this.a = a; this.b = b;
    this.tok = Int16Array.from(tok); this.word = Int32Array.from(word); this.first = Uint8Array.from(first); this.last = Uint8Array.from(last); this.delc = Float32Array.from(delc);
    this.T = new Float64Array(S); this.B = new Float64Array(S); this.Tk = new Int32Array(S); this.Bk = new Int32Array(S); this.Tn = new Int32Array(S); this.Bn = new Int32Array(S);
    this.G = new Float64Array(n); this.Gk = new Int32Array(n); this.Gn = new Int32Array(n);
    this.via = new Uint8Array(n); this.E = new Float64Array(n); this.Ek = new Int32Array(n); this.En = new Int32Array(n);
    this.I = new Float64Array(n); this.Ik = new Int32Array(n); this.In = new Int32Array(n);
    this.ayahStart = new Uint8Array(n); for (let w = 0; w < n; w++) this.ayahStart[w] = W[a + w]!.word === 1 ? 1 : 0;
  }
  // a way's mark: 0 none; else (from+1)*2048+to+1, both counted from `a`; a gap when to > from+1, words read again otherwise
  private key(f: number, t: number) { return (f + 1) * 2048 + t + 1; }
  private from(k: number) { return Math.floor(k / 2048) - 1; }
  private to(k: number) { return (k % 2048) - 1; }
  private isGap(k: number) { return k !== 0 && this.to(k) > this.from(k) + 1; }
  // the last minute or so of hearing: a sound began (1), speech with no sound made out (2)
  private nf = 0; private seen = new Uint8Array(2048); private lastTop = 0;
  private top(h: Heard, t: number) { let b = 0, bi = 0; for (let j = 0; j < h.k; j++) if (h.probs[t * h.k + j]! > b) { b = h.probs[t * h.k + j]!; bi = h.ids[t * h.k + j]!; } return bi === this.ns || b < 0.7 ? 0 : bi; }
  private sound(voice: number, top: number) { this.seen[this.nf & 2047] = (top && top !== this.lastTop ? 1 : 0) | (!top && voice > 0.5 ? 2 : 0); this.lastTop = top; this.nf++; if (voice > 0.5) this.voiced++; }
  private deaf(entry: number, skipped: number) {
    let back = (this.nf % 32768) - entry; if (back < 0) back += 32768;
    const w = Math.max(40, Math.min(150, skipped * 5)); let run = 0, best = 0, sounds = 0; // (a few sounds back at most: what was not made out before them is another matter)
    for (let i = back + 1; i < back + w && i < 2040 && i < this.nf && sounds <= 5; i++) { const x = this.seen[(this.nf - i) & 2047]!; if (x === 2) best = Math.max(best, ++run); else run = 0; sounds += x & 1; }
    return best * 40;
  }
  /** `backs`: words read again are told there */
  push(h: Heard, backs: Back[] = []): Gap[] {
    const out: Gap[] = [];
    if (!this.on) { this.frame = h.startFrame + h.nFrames; return out; }
    for (let t = 0; t < h.nFrames; t++) { this.frame = h.startFrame + t; this.step(h, t); if ((t & 3) === 3 || t === h.nFrames - 1) this.look(out, backs); }
    return out;
  }
  private step(h: Heard, t: number) {
    const { row, T, B, Tk, Bk, Tn, Bn, G, Gk, Gn, E, Ek, En, I, Ik, In, tok, word, first, last, delc } = this;
    row.fill(-P.floor);
    let blank = 0;
    for (let j = 0; j < h.k; j++) { const i = h.ids[t * h.k + j]!, p = h.probs[t * h.k + j]!; if (i === 0 || i === this.ns) blank += p; else if (p > 1e-6) row[i] = Math.max(-P.floor, Math.log(p)); }
    const bl = Math.max(-P.blankFloor, Math.log(Math.max(1e-6, Math.min(1, blank)))), noise = -P.noise * (1 - Math.min(1, blank));
    const n = this.b - this.a, S = tok.length, now = (this.nf % 32768) * 1024; // (a way's entry; whether something else was said there; and in the last nine bits how many of its sounds were heard)
    this.sound(h.voice ? h.voice[t]! : 1, this.top(h, t));
    // the ways into each word, from where each word was left a frame ago
    let best1 = NEG, b1 = -1; // the best of the words up to w-2 (a gap ends at w)
    for (let w = 0; w < n; w++) { I[w] = NEG; Ik[w] = 0; In[w] = 0; }
    for (let w = 0; w < n; w++) {
      if (w >= 1 && E[w - 1]! > I[w]!) { I[w] = E[w - 1]!; Ik[w] = Ek[w - 1]!; In[w] = En[w - 1]!; }
      for (let g = 1; g <= 3 && w - 1 - g >= 0; g++) { const f = w - 1 - g, s = E[f]! - P.omit - P.omitMore * (g - 1); if (s > I[w]!) { I[w] = s; Ik[w] = this.key(f, w); In[w] = now | (this.via[f] ? 512 : 0); } }
      if (w >= 2 && E[w - 2]! > best1) { best1 = E[w - 2]!; b1 = w - 2; }
      if (b1 >= 0) { const s = best1 - (this.ayahStart[w] ? P.ayah + P.ayahMore * Math.min(40, (w - b1) / 8) : P.any); if (s > I[w]!) { I[w] = s; Ik[w] = this.key(b1, w); In[w] = now | (this.via[b1] ? 512 : 0); } }
    }
    let best2 = NEG, b2 = -1;
    for (let w = n - 1; w >= 0; w--) {
      if (E[w]! > best2) { best2 = E[w]!; b2 = w; }
      if (b2 >= 0) {
        const d = b2 - w, s = best2 - (d < 25 ? P.backNear : this.ayahStart[w] ? P.backAyah : P.backAny);
        if (s > I[w]!) { I[w] = s; Ik[w] = this.key(b2, w); In[w] = now; }
      }
    }
    for (let w = 0; w < n; w++) { E[w] = NEG; }
    // along each word (last frame's scores are read before they are written: from the end of the chain to its start)
    let ent = NEG, ek = 0, en = 0, pT = NEG, pB = NEG, pTk = 0, pBk = 0, pTn = 0, pBn = 0, pt = 0;
    for (let s = 0; s < S; s++) {
      const w = word[s]!;
      if (first[s]) { ent = I[w]!; ek = Ik[w]!; en = In[w]!; }
      else {
        // from the sound before (said, or said and silence after it), or past it
        const d = ent - delc[s - 1]!;
        let e = d, k = ek, m = en;
        if (pt !== tok[s] && pT > e) { e = pT; k = pTk; m = pTn; }
        if (pB > e) { e = pB; k = pBk; m = pBn; }
        ent = e; ek = k; en = m;
      }
      const oT = T[s]!, oB = B[s]!, oTk = Tk[s]!, oBk = Bk[s]!, oTn = Tn[s]!, oBn = Bn[s]!;
      const em = row[tok[s]!]!;
      if (oT >= ent) { T[s] = oT + em; } else { T[s] = ent + em; Tk[s] = ek; Tn[s] = en + (em > -1.5 ? 1 : 0); }
      if (oT > oB) { B[s] = oT + bl; Bk[s] = oTk; Bn[s] = oTn; } else B[s] = oB + bl;
      // the word's end
      const top = T[s]! > B[s]! ? T[s]! : B[s]!, tk = T[s]! > B[s]! ? Tk[s]! : Bk[s]!, tn = T[s]! > B[s]! ? Tn[s]! : Bn[s]!;
      const c = last[s] ? 0 : P.cut;
      if (top - c > E[w]!) { E[w] = top - c; Ek[w] = tk; En[w] = tn; }
      if (last[s]) { const x = ent - delc[s]! + bl; if (x > E[w]!) { E[w] = x; Ek[w] = ek; En[w] = en; } }
      pT = oT; pB = oB; pTk = oTk; pBk = oBk; pTn = oTn; pBn = oBn; pt = tok[s]!;
    }
    // something that is not the text, said after a word
    for (let w = 0; w < n; w++) {
      const inn = E[w]! - P.noiseIn;
      if (inn > G[w]!) { G[w] = inn; Gk[w] = Ek[w]!; Gn[w] = En[w]!; }
      G[w]! += noise;
      this.via[w] = 0;
      if (G[w]! > E[w]!) { E[w] = G[w]!; Ek[w] = Gk[w]!; En[w] = Gn[w]!; this.via[w] = 1; }
    }
    let m = NEG;
    for (let s = 0; s < S; s++) { if (T[s]! > m) m = T[s]!; if (B[s]! > m) m = B[s]!; }
    for (let w = 0; w < n; w++) if (G[w]! > m) m = G[w]!;
    for (let s = 0; s < S; s++) { T[s]! -= m; B[s]! -= m; }
    for (let w = 0; w < n; w++) { G[w]! -= m; E[w]! -= m; }
  }
  /** where the reading is, and whether it got there over a gap */
  /** the word being read, by the reading that is settled on (-1: none yet) */
  here = -1;
  /** the frame at which it was last heard to go on */
  moved = 0;
  /** the words followed, in order, with the frame of each */
  private way: [number, number][] = [];
  /** was the reading being followed up to this word? (lost, the search finds itself a place anywhere) */
  private followed(f: number) {
    const s = new Set<number>(); let far = 0;
    for (let i = this.way.length - 1; i >= 0 && far < 6; i--) { const w = this.way[i]![0]; if (w <= f && w > f - 9) s.add(w); else far++; }
    return s.size >= P.trust;
  }
  /** is it being followed now: three words one after another, the last of them not long ago */
  get well() {
    const n = this.way.length, [a, b, c] = [this.way[n - 3], this.way[n - 2], this.way[n - 1]];
    return !!a && !!b && !!c && b[0] - a[0] >= 1 && b[0] - a[0] <= 2 && c[0] - b[0] >= 1 && c[0] - b[0] <= 2 && this.voiced - this.movedVoiced < P.idle;
  }
  private voiced = 0; private movedVoiced = 0;
  /** how fast it goes: sounds a second, over the last dozen words followed (0: not known yet) */
  get pace() {
    let n = 0, t = 0;
    for (let i = this.way.length - 1; i > 0 && i > this.way.length - 14; i--) {
      const [w, f] = this.way[i]!, [v, g] = this.way[i - 1]!; if (w !== v + 1 || f - g > 60) continue;
      n += this.ref.words[v]!.end - this.ref.words[v]!.start; t += f - g;
    }
    return n >= 15 && t ? n / (t * 0.04) : 0;
  }
  private look(out: Gap[], backs: Back[]) {
    const { T, B, Tk, Bk, Tn, Bn, G, Gk, Gn, word } = this, S = T.length, n = this.b - this.a;
    let b = NEG, k = 0, w = 0, c = 0, other = false;
    for (let s = 0; s < S; s++) { if (T[s]! > b) { b = T[s]!; k = Tk[s]!; w = word[s]!; c = Tn[s]!; } if (B[s]! > b) { b = B[s]!; k = Bk[s]!; w = word[s]!; c = Bn[s]!; } }
    for (let x = 0; x < n; x++) if (G[x]! > b) { b = G[x]!; k = Gk[x]!; w = x; c = Gn[x]!; other = true; }
    if (!k && !other) this.go(this.a + w);
    if (k && (c & 511) >= Math.min(P.labels, P.fewLabels)) {
      // the best way without it: any whose own gap is not over (most of) the same words
      const f = this.from(k), t = this.to(k), gap = this.isGap(k);
      const like = (q: number) => { if (!q) return false; const g = this.isGap(q); if (g !== gap) return false; if (!g) return Math.abs(this.to(q) - t) <= 3; const lo = Math.max(f, this.from(q)), hi = Math.min(t, this.to(q)); return hi - lo - 1 >= 0.5 * (t - f - 1) && Math.abs(this.to(q) - t) <= 3; };
      let alt = NEG; let lk = -1, lv = false;
      const isLike = (q: number) => { if (q !== lk) { lk = q; lv = like(q); } return lv; };
      for (let s = 0; s < S; s++) { if (T[s]! > alt && !isLike(Tk[s]!)) alt = T[s]!; if (B[s]! > alt && !isLike(Bk[s]!)) alt = B[s]!; }
      for (let x = 0; x < n; x++) if (G[x]! > alt && !isLike(Gk[x]!)) alt = G[x]!;
      const margin = b - alt;
      const few = gap && t - f <= 4;
      // (read fast, the engine misses words that were said: a few left out are told only when it is clear, and at a gallop not at all)
      const pace = few && margin >= P.few ? this.pace : 0;
      if (margin >= (few ? (pace >= P.gallop ? 1e9 : pace >= P.fast ? P.fewFast : P.few) : P.margin) && (c & 511) >= (few ? P.fewLabels : P.labels)) {
        const skipped = this.ref.words[this.a + t]!.start - this.ref.words[this.a + f]!.end;
        const deaf = gap ? this.deaf(c >> 10, skipped) : 0;
        if (gap && this.followed(this.a + f)) out.push({ from: this.a + f, to: this.a + t, at: (this.frame + 1) * 40, margin, other: !!(c & 512), labels: c & 511, pace: this.pace, deaf, unheard: deaf >= Math.max(P.deafMin, P.deaf * skipped) });
        if (!gap) backs.push({ from: this.a + f, to: this.a + t, at: (this.frame + 1) * 40 });
        // settled: from here on this is simply the place
        for (let s = 0; s < S; s++) { if (isLike(Tk[s]!)) Tk[s] = 0; if (isLike(Bk[s]!)) Bk[s] = 0; }
        for (let x = 0; x < n; x++) { if (isLike(Gk[x]!)) Gk[x] = 0; }
        for (let x = 0; x < n; x++) if (isLike(this.Ek[x]!)) this.Ek[x] = 0;
      }
    }
    // near the edge of what is in view: look around the new place
    if (!k && ((w > n - 60 && this.b < this.ref.words.length) || (w < 20 && this.a > 0))) { const h = this.here, way = this.way, mv = this.movedVoiced; this.anchor(this.a + w); this.here = h; this.way = way; this.movedVoiced = mv; }
  }
  private go(w: number) {
    if (w === this.here && this.way.length) return;
    this.here = w; this.moved = this.frame; this.movedVoiced = this.voiced;
    this.way.push([w, this.frame]); if (this.way.length > 60) this.way.shift();
  }
}
