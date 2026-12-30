import type { PronunciationErrorClass } from "@tilawa/core";
import { prepareMicrophone, startMicrophone } from "@tilawa/core/web";
import { Recorder } from "./rec";
import type { Microphone } from "@tilawa/core/web";
import type { CheckerEvent, EngineEvent, TilawaSession } from "@tilawa/core";
import { ENGINE_BASE } from "./data";
import { isApple } from "./device";
import { settings } from "./store";

type Msg = { t: string; [k: string]: any };
const listeners = new Set<(m: Msg) => void>();
let worker: Worker;
function spawn() {
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const w = worker;
  w.onmessage = ({ data }) => { if (w === worker) listeners.forEach((f) => f(data)); };
  // a crashed worker (e.g. out of memory) must not leave the mic button waiting forever, nor stay broken until the
  // app is closed: tell whoever is waiting, and start a clean one for the next take
  w.onerror = (e) => {
    e.preventDefault();
    if (w !== worker) return;
    w.terminate();
    loadP = null; loadedTier = ""; activeTier = "";
    spawn();
    [...listeners].forEach((f) => f({ t: "loaderr", crash: true, msg: "توقف محرك الاستماع بشكل غير متوقع. اضغط المايكروفون للمحاولة مرة أخرى." }));
  };
}
let nextSid = 1;
/** `sid`: answers about one take or one load carry its number; an answer without a number is for everyone (a crash) */
function waitFor(types: string[], onOther?: (m: Msg) => void, timeoutMs = 0, sid?: number): Promise<Msg> {
  return new Promise((res, rej) => {
    let to = 0;
    const f = (m: Msg) => {
      const mine = sid === undefined || m.sid === undefined || m.sid === sid;
      if (types.includes(m.t) && mine) { listeners.delete(f); clearTimeout(to); res(m); }
      else if (mine) onOther?.(m);
    };
    listeners.add(f);
    if (timeoutMs) to = window.setTimeout(() => { listeners.delete(f); rej(new Error("timeout")); }, timeoutMs);
  });
}

let loadP: Promise<string> | null = null;
let loadedTier = "";
let progressCb: ((f: number) => void) | null = null;
export let activeTier = "";
spawn();

/**
 * "تلقائي": pick the model for this device, the way the engine itself recommends: the light model on phones and
 * tablets (the engine runs on the processor, where the full model is slow and heavy for a phone; their accuracy is
 * almost the same), the full one on computers with enough memory. Whoever wants the full model on a phone can choose
 * it in the settings. A computer that proves too slow for the full model is remembered (tasmee.autoTier).
 */
/** Mistakes in the word itself (a haraka, a dropped shadda, one letter said as another): always checked with the
 *  memorization mistakes, as a teacher would (the owner's decision, 7.12). The rules of tajweed (madd, ghunna,
 *  qalqalah, tafkheem) are added by «التجويد» in the bar below, which asks the engine for every class. */
// («ترك الشدّة» is left to «التجويد»: engine 2.4.0 gave it wrongly on correct recitations, on «وَهُوَ» and on «ٱلنَّاسِ».)
const LAHN_CLASSES = ["short_vowel", "consonant_h_ha", "consonant_ain_hamza", "consonant_sad_sin", "consonant_dad_dal",
  "consonant_ta_ta", "consonant_qaf_kaf", "consonant_dhal_zay", "consonant_tha_sin",
  // (from the engine's 2.5: a long vowel said as another, and three more pairs of letters)
  "long_vowel", "consonant_zha_dhal", "consonant_kha_ha", "consonant_shin_sin"] as const satisfies readonly PronunciationErrorClass[];
export function autoTier(): "full" | "lite" {
  try { if (localStorage.getItem("tasmee.autoTier") === "lite") return "lite"; } catch {}
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { mobile?: boolean } };
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 4) return "lite";
  if (isApple()) return "lite";
  return (nav.userAgentData?.mobile ?? /Android|Mobile/i.test(nav.userAgent)) ? "lite" : "full";
}
export function rememberTooSlow() { try { localStorage.setItem("tasmee.autoTier", "lite"); } catch {} }
/** In the Android app the full model is not shipped: it is used once downloaded (the lite one until then). */
export const fullShell = () => (window as unknown as { Shell?: { fullState?(): string; fullDownload?(): void; fullRemove?(): void } }).Shell?.fullState ? (window as unknown as { Shell: { fullState(): string; fullDownload(): void; fullRemove(): void } }).Shell : null;
/** the Android app: its pages and the engine's files are served from the phone itself */
export const inApp = () => !!(window as unknown as { Shell?: unknown }).Shell;
/** what older versions of the app kept of the models in the browser's cache (a second copy of each): freed once */
export function freeModelCache() {
  if (!inApp() || typeof caches === "undefined") return;
  try { if (localStorage.getItem("tasmee.modelCacheFreed")) return; } catch { return; }
  caches.delete("tilawa-models").then(() => { try { localStorage.setItem("tasmee.modelCacheFreed", "1"); } catch {} }).catch(() => {});
}
export const fullReady = () => { const sh = fullShell(); return !sh || sh.fullState() === "ready"; };
const wantedTier = () => { const t = settings.tier === "auto" ? autoTier() : settings.tier; return t === "full" && !fullReady() ? "lite" : t; };

let loadSeq = 0;
/** «مدقّق الكلمات»: the engine's second look at each finished word (its "word verifier", a 2.3 MB model that came
 *  with 2.5). Off unless the reciter turns it on in «وضع القراءة»: on correct recitation by the masters (المعيقلي،
 *  الحصري، العفاسي) it raised 4 to 7 false mistakes a passage (الغنّة، التفخيم، ترك الشدّة، a letter taken for
 *  another), where the engine without it raised none or one. The owner asked for the switch, and the note beside it. */
let loadedVerifier = false;
function loadTier(tier: string, threads: number): Promise<string> {
  const id = ++loadSeq + 1e6; // (never the number of a take)
  const r = waitFor(["ready", "loaderr"], (m) => m.t === "progress" && progressCb?.(m.f), 180000, id);
  worker.postMessage({ t: "load", sid: id, base: ENGINE_BASE, tier, threads, local: inApp(), verifier: loadedVerifier });
  return r.then((m) => { if (m.t === "loaderr") throw Object.assign(new Error(m.msg), { crash: !!m.crash }); return m.tier as string; });
}
let loadGen = 0;
export function loadEngine(onProgress?: (f: number) => void): Promise<string> {
  progressCb = onProgress ?? null;
  if (loadP && loadedTier === wantedTier() && loadedVerifier === settings.verifier) return loadP;
  const tier = (loadedTier = wantedTier());
  loadedVerifier = settings.verifier;
  const gen = ++loadGen;
  const threads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
  const p = (async () => {
    let got: string;
    try { got = await loadTier(tier, threads); }
    catch (e) {
      // the choice changed while this was loading: whoever was waiting gets the model that was chosen last
      if (gen !== loadGen && loadP) return loadP;
      // "تلقائي" could not get the light model (never downloaded, and no connection now): the full one may be on the device
      if ((e as { crash?: boolean }).crash || settings.tier !== "auto" || tier !== "lite" || !fullReady()) throw e;
      got = await loadTier("full", threads);
    }
    if (gen !== loadGen && loadP) return loadP;
    activeTier = got;
    return got;
  })();
  loadP = p;
  p.catch(() => { if (gen === loadGen) { loadP = null; loadedTier = ""; } });
  return p;
}


export type Passage = { surah: number; fromAyah: number; toAyah: number };

/**
 * (7.34) The microphone opened at the engine's own rate, 16 kHz, where the browser can: it then brings the sound to
 * that rate in its own audio code, off the screen's thread. At the phone's native rate (48 kHz) the engine's library
 * does it in JavaScript on the screen's thread: a windowed sinc of a hundred taps, a sine and a cosine each, for every
 * one of sixteen thousand samples a second, all through a recitation; on a weak phone a good part of what made the
 * page heavy while reciting. Only in Chromium (the Android app's WebView, Chrome): Firefox refuses a microphone in a
 * context of another rate, and Safari has garbled it. If a take at this rate hears a voice and recognises nothing,
 * the next ones go back to the library's own way after three such takes (`mic16Take`).
 */
const MIC16_OFF = "tasmee.mic16off", MIC16_BAD = "tasmee.mic16bad";
/** A take at that rate ended. `deaf`: a voice was heard for a good while and nothing was recognised. Three such takes
 *  in a row turn that rate off (one alone may be a noisy room or a reading that is not the Quran: 7.34 turned it off at
 *  the first, for good, and the page was heavy again from then on); a take that recognised words starts the count anew. */
export function mic16Take(deaf: boolean) {
  try {
    if (!deaf) return void localStorage.removeItem(MIC16_BAD);
    const n = (Number(localStorage.getItem(MIC16_BAD)) || 0) + 1;
    if (n >= 3) { localStorage.setItem(MIC16_OFF, "1"); localStorage.removeItem(MIC16_BAD); } else localStorage.setItem(MIC16_BAD, String(n));
  } catch { /* counted again next time */ }
}
function prepareMic(): ReturnType<typeof prepareMicrophone> {
  let off = false;
  try { off = !!localStorage.getItem(MIC16_OFF); } catch { /* as if never set */ }
  const md = globalThis.navigator?.mediaDevices;
  if (off || !md?.getUserMedia || !/Chrome\/\d+/.test(navigator.userAgent)) return prepareMicrophone();
  let context: AudioContext;
  try { context = new AudioContext({ sampleRate: 16000 }); } catch { return prepareMicrophone(); }
  if (context.sampleRate !== 16000) { void context.close().catch(() => {}); return prepareMicrophone(); }
  void context.resume().catch(() => {});
  // (the same microphone as the library asks for: one channel, the sound as it is)
  const stream = md.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  stream.catch(() => {});
  let released = false;
  return {
    context,
    stream,
    release() {
      if (released) return;
      released = true;
      void stream.then((st) => st.getTracks().forEach((t) => t.stop()), () => {});
      void context.close().catch(() => {});
    },
  };
}

export class Live {
  mic: Microphone | null = null;
  started = Date.now();
  /** when (on the phone's clock) the engine's own clock began: the first sound given to it */
  audioAt = 0;
  /** while the reciter's audio plays (تلقين): the engine hears silence, not the loudspeaker */
  private mute = false;
  /** the engine is given silence (the reciter's voice is playing: التلقين) */
  get muted() { return this.mute; }
  set muted(v: boolean) { this.mute = v; if (v) this.everMuted = true; }
  /** the reciter's voice played in this take: what the microphone heard was not all the reader's */
  everMuted = false;
  /** the take's recording, when recordings are kept */
  rec: Recorder | null = null;
  /** how far behind the voice the engine was, each time it had heard some (ms) */
  lags: number[] = [];
  /** samples given to the engine's thread */
  private sent = 0;
  private off: ((m: Msg) => void) | null = null;
  readonly sid = nextSid++;
  private policy: unknown = null;
  constructor(public passage: Passage | null) {}

  /** (7.67) three seconds of nothing at all from the microphone (not a quiet room: silence to the last bit); told again
   *  every three seconds until it answers true */
  onDeaf: (() => boolean) | null = null;
  private zeros = 0;
  private told = false;
  private hear(pcm: Float32Array, rate: number) {
    this.lastPcm = performance.now();
    for (let i = 0; i < pcm.length; i += 5) if (pcm[i]) { this.zeros = 0; this.told = false; return; }
    this.zeros += pcm.length / rate;
    if (this.told || this.zeros < 3) return;
    this.zeros = 0; this.told = this.onDeaf?.() ?? true;
  }
  /** (7.67) The microphone's sound stops coming altogether (its audio code stopped by the phone after a call, say): asked
   *  to go on, and if it does not in twelve seconds the take ends and says so, and does not stand there deaf. */
  private lastPcm = 0;
  private pcmT: ReturnType<typeof setInterval> | 0 = 0;
  private watchMic(ctx: AudioContext, gone: () => void) {
    this.lastPcm = performance.now();
    let late = 0;
    this.pcmT = setInterval(() => {
      if (document.hidden) { this.lastPcm = performance.now(); return; }
      const gap = performance.now() - this.lastPcm;
      late = gap > 3000 ? late + 1 : 0;
      if (late && late % 2) void ctx.resume().catch(() => {});
      if (gap > 12000 && late > 4) { clearInterval(this.pcmT); gone(); }
    }, 1000);
  }

  /** this take's microphone is at the engine's own rate (see `prepareMic`) */
  native16 = false;
  async start(onEvent: (e: EngineEvent) => void, onLevel: (db: number) => void, onProgress: (f: number) => void, onLag?: (ms: number) => void, onCrash?: (msg: string) => void) {
    const prepared = prepareMic(); // inside the tap, for the audio permission
    this.native16 = prepared.context.sampleRate === 16000;
    try {
      await loadEngine(onProgress);
      const policy = { confirm: settings.confirm === "next-word" ? { after: "next-word" } : { after: "delay", ms: 2500 }, pronunciation: settings.pron ? true : { classes: LAHN_CLASSES } };
      this.policy = policy;
      const started = waitFor(["started", "starterr", "loaderr"], undefined, 15000, this.sid);
      worker.postMessage({ t: "start", sid: this.sid, passage: this.passage, policy });
      const s = await started;
      if (s.t !== "started") throw new Error(s.msg);
      this.off = (m) => {
        if (m.t === "ev") { if (m.sid === undefined || m.sid === this.sid) onEvent(m.e); }
        else if (m.t === "lag") { const ms = this.sent / 16 - m.heard; this.lags.push(ms); if (this.lags.length > 6000) this.lags.splice(0, 3000); onLag?.(ms); }
        else if (m.t === "loaderr") onCrash?.(m.msg ?? ""); // the engine died mid-take: don't leave the mic listening to nothing
      };
      listeners.add(this.off);
      // Capture stays on the UI thread (it needs the AudioContext); the PCM goes straight to the worker.
      const self = this;
      const bridge = {
        state: "active",
        pushAudio(pcm: Float32Array, rate?: number) {
          if (!self.audioAt) self.audioAt = Date.now() - (pcm.length / (rate ?? 16000)) * 1000;
          self.rec?.push(pcm, rate);
          self.hear(pcm, rate ?? 16000);
          const copy = pcm.slice();
          if (self.muted) copy.fill(0);
          self.sent += copy.length;
          worker.postMessage({ t: "audio", pcm: copy }, [copy.buffer]);
          return Promise.resolve([]);
        },
        end: () => Promise.resolve([]),
      } as unknown as TilawaSession;
      this.started = Date.now();
      this.mic = await startMicrophone(bridge, { onLevel, prepared });
      const gone = () => { if (this.off) onCrash?.("انقطع المايك، فتوقفت التلاوة. ما قرأته محفوظ."); };
      for (const t of (await prepared.stream).getAudioTracks()) t.addEventListener("ended", gone);
      this.watchMic(prepared.context, gone);
    } catch (e) {
      prepared.release();
      if (this.off) listeners.delete(this.off);
      worker.postMessage({ t: "abort", sid: this.sid });
      throw e;
    }
  }

  /** (التلقين) The engine begins again at this passage, the microphone and the take as they are: the reader goes back to
   *  the start of a stretch, and the engine does not follow a reading that goes back. */
  async reanchor(passage: Passage | null) {
    if (!this.off) return;
    const done = waitFor(["restarted"], undefined, 6000, this.sid).catch(() => null);
    worker.postMessage({ t: "restart", sid: this.sid, passage, policy: this.policy });
    await done;
  }

  /** Stops the microphone at once; waits a little for the engine to settle the last word, then gives up on the backlog. */
  async stop(): Promise<{ mistakes: CheckerEvent[]; ms: number }> {
    const ms = Date.now() - this.started;
    clearInterval(this.pcmT);
    this.mic?.stop().catch(() => {});
    const ended = waitFor(["ended"], undefined, 3500, this.sid).catch(() => {
      worker.postMessage({ t: "abort", sid: this.sid });
      return waitFor(["ended"], undefined, 2000, this.sid).catch(() => ({ t: "ended", mistakes: [] }) as Msg);
    });
    worker.postMessage({ t: "end", sid: this.sid });
    const r = await ended;
    if (this.off) listeners.delete(this.off);
    return { mistakes: r.mistakes ?? [], ms };
  }
}
