import { ayahAt, itemAt, surahAt } from "./data";
import { settings } from "./store";

export const RECITERS: [string, string][] = [
  ["Alafasy_128kbps", "مشاري العفاسي"],
  ["Husary_128kbps", "محمود خليل الحصري"],
  ["Minshawy_Murattal_128kbps", "محمد صديق المنشاوي"],
  ["Abdul_Basit_Murattal_192kbps", "عبد الباسط عبد الصمد"],
  ["MaherAlMuaiqly128kbps", "ماهر المعيقلي"],
  ["Abdurrahmaan_As-Sudais_192kbps", "عبد الرحمن السديس"],
  ["Saood_ash-Shuraym_128kbps", "سعود الشريم"],
  ["Yasser_Ad-Dussary_128kbps", "ياسر الدوسري"],
];
/** the whole mushaf of each reciter, in bytes (measured from the source's own archives) */
const RECITER_BYTES: Record<string, number> = {
  Alafasy_128kbps: 1.71e9, Husary_128kbps: 2.47e9, Minshawy_Murattal_128kbps: 1.67e9, Abdul_Basit_Murattal_192kbps: 2.7e9,
  MaherAlMuaiqly128kbps: 1.21e9, "Abdurrahmaan_As-Sudais_192kbps": 1.83e9, "Saood_ash-Shuraym_128kbps": 1.06e9, "Yasser_Ad-Dussary_128kbps": 1.5e9,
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

async function srcFor(id: number) {
  const a = ayahAt(id);
  const url = urlFor(settings.reciter, a.s, a.a);
  try {
    const c = await caches.open(cacheName(settings.reciter));
    const r = await c.match(url);
    if (r) return { src: URL.createObjectURL(await r.blob()), local: true };
  } catch {}
  return { src: url, local: false };
}

/** Plays ayahs from a start id onward, repeating each `settings.repeat` times. Uses downloaded audio when present. */
export class Player {
  private audio = new Audio();
  id = 0;
  private left = 0;
  private stopAt = 0;
  private times = 0; // this play only (0 = the saved setting)
  private blobUrl = "";
  playing = false;
  local = false;
  onAyah: (id: number | null) => void = () => {};
  onState: (playing: boolean, err?: string) => void = () => {};

  constructor() {
    this.audio.crossOrigin = "anonymous";
    this.audio.preload = "auto";
    this.audio.addEventListener("ended", () => this.advance());
    this.audio.addEventListener("error", () => {
      if (!this.playing) return;
      this.stop();
      this.onState(false, "تعذّر تشغيل التلاوة. حمّل السورة للاستماع بلا إنترنت، أو تأكد من الاتصال.");
    });
  }

  /** stopAt: last ayah id to play (0 = keep going) */
  play(id: number, stopAt = 0, times = 0) {
    this.id = id;
    this.stopAt = stopAt;
    this.times = times;
    this.left = times || settings.repeat;
    this.playing = true;
    this.load(id);
  }

  private async load(id: number) {
    const { src, local } = await srcFor(id);
    if (this.id !== id || !this.playing) { if (local) URL.revokeObjectURL(src); return; }
    if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
    this.blobUrl = local ? src : "";
    this.local = local;
    this.audio.src = src;
    this.audio.play().catch(() => {});
    this.onAyah(id);
    this.onState(true);
  }

  private advance() {
    if (!this.playing) return;
    this.left--;
    if (this.left > 0) { this.audio.currentTime = 0; this.audio.play().catch(() => {}); return; }
    if (this.id >= 6236 || (this.stopAt && this.id >= this.stopAt)) return this.stop();
    this.id++;
    this.left = this.times || settings.repeat;
    this.load(this.id);
  }

  toggle() {
    if (!this.id) return;
    if (this.playing) { this.audio.pause(); this.playing = false; this.onState(false); }
    else { this.playing = true; this.audio.play().catch(() => {}); this.onState(true); }
  }
  skip(d: number) { this.play(Math.min(6236, Math.max(1, this.id + d)), this.stopAt, this.times); }
  stop() {
    this.playing = false;
    this.audio.pause();
    this.audio.removeAttribute("src");
    if (this.blobUrl) { URL.revokeObjectURL(this.blobUrl); this.blobUrl = ""; }
    this.id = 0;
    this.onAyah(null);
    this.onState(false);
  }
}
