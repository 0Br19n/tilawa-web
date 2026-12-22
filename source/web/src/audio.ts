import { ayahAt, itemAt, surahAt } from "./data";
import { settings } from "./store";

export const RECITERS: [string, string][] = [
  ["Alafasy_128kbps", "مشاري العفاسي"],
  ["Husary_128kbps", "محمود خليل الحصري"],
  ["Minshawy_Murattal_128kbps", "محمد صديق المنشاوي (المرتّل)"],
  ["Abdul_Basit_Murattal_192kbps", "عبد الباسط عبد الصمد"],
  ["MaherAlMuaiqly128kbps", "ماهر المعيقلي"],
  ["Abdurrahmaan_As-Sudais_192kbps", "عبد الرحمن السديس"],
  ["Saood_ash-Shuraym_128kbps", "سعود الشريم"],
  ["Yasser_Ad-Dussary_128kbps", "ياسر الدوسري"],
  ["Abu_Bakr_Ash-Shaatree_128kbps", "أبو بكر الشاطري"],
  // (7.30, asked for by the owner. Checked on everyayah 2026-12-21: all 6236 ayahs are there, served like the others)
  ["Muhsin_Al_Qasim_192kbps", "عبد المحسن القاسم"],
];
/** the whole mushaf of each reciter, in bytes (measured from the source's own archives) */
const RECITER_BYTES: Record<string, number> = {
  Alafasy_128kbps: 1.71e9, Husary_128kbps: 2.47e9, Minshawy_Murattal_128kbps: 1.67e9, Abdul_Basit_Murattal_192kbps: 2.7e9,
  MaherAlMuaiqly128kbps: 1.21e9, "Abdurrahmaan_As-Sudais_192kbps": 1.83e9, "Saood_ash-Shuraym_128kbps": 1.06e9, "Yasser_Ad-Dussary_128kbps": 1.5e9, "Abu_Bakr_Ash-Shaatree_128kbps": 1.43e9, Muhsin_Al_Qasim_192kbps: 1.65e9,
};
export const reciterBytes = (id: string) => RECITER_BYTES[id] ?? 1.5e9;
export const reciterName = (id: string) => RECITERS.find(([v]) => v === id)?.[1] ?? id;

const pad = (n: number) => String(n).padStart(3, "0");
const urlFor = (rec: string, s: number, a: number) => `https://everyayah.com/data/${rec}/${pad(s)}${pad(a)}.mp3`;
const cacheName = (rec: string) => `audio-${rec}`;

// ---------- downloads ----------
type DlState = { surahs: number[]; bytes: number };
function dlGet(rec: string): DlState {
  try {
    const s = JSON.parse(localStorage.getItem("tasmee.dl." + rec) ?? "") as DlState;
    if (s && Array.isArray(s.surahs)) return { surahs: s.surahs, bytes: Number(s.bytes) || 0 };
  } catch {}
  return { surahs: [], bytes: 0 };
}
function dlPut(rec: string, s: DlState) { try { localStorage.setItem("tasmee.dl." + rec, JSON.stringify(s)); } catch {} }
export const downloaded = (rec: string) => dlGet(rec);

export interface Job { rec: string; queue: number[]; done: number; total: number; current: number; cancelled: boolean; error?: string }
export let job: Job | null = null;
const jobListeners = new Set<() => void>();
export const onJob = (f: () => void) => { jobListeners.add(f); return () => jobListeners.delete(f); };
const emit = () => jobListeners.forEach((f) => f());

/** Queue surahs of a reciter for offline use (one job at a time; more surahs join the running job). */
export function download(rec: string, list: number[]) {
  const have = new Set(dlGet(rec).surahs);
  const want = list.filter((s) => !have.has(s));
  if (!want.length) return;
  navigator.storage?.persist?.().catch(() => {});
  if (job && job.rec === rec && !job.cancelled) {
    for (const s of want) if (!job.queue.includes(s)) { job.queue.push(s); job.total += surahAt(s).n; }
    emit();
    return;
  }
  if (job) job.cancelled = true;
  job = { rec, queue: [...want], done: 0, total: want.reduce((n, s) => n + surahAt(s).n, 0), current: itemAt(want, 0), cancelled: false };
  run(job);
}
export function cancelDownload() { if (job) { job.cancelled = true; job = null; emit(); } }

async function run(j: Job) {
  const cache = await caches.open(cacheName(j.rec));
  while (j.queue.length && !j.cancelled) {
    const s = itemAt(j.queue, 0);
    j.current = s;
    emit();
    const n = surahAt(s).n;
    let bytes = 0, ok = true;
    let next = 1;
    const worker = async () => {
      while (next <= n && !j.cancelled) {
        const a = next++;
        const url = urlFor(j.rec, s, a);
        let r = await cache.match(url);
        // (already on the phone from a download that was interrupted: it still counts in the surah's size)
        if (r) try { bytes += (await r.blob()).size; } catch {}
        if (!r) {
          for (let tries = 0; tries < 3; tries++) {
            try {
              const res = await fetch(url, { mode: "cors" });
              if (!res.ok) throw new Error(String(res.status));
              const blob = await res.blob();
              bytes += blob.size;
              await cache.put(url, new Response(blob, { headers: { "Content-Type": "audio/mpeg" } }));
              r = res;
              break;
            } catch { await new Promise((z) => setTimeout(z, 800 * (tries + 1))); }
          }
          if (!r) { ok = false; j.cancelled = true; j.error = "انقطع الاتصال أثناء التحميل. تأكد من الإنترنت ثم أكمل التحميل."; }
        }
        j.done++;
        emit();
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (!ok || j.cancelled) break; // keep this surah queued so "أكمل التحميل" retries it
    const st = dlGet(j.rec);
    if (!st.surahs.includes(s)) st.surahs.push(s);
    st.bytes += bytes;
    dlPut(j.rec, st);
    j.queue.shift();
  }
  if (job === j) { if (!j.error) job = null; emit(); }
}

export async function removeDownloads(rec: string) {
  if (job?.rec === rec) cancelDownload();
  await caches.delete(cacheName(rec));
  dlPut(rec, { surahs: [], bytes: 0 });
  emit();
}

/** (7.32) ayahs fetched ahead and held in memory for a while (التلقين: the reciter answers at once, whatever the line) */
const mem = new Map<string, Blob>();
const MEM_MAX = 60, MEM_BYTES = 12e6;
let memBytes = 0;
/** the take ended: what was fetched ahead for it is let go (it stayed in memory until the app was closed) */
export function coolWarm() { mem.clear(); memBytes = 0; }
/** fetches these ayahs' sound ahead of their playing, a few at a time; what is downloaded already is left alone */
export async function warm(ids: number[]) {
  const rec = settings.reciter;
  let c: Cache | null = null;
  try { c = await caches.open(cacheName(rec)); } catch {}
  const todo = [...new Set(ids)].slice(0, MEM_MAX);
  const one = async () => {
    for (let id = todo.shift(); id !== undefined; id = todo.shift()) {
      const a = ayahAt(id), url = urlFor(rec, a.s, a.a);
      if (mem.has(url)) continue;
      try {
        if (c && (await c.match(url))) continue;
        const r = await fetch(url);
        if (!r.ok) continue;
        const blob = await r.blob();
        mem.set(url, blob); memBytes += blob.size;
        while (mem.size > 1 && (mem.size > MEM_MAX || memBytes > MEM_BYTES)) { const k = mem.keys().next().value as string; memBytes -= mem.get(k)?.size ?? 0; mem.delete(k); }
      } catch { /* no connection: the player says so when it comes to it */ }
    }
  };
  await Promise.all([one(), one(), one()]);
}
export async function srcFor(id: number) {
  const a = ayahAt(id);
  const url = urlFor(settings.reciter, a.s, a.a);
  const m = mem.get(url);
  if (m) return { src: URL.createObjectURL(m), local: true };
  try {
    const c = await caches.open(cacheName(settings.reciter));
    const r = await c.match(url);
    if (r) return { src: URL.createObjectURL(await r.blob()), local: true };
  } catch {}
  return { src: url, local: false };
}

/**
 * Plays ayahs from a start id onward, repeating each `settings.repeat` times (or without end: `repInf`); a passage (to `stopAt`) is
 * played `rounds` times over (0: without end). Uses downloaded audio when present.
 */
export class Player {
  private audio = new Audio();
  id = 0;
  private left = 0;
  private stopAt = 0;
  private times = 0; // this play only (0 = the saved setting)
  private from = 0;
  rounds = 1; // the passage, how many times (0 = without end)
  round = 1; // which time this is
  private blobUrl = "";
  /** (7.30) the ayah that comes next, made ready while this one plays, so that no gap is heard between them */
  private pre: { id: number; rec: string; el: HTMLAudioElement; blob: string; local: boolean } | null = null;
  playing = false;
  local = false;
  onAyah: (id: number | null) => void = () => {};
  onState: (playing: boolean, err?: string) => void = () => {};
  /** the place in the ayah moved otherwise than by playing on (it began, began again, or its length became known) */
  onTime: () => void = () => {};

  constructor() { this.wire(this.audio); }
  /** (7.33) The reciter's voice that stands still while it should be playing (a line too weak, the connection lost in
   *  the middle): after twelve seconds the listening ends and says why, instead of looking as if it played. */
  private stillT = 0; private stillN = 0; private stillAt = -1;
  private watch() {
    if (this.stillT) return;
    this.stillN = 0; this.stillAt = -1;
    this.stillT = setInterval(() => {
      if (!this.playing) return this.unwatch();
      const at = this.audio.currentTime || 0;
      this.stillN = at === this.stillAt ? this.stillN + 1 : 0; this.stillAt = at;
      // (paused by the phone itself, a call or another app taking the sound, with the ayah loaded: shown as paused,
      // to be played on by its button; not an error)
      if (this.stillN >= 3 && this.audio.paused && !this.audio.ended && this.audio.readyState >= 2) { this.playing = false; this.unwatch(); this.onState(false); return; }
      if (this.stillN >= 12) {
        this.stop();
        this.onState(false, "توقف صوت القارئ: الاتصال ضعيف أو منقطع. حمّل السورة للاستماع بلا إنترنت.");
      }
    }, 1000);
  }
  private unwatch() { clearInterval(this.stillT); this.stillT = 0; }
  private make() { const el = new Audio(); el.crossOrigin = "anonymous"; el.preload = "auto"; return el; }
  private wire(el: HTMLAudioElement) {
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    el.addEventListener("ended", () => { if (el === this.audio) this.advance(); });
    el.addEventListener("loadedmetadata", () => { if (el === this.audio) this.onTime(); });
    el.addEventListener("error", () => {
      if (el !== this.audio || !this.playing) return;
      this.stop();
      this.onState(false, "تعذّر تشغيل التلاوة. حمّل السورة للاستماع بلا إنترنت، أو تأكد من الاتصال.");
    });
  }
  /** where the playing is in this ayah, and the ayah's length, in seconds (0 while not known) */
  get pos() { return this.audio.currentTime || 0; }
  get dur() { const d = this.audio.duration; return Number.isFinite(d) ? d : 0; }
  /** this ayah's place in the passage and the passage's count of ayahs (1 of 1 when no passage was set) */
  get span(): [number, number] { return this.stopAt ? [this.id - this.from, this.stopAt - this.from + 1] : [0, 1]; }

  /** stopAt: last ayah id to play (0 = keep going) */
  play(id: number, stopAt = 0, times = 0, rounds = 1) {
    this.id = id;
    this.from = id;
    this.stopAt = stopAt;
    this.times = times;
    this.rounds = stopAt ? rounds : 1;
    this.round = 1;
    this.left = this.each();
    this.playing = true;
    this.watch();
    this.load(id);
  }

  private dropPre() {
    const p = this.pre; this.pre = null;
    if (!p) return;
    p.el.removeAttribute("src");
    if (p.blob) URL.revokeObjectURL(p.blob);
  }
  /** the ayah after this one, when this one is on its last time (0: none, or the same ayah again) */
  private nextId() {
    if (this.stopAt && this.id >= this.stopAt) return this.rounds === 0 || this.round < this.rounds ? this.from : 0;
    return this.id >= 6236 ? 0 : this.id + 1;
  }
  private async prepare() {
    const next = this.nextId(), rec = settings.reciter;
    if (!next || next === this.id) return this.dropPre();
    if (this.pre?.id === next && this.pre.rec === rec) return;
    this.dropPre();
    const at = this.id;
    const { src, local } = await srcFor(next);
    if (this.id !== at || !this.playing || this.pre || settings.reciter !== rec) { if (local) URL.revokeObjectURL(src); return; }
    const el = this.make();
    this.wire(el);
    el.src = src; el.load();
    this.pre = { id: next, rec, el, blob: local ? src : "", local };
  }
  private async load(id: number) {
    const p = this.pre;
    if (p && p.id === id && p.rec === settings.reciter) {
      // (made ready while the ayah before it played: it starts at once)
      this.pre = null;
      this.audio.pause(); this.audio.removeAttribute("src");
      if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
      this.audio = p.el; this.blobUrl = p.blob; this.local = p.local;
    } else {
      this.dropPre();
      const { src, local } = await srcFor(id);
      if (this.id !== id) { if (local) URL.revokeObjectURL(src); return; }
      if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = local ? src : "";
      this.local = local;
      this.audio.src = src;
      if (!this.playing) { this.onAyah(id); return; } // (paused meanwhile: this ayah is there to go on with. It was passed over)
    }
    this.audio.play().catch(() => {});
    this.onAyah(id);
    this.onState(true);
    void this.prepare();
  }

  private each() { return this.times || (settings.repInf ? Infinity : settings.repeat); }
  private advance() {
    if (!this.playing) return;
    this.left--;
    if (this.left > 0) { this.audio.currentTime = 0; this.audio.play().catch(() => {}); this.onTime(); return; }
    if (this.stopAt && this.id >= this.stopAt) {
      // the passage once more (its own count, or without end), from its first ayah
      if (this.rounds === 0 || this.round < this.rounds) {
        this.round++; this.id = this.from; this.left = this.each();
        // (a passage of one ayah: the same sound from its start, with nothing to load)
        if (this.stopAt === this.from) { this.audio.currentTime = 0; this.audio.play().catch(() => {}); this.onAyah(this.id); return; }
        return void this.load(this.id);
      }
      return this.stop();
    }
    if (this.id >= 6236) return this.stop();
    this.id++;
    this.left = this.each();
    this.load(this.id);
  }

  toggle() {
    if (!this.id) return;
    if (this.playing) { this.audio.pause(); this.playing = false; this.unwatch(); this.onState(false); }
    else { this.playing = true; this.watch(); this.audio.play().catch(() => {}); this.onState(true); }
  }
  /** the ayah before or after, within the same listening (its passage and its count stay) */
  skip(d: number) {
    const lo = this.stopAt ? this.from : 1, hi = this.stopAt || 6236;
    const id = Math.min(hi, Math.max(lo, this.id + d));
    if (!this.id || id === this.id) return;
    this.id = id; this.left = this.each(); this.playing = true; this.watch(); this.load(id);
  }
  stop() {
    this.playing = false;
    this.unwatch();
    this.dropPre();
    this.audio.pause();
    this.audio.removeAttribute("src");
    if (this.blobUrl) { URL.revokeObjectURL(this.blobUrl); this.blobUrl = ""; }
    this.id = 0;
    this.onAyah(null);
    this.onState(false);
  }
}
