import { prepareMicrophone, startMicrophone } from "@tilawa/core/web";
import type { Microphone } from "@tilawa/core/web";
import type { CheckerEvent, EngineEvent, TilawaSession } from "@tilawa/core";
import { ENGINE_BASE } from "./data";
import { settings } from "./store";

const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
type Msg = { t: string; [k: string]: any };
const listeners = new Set<(m: Msg) => void>();
worker.onmessage = ({ data }) => listeners.forEach((f) => f(data));
// a crashed worker (e.g. out of memory) must not leave the mic button waiting forever
worker.onerror = (e) => { e.preventDefault(); listeners.forEach((f) => f({ t: "loaderr", msg: "توقف محرك الاستماع بشكل غير متوقع. أغلق التطبيق وافتحه مرة أخرى." })); loadP = null; };
let nextSid = 1;
function waitFor(types: string[], onOther?: (m: Msg) => void, timeoutMs = 0, sid?: number): Promise<Msg> {
  return new Promise((res, rej) => {
    let to = 0;
    const f = (m: Msg) => {
      if (types.includes(m.t) && (sid === undefined || m.sid === undefined || m.sid === sid)) { listeners.delete(f); clearTimeout(to); res(m); }
      else onOther?.(m);
    };
    listeners.add(f);
    if (timeoutMs) to = window.setTimeout(() => { listeners.delete(f); rej(new Error("timeout")); }, timeoutMs);
  });
}

let loadP: Promise<string> | null = null;
let loadedTier = "";
let progressCb: ((f: number) => void) | null = null;
export let activeTier = "";

/**
 * "تلقائي": pick the model for this device. A phone with plenty of memory and cores gets the full (more accurate)
 * model, others the light one; desktops get the full one. If a device later proves too slow for the full model,
 * that is remembered (tasmee.autoTier) and it stays on the light one.
 */
export function autoTier(): "full" | "lite" {
  try { const t = localStorage.getItem("tasmee.autoTier"); if (t === "lite" || t === "full") return t; } catch {}
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency || 4;
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (!mobile) return mem >= 4 ? "full" : "lite";
  return mem >= 8 && cores >= 8 ? "full" : "lite";
}
export function rememberTooSlow() { try { localStorage.setItem("tasmee.autoTier", "lite"); } catch {} }
const wantedTier = () => (settings.tier === "auto" ? autoTier() : settings.tier);

export function loadEngine(onProgress?: (f: number) => void): Promise<string> {
  progressCb = onProgress ?? null;
  if (loadP && loadedTier === wantedTier()) return loadP;
  loadedTier = wantedTier();
  const threads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
  loadP = (async () => {
    const r = waitFor(["ready", "loaderr"], (m) => m.t === "progress" && progressCb?.(m.f), 180000);
    worker.postMessage({ t: "load", base: ENGINE_BASE, tier: loadedTier, threads });
    const m = await r;
    if (m.t === "loaderr") throw new Error(m.msg);
    activeTier = m.tier;
    return m.tier as string;
  })();
  loadP.catch(() => (loadP = null));
  return loadP;
}

export type Passage = { surah: number; fromAyah: number; toAyah: number };

export class Live {
  mic: Microphone | null = null;
  started = Date.now();
  maxLag = 0;
  private off: ((m: Msg) => void) | null = null;
  readonly sid = nextSid++;
  constructor(public passage: Passage | null) {}

  async start(onEvent: (e: EngineEvent) => void, onLevel: (db: number) => void, onProgress: (f: number) => void, onLag?: (ms: number) => void, onCrash?: (msg: string) => void) {
    const prepared = prepareMicrophone(); // inside the tap, for the audio permission
    try {
      await loadEngine(onProgress);
      const policy = { confirm: settings.confirm === "next-word" ? { after: "next-word" } : { after: "delay", ms: 2500 } };
      const started = waitFor(["started", "starterr", "loaderr"], undefined, 15000);
      worker.postMessage({ t: "start", sid: this.sid, passage: this.passage, policy });
      const s = await started;
      if (s.t !== "started") throw new Error(s.msg);
      this.off = (m) => {
        if (m.t === "ev") onEvent(m.e);
        else if (m.t === "lag") { this.maxLag = Math.max(this.maxLag, m.ms); onLag?.(m.ms); }
        else if (m.t === "loaderr") onCrash?.(m.msg ?? ""); // the engine died mid-take: don't leave the mic listening to nothing
      };
      listeners.add(this.off);
      // Capture stays on the UI thread (it needs the AudioContext); the PCM goes straight to the worker.
      const bridge = {
        state: "active",
        pushAudio(pcm: Float32Array) {
          const copy = pcm.slice();
          worker.postMessage({ t: "audio", pcm: copy }, [copy.buffer]);
          return Promise.resolve([]);
        },
        end: () => Promise.resolve([]),
      } as unknown as TilawaSession;
      this.started = Date.now();
      this.mic = await startMicrophone(bridge, { onLevel, prepared });
    } catch (e) {
      prepared.release();
      if (this.off) listeners.delete(this.off);
      worker.postMessage({ t: "abort", sid: this.sid });
      throw e;
    }
  }

  /** Stops the microphone at once; waits a little for the engine to settle the last word, then gives up on the backlog. */
  async stop(): Promise<{ mistakes: CheckerEvent[]; ms: number }> {
    const ms = Date.now() - this.started;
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
