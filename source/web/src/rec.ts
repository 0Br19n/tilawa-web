/** Recordings of takes, kept on the device to share (with a teacher, say). Only when «احفظ تسجيل تلاوتي» is on. */
const DB = "tasmee-rec", STORE = "takes", KEEP = 30;

/**
 * collects the microphone's samples of one take.
 * (7.44, the review's suggestion, the owner: «سو كل الاقتراحات») The recording was kept as WAV: 1.9 MB a minute, 58 MB
 * for half an hour, all of it in memory while reciting. It is made an MP3 now as it comes (32 kbps: a quarter of a
 * megabyte a minute), in a worker, so the reciting is not slowed and nothing but the MP3 is held. MP3 and not Opus:
 * it is sent to a teacher, and MP3 plays on every phone and in every chat app. Where the worker does not start (an
 * old browser), or the microphone's rate is not one MP3 has, it is WAV as before.
 */
const MP3_RATES = [8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000];
export class Recorder {
  private parts: Int16Array[] = [];
  private n = 0;
  rate = 16000;
  private w: Worker | null = null;
  private ready = false;
  private asked = false;
  /** the longest recording kept of one take (a longer one would not fit in a phone's memory, nor be sent) */
  static readonly MAX_MIN = 30;
  push(pcm: Float32Array, rate?: number) {
    if (rate) this.rate = rate;
    if (this.n >= Recorder.MAX_MIN * 60 * this.rate) return;
    const out = new Int16Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) { const v = Math.max(-1, Math.min(1, pcm[i]!)); out[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
    this.n += out.length;
    if (!this.asked) this.start();
    if (this.ready && this.w) this.w.postMessage({ pcm: out }, [out.buffer]);
    else this.parts.push(out);
  }
  private start() {
    this.asked = true;
    if (!MP3_RATES.includes(this.rate) || typeof Worker !== "function") return;
    try {
      const w = new Worker(new URL("./recworker.ts", import.meta.url), { type: "module" });
      this.w = w;
      w.onmessage = (m: MessageEvent<{ ready?: boolean; mp3?: Blob }>) => {
        if (m.data.ready && !this.ready && this.w === w) {
          // (what came before it was ready goes to it first, in its order)
          for (const p of this.parts) w.postMessage({ pcm: p }, [p.buffer]);
          this.parts = []; this.ready = true;
        } else if (m.data.mp3) this.got?.(m.data.mp3);
      };
      w.onerror = () => { if (!this.ready) { this.w = null; w.terminate(); } else this.got?.(undefined); };
      w.postMessage({ rate: this.rate });
    } catch { this.w = null; }
  }
  private got: ((b: Blob | undefined) => void) | null = null;
  get seconds() { return this.n / this.rate; }
  /** the take's recording as a file: an MP3, or a WAV where the MP3 could not be made */
  file(): Promise<Blob | undefined> {
    const w = this.w;
    if (!w || !this.ready) { this.close(); return Promise.resolve(this.wav()); }
    return new Promise((res) => {
      const t = setTimeout(() => done(undefined), 8000);
      const done = (b: Blob | undefined) => { clearTimeout(t); this.got = null; this.close(); res(b); };
      this.got = done;
      w.postMessage({ end: true });
    });
  }
  /** the take is not kept: the worker is let go */
  close() { this.w?.terminate(); this.w = null; this.ready = false; }
  /** a WAV file of it: plays everywhere it is sent */
  wav(): Blob {
    const h = new DataView(new ArrayBuffer(44)), len = this.parts.reduce((n, p) => n + p.length, 0) * 2;
    const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) h.setUint8(o + i, s.charCodeAt(i)); };
    str(0, "RIFF"); h.setUint32(4, 36 + len, true); str(8, "WAVE"); str(12, "fmt "); h.setUint32(16, 16, true);
    h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, this.rate, true); h.setUint32(28, this.rate * 2, true);
    h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, "data"); h.setUint32(40, len, true);
    return new Blob([h.buffer, ...this.parts.map((p) => p.buffer as ArrayBuffer)], { type: "audio/wav" });
  }
}

function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((res, rej) => { const q = f(d.transaction(STORE, mode).objectStore(STORE)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
/** kept under the take's start time; only the last KEEP recordings stay */
/** where each ayah is in a recording: ayah id → [from, to] in ms of the take's audio */
export type RecTimes = Record<number, [number, number]>;
type Kept = Blob | { blob: Blob; times?: RecTimes };
export async function saveRec(start: number, file: Blob | Promise<Blob | undefined>, times?: RecTimes) {
  try {
    const blob = await file;
    if (!blob) return;
    await tx("readwrite", (s) => s.put(times && Object.keys(times).length ? { blob, times } : blob, start));
    const keys = (await tx("readonly", (s) => s.getAllKeys())) as number[];
    for (const k of keys.sort((a, b) => a - b).slice(0, Math.max(0, keys.length - KEEP))) await tx("readwrite", (s) => s.delete(k));
  } catch { /* no room, or no IndexedDB: the take is kept without its recording */ }
}
const keptOf = (start: number) => tx<Kept | undefined>("readonly", (s) => s.get(start)).catch(() => undefined);
export const getRec = async (start: number) => { const v = await keptOf(start); return v instanceof Blob || !v ? v : v.blob; };
/** a recording with where its ayahs are (older recordings have no times) */
export async function getRecWithTimes(start: number): Promise<{ blob: Blob; times: RecTimes } | undefined> {
  const v = await keptOf(start);
  if (!v) return undefined;
  return v instanceof Blob ? { blob: v, times: {} } : { blob: v.blob, times: v.times ?? {} };
}
export const delRec = (start: number) => tx("readwrite", (s) => s.delete(start)).catch(() => {});
export async function recKeys(): Promise<Set<number>> {
  try { return new Set((await tx("readonly", (s) => s.getAllKeys())) as number[]); } catch { return new Set(); }
}
export const clearRecs = () => tx("readwrite", (s) => s.clear()).catch(() => {});

/** (7.38) A take was taken out of the log: its recording goes too, once «تراجع» cannot bring the take back. (Until then
 *  the voice stayed on the phone with no way to it.) `gone`: is the take still out of the log? */
export function dropRecLater(start: number, gone: () => boolean, after = 9000) { setTimeout(() => { if (gone()) void delRec(start); }, after); }
