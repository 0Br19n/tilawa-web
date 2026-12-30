// What the engine says of a mistake, turned into what the app is told of it (engine 3.1.0, Tilawa v6; the trial of 12-30).
//
// This engine suspects far more words than the one before it and takes most of it back, so a suspicion alone is nothing
// to stop the reader at (7.50 did, and stopped him for nothing). But it has an acoustic verifier, and asked half a
// second after the suspicion (scripts/early.mjs) that verifier is nearly always right: of 565 mistakes planted in the
// recordings of six reciters it told 76 in a hundred, most within some two seconds, with 9 wrong in 11,270 words read
// right (the old engine: 72, most of them at the ayah's end, and 6 wrong). So here a suspicion goes on to the app marked
// `soft`: words after it wait a moment to be shown, nothing more. It counts once the verifier agrees.
import type { CheckerEvent, EngineEvent } from "@tilawa/core";

export type Vet = { type: "vet"; id: string; keep: boolean; p?: number; llr?: number };
/** `soft`: a suspicion the verifier has not spoken of yet. `kept`: taken back by the engine after the verifier agreed. */
export type AppChecker = CheckerEvent & { soft?: boolean; kept?: boolean; p?: number; llr?: number };
const WORDS = new Set<string>(["wrong_word", "omitted_word", "added_word", "skipped_passage"]);
const OMIT = new Set<string>(["omitted_word", "skipped_passage"]);
const VOWELS = new Set<string>(["short_vowel", "long_vowel"]);
/**
 * A haraka said as another. This engine hears far more of them than the one before it (68 of 99 planted, against 29), and
 * some that are not there: where much of the word was heard otherwise, or the other sound fits hardly better. Told only
 * when neither is so: 46 of the 99, and five told wrongly in two hours of right reading. (Its confidence alone is no
 * guide: asked to be sure, it told one of the 99.)
 */
export const LLR = 8, EDIT = 0.26;
// (7.70) And only one vowel heard in the place of another, as many sounds as the word has. One not heard at all («بالغيب» for
// «بالغيبِ», «يرثن» for «يرثني»), or one too many, was never a mistake of the 46: it was five of the seven told wrongly in the
// recordings, and all three in the app's own trials.
const swapped = (e: { expected?: string; observed?: string }) => e.expected === undefined || e.observed === undefined || e.expected.length === e.observed.length;
export const clearLahn = (e: { errorClass: string; llr?: number; edit?: number; expected?: string; observed?: string }) => !VOWELS.has(e.errorClass) || ((e.llr ?? 0) >= LLR && (e.edit ?? 1) <= EDIT && swapped(e));

/**
 * A word left out stops the reader, so the verifier's word is taken only when nothing in it is weak: how sure the engine
 * was of what it heard, how much better the passage fits without the word, and the verifier's own probability. Without
 * this it stopped five right readings in 255 minutes of the masters'; with it, none, and two in a hundred mistakes fewer
 * are told. (What is not taken here is still marked if the engine confirms it itself, later.)
 */
const sureOmit = (e: { confidence?: number }, v: Vet) => v.p === undefined || ((e.confidence ?? 0) >= 0.85 && (v.llr ?? 0) >= 20 && v.p >= 0.35);

type One = { e: CheckerEvent; vet: "" | "keep" | "no"; end: "" | "confirmed" | "resolved" | "uncertain"; told: boolean };
/** one take's (one session's) mistakes. `atOnce`: «متى يُحسب الخطأ: فوراً» */
export class Gate {
  private all = new Map<string, One>();
  constructor(private atOnce: boolean, private post: (e: EngineEvent | AppChecker) => void) {}
  on(e: EngineEvent | Vet) {
    if (e.type === "vet") return this.vet(e as Vet);
    if (e.type !== "checker") return this.post(e as EngineEvent);
    const c = e as CheckerEvent;
    if (!WORDS.has(c.errorClass)) { if (clearLahn(c)) this.post(c); return; }
    let o = this.all.get(c.id);
    if (c.state === "suspected") {
      if (!o) { this.all.set(c.id, (o = { e: c, vet: "", end: "", told: false })); this.post({ ...c, due: undefined, soft: true } as AppChecker); return; }
      if (o.end) return;
      o.e = c; // (sent again: the reading has gone on past it, «due»)
      if (o.vet === "keep" && !o.told) this.post(c);
      return;
    }
    if (!o) return this.post(c); // (a mistake of the take's first words, found when the place was: it comes confirmed)
    const no = o.vet === "no";
    o.end = c.state;
    if (c.state === "confirmed") { if (!o.told) this.tell(o, c); return; }
    if (no) return; // (the app was told already that it is nothing)
    if (c.state === "resolved") { o.told = false; this.post(o.vet === "keep" ? { ...c, kept: true } as AppChecker : c); return; }
    // The engine is not sure, and the verifier was: a mistake.
    if (o.vet === "keep") { if (!o.told) this.tell(o, c); return; }
    this.post(c);
  }
  private tell(o: One, c: CheckerEvent) { o.told = true; this.post({ ...c, state: "confirmed" }); }
  private vet(v: Vet) {
    const o = this.all.get(v.id);
    if (!o || o.vet) return;
    o.vet = v.keep && (!OMIT.has(o.e.errorClass) || sureOmit(o.e, v)) ? "keep" : "no";
    if (o.vet === "no") { if (!o.end) this.post({ ...o.e, state: "uncertain" }); return; }
    if (o.end === "uncertain") { this.tell(o, o.e); return; } // (it had given up a moment before)
    if (o.end) return;
    this.post({ ...o.e, p: v.p, llr: v.llr } as AppChecker);
    // a word left out stops the follow (the app does it, and counts it); one said wrong is told at once, or, «بمهلة»,
    // when the engine settles it
    if (this.atOnce && !OMIT.has(o.e.errorClass)) this.tell(o, o.e);
  }
  /** the engine's own list at the take's end, without what the app is not told of */
  list(own: readonly CheckerEvent[]): CheckerEvent[] { return own.filter(clearLahn); }
}
