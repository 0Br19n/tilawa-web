// The app's own ear (src/trail.ts) joined to an engine session: started where the engine finds the reader, kept there
// through words left out and ayahs passed over, and told of in the app's words. It lives in the worker, one for each session.
import type { PositionEvent } from "@tilawa/core";
import { Trail, type Back, type Heard, type TrailRef } from "./trail";

type W = { surah: number; ayah: number; word: number };
/** what the engine heard (scripts/early.mjs sends it on), with what is needed to read it */
export type HeardEvent = { type: "heard"; post: Heard; vad: ArrayLike<number>; n20: number; index: TrailRef; ids: ReadonlyMap<string, number> };
/** after `from`, the reading went on with `to`: the words between were left out */
export type GapEvent = { type: "gap"; from: W; to: W; timeMs: number; margin: number; sounds: number; pace: number };
/** after a gap: the reading went back, and has the words left out now; it is at `at` */
export type BackEvent = { type: "back"; to: W; at: W; timeMs: number };
/** the word being read. `well`: words one after another are heard there */
export type PlaceEvent = { type: "ear"; at: W; well: boolean; timeMs: number };
/** the engine made nothing out for a while (a reciter's voice it hears badly at times), long enough for the words between to have been read */
export type UnheardEvent = { type: "unheard"; from: W; to: W; timeMs: number };
export type EarEvent = GapEvent | BackEvent | PlaceEvent | UnheardEvent;

/** how long what was heard is kept, to be gone over again from where the engine found the place */
const KEEP = 300;
/** a word read in the last two minutes was read */
const LONG = 3000, ANEW = 60;
export class Ear {
  private trail: Trail | null = null;
  private kept: Heard[] = [];
  private words: TrailRef["words"] = [];
  private at = new Map<string, number>();
  private lastE = -1; private aside = 0; // words the engine goes through somewhere else
  /** what this reading has gone over: the furthest word, and when each was first read, and last (frames) */
  private far = -1; private read = new Map<number, number>(); private last = new Map<number, number>();
  private owed: { from: number; to: number } | null = null; private wentBack = false; private toldAt = -1;
  constructor(private post: (e: EarEvent) => void) {}
  on(e: { type: string }) {
    if (e.type === "heard") this.hear(e as HeardEvent);
    else if (e.type === "position") this.place(e as unknown as PositionEvent);
  }
  /** a stretch is begun again (a page of the wird, its next time): what was read of it before says nothing of this time */
  fresh() { this.read.clear(); this.last.clear(); this.far = -1; }
  private hear(e: HeardEvent) {
    if (!this.trail) {
      this.words = e.index.words;
      this.words.forEach((w, i) => this.at.set(`${w.surah}:${w.ayah}:${w.word}`, i));
      this.trail = new Trail(e.index, (c) => e.ids.get(c) ?? 0, e.ids.get("§") ?? -1);
    }
    const p = e.post, voice = new Float32Array(p.nFrames).fill(1);
    // (three numbers for each 20 ms: a pause, a recitation, another sound)
    if (e.n20 === p.nFrames * 2) for (let i = 0; i < p.nFrames; i++) voice[i] = Math.max(e.vad[i * 6 + 1] ?? 1, e.vad[i * 6 + 4] ?? 1);
    const h: Heard = { startFrame: p.startFrame, nFrames: p.nFrames, k: p.k, ids: p.ids, probs: p.probs, voice };
    this.kept.push(h);
    while (this.kept.length > 1 && this.kept[0]!.startFrame + this.kept[0]!.nFrames < p.startFrame + p.nFrames - KEEP) this.kept.shift();
    this.go(h);
  }
  private go(h: Heard) {
    const t = this.trail!;
    if (!t.active) return;
    const backs: Back[] = [], gaps = t.push(h, backs);
    for (const b of backs) {
      // (gone back a long way: read anew, and what was read before is no proof any more)
      if (b.from - b.to > ANEW) this.fresh(); else this.far = b.from;
      if (this.owed && b.to <= this.owed.from + 1) this.wentBack = true;
    }
    for (const g of gaps) {
      // Words read already, and the reading gone on from where it had reached: he went back over some of them, no more.
      // (Read before he was last at the word before them: one gone through only since then may be the very one left out.)
      let had = 0, was = -1e9;
      for (let w = g.from; w > g.from - 3 && was < 0; w--) was = this.last.get(w) ?? -1e9;
      for (let w = g.from + 1; w < g.to; w++) { const f = this.read.get(w) ?? -1e9; if (f > g.at / 40 - LONG && f < was) had++; }
      if (had >= 0.7 * (g.to - g.from - 1) && g.to >= this.far) continue; // (a short word can be gone over unseen)
      if (g.unheard) { if (g.to - g.from > 2) this.post({ type: "unheard", from: this.name(g.from), to: this.name(g.to), timeMs: g.at }); continue; }
      // (stopped at a gap: another reading of the same words left out changes nothing)
      this.owed = { from: g.from, to: g.to }; this.wentBack = false;
      this.post({ type: "gap", from: this.name(g.from), to: this.name(g.to), timeMs: g.at, margin: g.margin, sounds: g.labels, pace: g.pace });
    }
    const w = t.here;
    if (w === this.toldAt) return;
    this.toldAt = w; this.last.set(w, h.startFrame); if ((this.read.get(w) ?? -1e9) < h.startFrame - LONG) this.read.set(w, h.startFrame); if (w > this.far) this.far = w;
    this.post({ type: "ear", at: this.name(w), well: t.well, timeMs: h.startFrame * 40 });
    if (this.owed && this.wentBack && w > this.owed.from) {
      this.post({ type: "back", to: this.name(this.owed.from + 1), at: this.name(w), timeMs: h.startFrame * 40 });
      this.owed = null; this.wentBack = false;
    }
  }
  private name(i: number): W { const w = this.words[Math.max(0, Math.min(this.words.length - 1, i))]!; return { surah: w.surah, ayah: w.ayah, word: w.word }; }
  private place(e: PositionEvent) {
    const t = this.trail, o = e.observed[0]?.word;
    if (!t || e.state !== "locked" || !o) return;
    const w = this.at.get(`${o.surah}:${o.ayah}:${o.word}`);
    if (w === undefined || w === this.lastE) return;
    const next = w - this.lastE; this.lastE = w;
    if (!t.active) return this.begin(w, e.timeMs);
    // The engine goes on from word to word in another place, and nothing is being followed here: it is there.
    if (Math.abs(w - t.here) <= 12) { this.aside = 0; return; }
    this.aside = next === 1 || next === 2 ? this.aside + 1 : 0;
    if (this.aside >= 2 && !t.well) { this.aside = 0; this.begin(w, e.timeMs); }
  }
  private begin(w: number, ms: number | undefined) {
    const t = this.trail!; t.anchor(w); this.far = w; this.owed = null; this.wentBack = false;
    const from = Math.round((ms ?? 0) / 40);
    for (const h of this.kept) if (h.startFrame + h.nFrames > from) {
      const s = Math.max(0, from - h.startFrame), k = h.k;
      if (ms === undefined && h !== this.kept[this.kept.length - 1]) continue;
      this.go(s ? { startFrame: h.startFrame + s, nFrames: h.nFrames - s, k, ids: Array.prototype.slice.call(h.ids, s * k), probs: Array.prototype.slice.call(h.probs, s * k), voice: Array.prototype.slice.call(h.voice!, s) } : h);
    }
  }
}
