import { isFull, FULL_MSG } from "./full";
import { ayahAt, itemAt, surahAt } from "./data";
import { isApple } from "./device";
import { askSound } from "./sound";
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
/** (7.55, the owner: «اسم القارئ يدخل في الكلام، حتى السماع») The bars have little room: «محمد صديق المنشاوي (المرتّل)» → «المنشاوي» */
export const shortName = (id: string) => { const n = reciterName(id); return /^عبد الباسط/.test(n) ? "عبد الباسط" : n.replace(/ \(.*\)$/, "").split(" ").pop() ?? n; };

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
  // (review 12-24: another reciter's download in the middle of this one ended it for good, without a word. It waits
  // now, and goes on by itself when the new one is done)
  if (job && !job.cancelled && !job.error && job.queue.length) held.push({ rec: job.rec, list: [...job.queue] });
  if (job) job.cancelled = true;
  job = { rec, queue: [...want], done: 0, total: want.reduce((n, s) => n + surahAt(s).n, 0), current: itemAt(want, 0), cancelled: false };
  run(job);
}
const held: { rec: string; list: number[] }[] = [];
export function cancelDownload() { held.length = 0; if (job) { job.cancelled = true; job = null; emit(); } }


async function run(j: Job) {
  const cache = await caches.open(cacheName(j.rec));
  while (j.queue.length && !j.cancelled) {
    const s = itemAt(j.queue, 0);
    j.current = s;
    emit();
    const n = surahAt(s).n;
    let bytes = 0, ok = true, noRoom = false;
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
            } catch (e) { if (isFull(e)) { noRoom = true; break; } await new Promise((z) => setTimeout(z, 800 * (tries + 1))); }
          }
          if (!r) { ok = false; j.cancelled = true; j.error = noRoom ? FULL_MSG : "انقطع الاتصال أثناء التحميل. تأكد من الإنترنت ثم أكمل التحميل."; }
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
  if (job === j) {
    if (!j.error) job = null;
    emit();
    const h = j.error ? undefined : held.pop();
    if (h) download(h.rec, h.list);
  }
}

export async function removeDownloads(rec: string) {
  for (let i = held.length - 1; i >= 0; i--) if (held[i]!.rec === rec) held.splice(i, 1);
  if (job?.rec === rec) { const rest = held.splice(0); cancelDownload(); const h = rest.pop(); held.push(...rest); if (h) download(h.rec, h.list); }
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
/**
 * (7.40, the owner: «في الآيات القصيرة يبين مثل تقطيع») Each ayah's file has silence at its two ends, cut where the
 * reciter breathed: with مشاري العفاسي a quarter of a second to a whole second after the ayah, with الحصري near two
 * seconds between two ayahs. Heard one after the other, that is a break at every ayah. The silence is measured once
 * for each ayah, and the playing leaves the ayah a short breath after its last sound and enters the next just before
 * its first.
 */
const trims = new Map<string, { lead: number; trail: number }>();
const LEAD_KEEP = 0.08, TAIL_KEEP = 0.32;
const tkey = (id: number) => `${settings.reciter}:${id}`;
/** seconds to leave out at the ayah's start, and at its end */
export const cutOf = (id: number) => { const t = trims.get(tkey(id)); return t ? { lead: Math.max(0, t.lead - LEAD_KEEP), tail: Math.max(0, t.trail - TAIL_KEEP) } : { lead: 0, tail: 0 }; };
function edges(x: Float32Array, sr: number) {
  const W = Math.max(1, Math.round(sr / 100)), r: number[] = [];
  let pk = 0;
  for (let i = 0; i + W <= x.length; i += W) { let s = 0; for (let j = i; j < i + W; j++) s += (x[j] ?? 0) ** 2; const v = Math.sqrt(s / W); r.push(v); if (v > pk) pk = v; }
  const thr = Math.max(0.004, pk * 0.03);
  let a = 0, b = r.length - 1;
  while (a < r.length && (r[a] ?? 0) <= thr) a++;
  while (b > a && (r[b] ?? 0) <= thr) b--;
  return a >= r.length ? { lead: 0, trail: 0 } : { lead: a / 100, trail: (r.length - 1 - b) / 100 };
}
type Dec = { decodeAudioData(b: ArrayBuffer): Promise<AudioBuffer> };
let dec: Dec | null | undefined;
async function measure(key: string, blob: Blob) {
  if (trims.has(key)) return;
  try {
    if (dec === undefined) { const C = (globalThis as unknown as { OfflineAudioContext?: new (c: number, n: number, r: number) => Dec }).OfflineAudioContext; dec = C ? new C(1, 1, 16000) : null; }
    if (!dec) return;
    const d = dec, ends = async (b: Blob) => { const a = await d.decodeAudioData(await b.arrayBuffer()); return edges(a.getChannelData(0), a.sampleRate); };
    // (a long ayah: its two ends only; an mp3 can be read from its middle)
    const PART = 160e3;
    const t = blob.size <= 700e3 ? await ends(blob) : { lead: (await ends(blob.slice(0, PART))).lead, trail: (await ends(blob.slice(blob.size - PART))).trail };
    if (trims.size > 600) trims.delete(trims.keys().next().value as string);
    trims.set(key, t);
  } catch { /* played as it is */ }
}
/** `whole`: fetched whole before it plays (the ayah made ready ahead), so that its silence is known and it starts at once */
export async function srcFor(id: number, whole = false) {
  const a = ayahAt(id), key = tkey(id);
  const url = urlFor(settings.reciter, a.s, a.a);
  const m = mem.get(url);
  if (m) { await measure(key, m); return { src: URL.createObjectURL(m), local: true }; }
  try {
    const c = await caches.open(cacheName(settings.reciter));
    const r = await c.match(url);
    if (r) { const b = await r.blob(); await measure(key, b); return { src: URL.createObjectURL(b), local: true }; }
  } catch {}
  if (whole) {
    try { const r = await fetch(url); if (r.ok) { const b = await r.blob(); await measure(key, b); return { src: URL.createObjectURL(b), local: false }; } } catch { /* as before: the address itself */ }
  } else {
    // (the one to play now: whole too when it comes within a moment, as a short ayah does; a long one on a slow line
    // plays from the line as it comes, and is measured when it has all come)
    const f = fetch(url).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    const b = await Promise.race([f, new Promise<null>((res) => setTimeout(() => res(null), 800))]);
    if (b) { await measure(key, b); return { src: URL.createObjectURL(b), local: false }; }
    void f.then((x) => x && measure(key, x));
  }
  return { src: url, local: false };
}

/**
 * Plays ayahs from a start id onward, repeating each `settings.repeat` times (or without end: `repInf`); a passage (to `stopAt`) is
 * played `rounds` times over (0: without end). Uses downloaded audio when present.
 */
/** How long before an ayah's end the next one is begun (seconds): the time this phone takes from «play» to the sound.
 *  (7.40) Measured at every join, since it differs from phone to phone: a fixed 0.12 s left a break on a slow one, and
 *  on a quick one put the next ayah's first sound over the last of the one before, where the reciter joins two ayahs
 *  in one breath (as in الناس). */
let JOIN = 0.12;
class ElPlayer {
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
      // (7.39, the owner: «وأنا أسمع والشاشة مطفأة يفصل بدون سبب») Paused by the phone itself, with the ayah loaded:
      // another app's sound took the phone's for a moment (a message's tone). Until 7.39 that ended the listening
      // after three seconds, for good. Now it is played on again, tried every other second for half a minute; only
      // then (a call, say) is it shown as paused, to be played on by its button.
      if (this.audio.paused && !this.audio.ended && this.audio.readyState >= 2) {
        if (this.stillN >= 30) { this.playing = false; this.unwatch(); this.onState(false); }
        else if (this.stillN >= 2 && this.stillN % 2 === 0) this.audio.play().catch(() => {});
        return;
      }
      // (the sound does not come: a weak line. The ayah is asked for again twice, and after that the listening waits,
      // paused, with its notification, instead of ending)
      if (this.stillN === 12 || this.stillN === 24) void this.load(this.id);
      else if (this.stillN >= 40) this.giveUp("توقف صوت القارئ: الاتصال ضعيف أو منقطع. اضغط التشغيل للمحاولة، أو حمّل السورة للاستماع بلا إنترنت.");
    }, 1000);
  }
  private unwatch() { clearInterval(this.stillT); this.stillT = 0; }
  /** the listening cannot go on now: paused where it is (its place and its notification kept), and the reason said */
  private giveUp(msg: string) {
    this.audio.pause(); this.playing = false; this.unwatch(); this.errN = 0;
    this.onState(false, msg);
  }
  private errN = 0;
  private make() { const el = new Audio(); el.crossOrigin = "anonymous"; el.preload = "auto"; return el; }
  private wire(el: HTMLAudioElement) {
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    el.addEventListener("ended", () => { if (el === this.audio) this.advance(); });
    // (7.39, the owner: «بين الآيتين ماهو سلس») The next ayah is begun a moment before this one's end, not after it:
    // a sound begun at the end of another starts late on a phone, and the wait was heard as a break between the ayahs.
    // This one plays on to its own end under the next one's first moment.
    el.addEventListener("timeupdate", () => {
      if (el !== this.audio || !this.playing || this.joinT || this.cut) return;
      const d = el.duration, cut = cutOf(this.id);
      if (!Number.isFinite(d)) return;
      // (7.40: the ayah ends a breath after its last sound, not at the end of its file's silence)
      const left = d - cut.tail - el.currentTime;
      if (left > 0.6) return;
      const again = this.left > 1 || (this.stopAt === this.from && this.stopAt > 0 && (this.rounds === 0 || this.round < this.rounds));
      const p = this.pre, ready = !again && !!p && p.id === this.nextId() && p.el.readyState >= 3;
      // (nothing to gain by going on before its own end: no silence to leave out, and no other sound waiting)
      if (again ? !(cut.tail || cut.lead) : !ready && !cut.tail) return;
      if (left <= 0 && !cut.tail) return;
      this.joinT = setTimeout(() => { this.joinT = 0; if (el === this.audio && this.playing && !el.paused) this.advance(true); }, Math.max(0, (left - (ready ? JOIN : 0)) * 1000));
    });
    el.addEventListener("loadedmetadata", () => { if (el === this.audio) this.onTime(); });
    el.addEventListener("error", () => {
      if (el !== this.audio || !this.playing) return;
      // (the line dropped for a moment: the ayah is asked for again, three times, before giving up)
      const id = this.id;
      if (this.errN < 3) { this.errN++; setTimeout(() => { if (this.playing && this.id === id) void this.load(id); }, 1500 * this.errN); return; }
      this.giveUp("تعذّر تشغيل التلاوة. اضغط التشغيل للمحاولة، أو حمّل السورة للاستماع بلا إنترنت.");
    });
  }
  /** where the playing is in this ayah, and the ayah's length, in seconds (0 while not known) */
  get pos() { return this.audio.currentTime || 0; }
  get dur() { const d = this.audio.duration; return Number.isFinite(d) ? d : 0; }
  /** this ayah's place in the passage and the passage's count of ayahs (1 of 1 when no passage was set) */
  get span(): [number, number] { return this.stopAt ? [this.id - this.from, this.stopAt - this.from + 1] : [0, 1]; }

  /** stopAt: last ayah id to play (0 = keep going) */
  readonly cuts: boolean = true;
  /** (7.55) a part of the one ayah `id` alone, between these two seconds («قصير» of التلقين on an iPhone) */
  private cut: [number, number] | null = null;
  private cutT: ReturnType<typeof setInterval> | 0 = 0;
  private cutFrom() {
    const el = this.audio, c = this.cut;
    clearInterval(this.cutT); this.cutT = 0;
    if (!c) return;
    const go = () => { if (el === this.audio && this.cut === c && Math.abs(el.currentTime - c[0]) > 0.05 && el.currentTime < c[0]) try { el.currentTime = c[0]; } catch { /* from its start */ } };
    if (el.readyState >= 1) go(); else el.addEventListener("loadedmetadata", go, { once: true });
    this.cutT = setInterval(() => { if (el === this.audio && this.cut === c && this.playing && el.currentTime >= c[1] - 0.02) this.advance(); }, 30);
  }
  play(id: number, stopAt = 0, times = 0, rounds = 1, cut?: [number, number]) {
    this.cut = cut && stopAt === id ? cut : null;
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
    const { src, local } = await srcFor(next, true);
    const own = src.startsWith("blob:");
    if (this.id !== at || !this.playing || this.pre || settings.reciter !== rec) { if (own) URL.revokeObjectURL(src); return; }
    const el = this.make();
    this.wire(el);
    el.src = src; el.load();
    const lead = cutOf(next).lead;
    if (lead) try { el.currentTime = lead; } catch { /* from its start */ }
    this.pre = { id: next, rec, el, blob: own ? src : "", local };
  }
  private joinT: ReturnType<typeof setTimeout> | 0 = 0;
  private async load(id: number, early = false) {
    clearTimeout(this.joinT); this.joinT = 0;
    const p = this.pre;
    if (p && p.id === id && p.rec === settings.reciter) {
      // (made ready while the ayah before it played: it starts at once)
      this.pre = null;
      const old = this.audio, oldBlob = this.blobUrl, done = () => { old.pause(); old.removeAttribute("src"); if (oldBlob) URL.revokeObjectURL(oldBlob); };
      // (begun before the other's end: that one is left to finish, and is let go a moment after)
      if (early) setTimeout(done, 600); else done();
      this.tail = early ? old : null;
      this.audio = p.el;
      const t0 = performance.now(), el = p.el;
      el.addEventListener("playing", () => { const s = (performance.now() - t0) / 1000; if (s >= 0 && s < 1.5) JOIN = Math.min(0.5, Math.max(0.01, JOIN * 0.5 + s * 0.5)); }, { once: true }); this.blobUrl = p.blob; this.local = p.local;
    } else {
      this.dropPre();
      const { src, local } = await srcFor(id);
      const own = src.startsWith("blob:");
      if (this.id !== id) { if (own) URL.revokeObjectURL(src); return; }
      if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = own ? src : "";
      this.local = local;
      this.audio.src = src;
      if (!this.playing) { this.onAyah(id); return; } // (paused meanwhile: this ayah is there to go on with. It was passed over)
    }
    this.cutFrom();
    this.audio.play().catch(() => {});
    this.onAyah(id);
    this.onState(true);
    void this.prepare();
  }

  private each() { return this.times || (settings.repInf ? Infinity : settings.repeat); }
  /** the ayah before, still sounding its last moment under this one */
  private tail: HTMLAudioElement | null = null;
  private advance(early = false) {
    if (!this.playing) return;
    this.errN = 0;
    this.left--;
    if (this.left > 0) { this.audio.currentTime = cutOf(this.id).lead; this.audio.play().catch(() => {}); this.onTime(); return; }
    if (this.stopAt && this.id >= this.stopAt) {
      // the passage once more (its own count, or without end), from its first ayah
      if (this.rounds === 0 || this.round < this.rounds) {
        this.round++; this.id = this.from; this.left = this.each();
        // (a passage of one ayah: the same sound from its start, with nothing to load)
        if (this.stopAt === this.from) { this.audio.currentTime = cutOf(this.id).lead; this.audio.play().catch(() => {}); this.onAyah(this.id); return; }
        return void this.load(this.id, early);
      }
      return this.stop();
    }
    if (this.id >= 6236) return this.stop();
    this.id++;
    this.left = this.each();
    this.load(this.id, early);
  }

  repeatChanged() { if (this.id && !this.times) this.left = this.each(); }
  /** (7.67) it stands still and goes on by itself: "phone" (a call, another app's sound for a while), "net" (the line is
   *  lost). The player written again alone has it; here the phone pauses the sound element itself */
  held: "" | "phone" | "net" = "";
  /** the phone took the sound: for a while (`back`), or for good */
  taken(_back: boolean) {}
  /** the phone gives it back */
  given() {}
  /** paused by hand (or by the headphones pulled out); nothing when it stands still already */
  halt() { if (this.playing) this.toggle(); }
  toggle() {
    if (!this.id) return;
    if (this.playing) { this.audio.pause(); this.tail?.pause(); this.playing = false; this.unwatch(); this.onState(false); }
    else if (this.audio.error || this.audio.readyState === 0) { this.playing = true; this.watch(); void this.load(this.id); } // (it had not come: asked for again)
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
    clearInterval(this.cutT); this.cutT = 0; this.cut = null;
    clearTimeout(this.joinT); this.joinT = 0; this.tail?.pause(); this.tail = null;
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


// ---------- (7.41) the player written again ----------
/**
 * (7.41, the owner: «في الآيات القصيرة يبين مثل تقطيع», then «جرب عيد كتابة المشغل») Each ayah is a file of its own,
 * and the player above gave each to a sound element of its own: the next one begun by a timer near the other's end,
 * which a phone keeps to within a tenth of a second at best. Here the ayahs are decoded and laid one after the other
 * on the phone's own sound clock (Web Audio), to the sample: the ayah after this one is on the clock before this one
 * ends, and nothing is begun by a timer. The player above stays for a phone without Web Audio, and can be gone back
 * to (`localStorage["tasmee.oldplayer"] = "1"`).
 */
/** `lead`: seconds of silence before the voice; `trail`: after it (both as the file has them) */
type Clip = { buf: AudioBuffer; lead: number; trail: number; local: boolean; gaps: [number, number][] };
/**
 * (7.42, the owner on 7.41: «للحين احس بنفس القطعة») Measured on the reciter's files: each ayah's file fades to
 * nothing after its last sound (his echo dying, half a second), and the next begins from nothing. Joined to the
 * sample, that is still a hole of dead silence between two ayahs, which a recitation heard in one piece does not
 * have. So an ayah is no longer cut at its end: it sounds to the end of its file, echo and all, and the next one
 * begins UNDER that echo, a breath after the voice itself ended. The breath is two fifths of the silence the files
 * have between the two voices, never under 0.12 s nor over 0.45 s (a reciter who waits long between two ayahs still
 * waits longer than one who does not).
 */
const ONSET = 0.03, BREATH_MIN = 0.12, BREATH_MAX = 0.45, BREATH_PART = 0.4;
type St = { id: number; left: number; round: number };
type Seg = St & { node: AudioBufferSourceNode; mark: AudioBufferSourceNode | null; at: number; voiceEnd: number; trail: number; end: number; lead: number; dur: number };
type OffCtx = new (c: number, n: number, r: number) => Dec;
const Off = (): OffCtx | undefined => (globalThis as unknown as { OfflineAudioContext?: OffCtx; webkitOfflineAudioContext?: OffCtx }).OfflineAudioContext;
const Ctx = (): typeof AudioContext | undefined => (globalThis as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
const decs = new Map<number, Dec>();
/** a file from the line, given up when nothing has come for a while */
async function fetchBlob(url: string, quiet = 12000): Promise<Blob> {
  const c = new AbortController(); let t = 0;
  const arm = () => { clearTimeout(t); t = window.setTimeout(() => c.abort(), quiet); }; // (since the last byte came: a slow line is not cut)
  arm();
  try {
    const r = await fetch(url, { signal: c.signal });
    if (!r.ok) throw new Error(String(r.status));
    if (!r.body) return await r.blob();
    const parts: BlobPart[] = [], rd = r.body.getReader();
    for (;;) { arm(); const { done, value } = await rd.read(); if (done) break; parts.push(value as BlobPart); }
    return new Blob(parts, { type: "audio/mpeg" });
  } finally { clearTimeout(t); }
}
/** the ayah's sound, whole: from what was fetched ahead, from the downloads, or from the line (tried three times) */
async function blobFor(id: number): Promise<{ blob: Blob; local: boolean }> {
  const a = ayahAt(id), url = urlFor(settings.reciter, a.s, a.a);
  const m = mem.get(url);
  if (m) return { blob: m, local: true };
  try { const r = await (await caches.open(cacheName(settings.reciter))).match(url); if (r) return { blob: await r.blob(), local: true }; } catch {}
  for (let n = 0; ; n++) {
    try { return { blob: await fetchBlob(url), local: false }; } catch (e) { if (n >= 2 || (e as Error).message === "404") throw e; }
    if (n >= 2) throw new Error("fetch");
    await new Promise((z) => setTimeout(z, 1500 * (n + 1)));
  }
}
async function clipFor(id: number): Promise<Clip> {
  const got = await blobFor(id);
  try { return await clipOf(got.blob, got.local); } catch (e) {
    // (7.67) a damaged copy on the phone: until then that ayah stopped the listening every time, for good. It is let go
    // and brought again from the line
    if (!got.local) throw e;
    const a = ayahAt(id), url = urlFor(settings.reciter, a.s, a.a), had = mem.delete(url);
    let c: Cache | null = null;
    if (!had) try { c = await caches.open(cacheName(settings.reciter)); await c.delete(url); } catch {}
    const anew = await blobFor(id), clip = await clipOf(anew.blob, anew.local);
    if (c && !anew.local) c.put(url, new Response(anew.blob, { headers: { "Content-Type": "audio/mpeg" } })).catch(() => {});
    return clip;
  }
}
async function clipOf(blob: Blob, local: boolean): Promise<Clip> {
  // (one channel, and a rate enough for a voice: a long ayah decoded as the phone plays it would take tens of megabytes)
  const rate = blob.size > 1.5e6 ? 22050 : 32000;
  let d = decs.get(rate);
  if (!d) { const C = Off(); if (!C) throw new Error("no decoder"); d = new C(1, 1, rate); decs.set(rate, d); }
  const a = await d.decodeAudioData(await blob.arrayBuffer());
  const n = a.length, x = new Float32Array(n), ch = a.numberOfChannels;
  for (let c = 0; c < ch; c++) { const y = a.getChannelData(c); for (let i = 0; i < n; i++) x[i] = (x[i] ?? 0) + (y[i] ?? 0) / ch; }
  const e = edges(x, a.sampleRate);
  return { buf: mono(x, a.sampleRate), lead: e.lead, trail: e.trail, local, gaps: gapsIn(x, a.sampleRate, e.lead, a.length / a.sampleRate - e.trail) };
}
/** the reciter's own pauses inside an ayah: a quarter of a second or more where his voice falls under an eighth of
 *  its loudest (his echo fills what would be silence, so nothing quieter is asked), in seconds */
function gapsIn(x: Float32Array, sr: number, from: number, to: number): [number, number][] {
  const W = Math.max(1, Math.round(sr / 100)), r: number[] = [];
  let pk = 0;
  for (let i = 0; i + W <= x.length; i += W) { let s = 0; for (let j = i; j < i + W; j++) s += (x[j] ?? 0) ** 2; const v = Math.sqrt(s / W); r.push(v); if (v > pk) pk = v; }
  const thr = pk * 0.125, out: [number, number][] = [];
  let q = -1;
  for (let i = Math.round(from * 100); i <= Math.min(r.length - 1, Math.round(to * 100)); i++) {
    if ((r[i] ?? 0) <= thr) { if (q < 0) q = i; }
    else { if (q >= 0 && i - q >= 25) out.push([q / 100, i / 100]); q = -1; }
  }
  return out;
}
/**
 * (7.45, the owner: «الآيات الطويلة اللي فيها وقفات خليه يوقف على الوقفات»; 7.48: «القصير خليه يقسم الآيات») Where an
 * ayah may be taken in parts for التلقين: where this reciter pauses in it. Each ayah is one file, so the words a
 * pause falls between are known from the app's own record for this reciter (public/v1/waqf/<reciter>.json, made from
 * quran.com's word times of the same recordings): `ends`, the tenth of a second each word of the ayah ends at.
 * A cut is a pause of his in the file (see `gapsIn`) with a word ending within a third of a second of it; with
 * `stops` (after which words the mushaf has a stop mark), only at those. Here the sound is never cut where he does
 * not pause (7.52: «قصير» of التلقين parts further, by the word times alone: ui/talqin.ts). And only if the file is that recording at all: its voice ends where the record says, within a second.
 * → after which word (from 1), and the second in the file (the pause's middle).
 */
export async function pauseCuts(id: number, ends: number[], stops: number[] | null): Promise<{ w: number; t: number }[]> {
  if (ends.length < 2 || !Off() || typeof AudioBuffer !== "function") return [];
  const c = await clipFor(id), total = (ends[ends.length - 1] ?? 0) / 10;
  if (Math.abs(c.buf.duration - c.trail - total) > 1) return [];
  const out: { w: number; t: number }[] = [];
  let from = 0;
  for (const [a, b] of c.gaps) {
    // (the word that ends at this pause: the one whose end is nearest to where the pause begins)
    let best = -1, bd = Infinity;
    for (let k = from; k < ends.length - 1; k++) { const t = ends[k]! / 10; if (t > b + 0.35) break; if (t < a - 0.35) continue; const d = Math.abs(t - a); if (d < bd) { bd = d; best = k; } }
    if (best < 0) continue;
    from = best + 1;
    if (!stops || stops.includes(best + 1)) out.push({ w: best + 1, t: (a + b) / 2 });
  }
  return out;
}
function mono(x: Float32Array, rate: number) { const b = new AudioBuffer({ length: Math.max(1, x.length), numberOfChannels: 1, sampleRate: rate }); b.getChannelData(0).set(x); return b; }

const IN_CALL = "الصوت الآن لمكالمة أو تطبيق آخر. يكمل السماع وحده بعدها.";
/** a file that did not come for want of a line (and not one that is missing, or cannot be read) */
const lineLost = (e: unknown) => { const x = e as Error; return !/^\d{3}$/.test(x.message ?? "") && (x.name === "TypeError" || x.name === "AbortError" || x.name === "NetworkError" || x.message === "fetch"); };
class WaPlayer {
  private ctx: AudioContext | null = null;
  private cur: Seg | null = null;
  private nxt: Seg | null = null;
  private gen = 0;
  private clips = new Map<string, Promise<Clip>>();
  id = 0;
  private left = 0;
  private stopAt = 0;
  private times = 0;
  private from = 0;
  rounds = 1;
  round = 1;
  playing = false;
  local = false;
  onAyah: (id: number | null) => void = () => {};
  onState: (playing: boolean, err?: string) => void = () => {};
  onTime: () => void = () => {};

  private each() { return this.times || (settings.repInf ? Infinity : settings.repeat); }
  private get(id: number) {
    const k = tkey(id);
    let p = this.clips.get(k);
    if (!p) { p = clipFor(id); this.clips.set(k, p); p.catch(() => { if (this.clips.get(k) === p) this.clips.delete(k); }); }
    return p;
  }
  /** what comes after this (the ayah again, the next one, the passage from its start), or nothing */
  private step(c: St): St | null {
    if (c.left > 1) return { id: c.id, left: c.left - 1, round: c.round };
    if (this.stopAt && c.id >= this.stopAt) return this.rounds === 0 || c.round < this.rounds ? { id: this.from, left: this.each(), round: c.round + 1 } : null;
    return c.id >= 6236 ? null : { id: c.id + 1, left: this.each(), round: c.round };
  }
  private open() {
    if (!this.ctx) { const C = Ctx() as typeof AudioContext; this.ctx = new C({ latencyHint: "playback" }); }
    // (7.67: always. Paused and played again at once, or stopped and begun again, its state still says «running» while
    // the pause is on its way: it was not asked to go on, and stood silent for two seconds)
    this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  /** ayahs passed, still sounding their last echo under the one after */
  private tails: AudioBufferSourceNode[] = [];
  private silent: AudioBuffer | null = null;
  private off(n: AudioBufferSourceNode | null) { if (!n) return; n.onended = null; try { n.stop(); } catch {} try { n.disconnect(); } catch {} }
  private kill() {
    for (const s of [this.cur, this.nxt]) if (s) { this.off(s.node); this.off(s.mark); }
    for (const n of this.tails) this.off(n);
    this.tails = [];
    this.cur = this.nxt = null;
  }
  /** `after`: the one it follows (it begins a breath after that one's voice, under its echo); none: now */
  private sched(st: St, c: Clip, after: Seg | null): Seg {
    const ctx = this.ctx as AudioContext, node = ctx.createBufferSource();
    node.buffer = c.buf; node.connect(ctx.destination);
    const from = Math.max(0, c.lead - ONSET), soon = ctx.currentTime + (after ? 0.03 : 0.05);
    const breath = after ? Math.min(BREATH_MAX, Math.max(BREATH_MIN, (after.trail + c.lead) * BREATH_PART)) : 0;
    const when = after ? Math.max(soon, after.voiceEnd + breath - (c.lead - from)) : soon;
    const cut = this.cut;
    if (cut && !after) {
      const a = Math.max(0, cut[0]), len = Math.max(0.05, Math.min(c.buf.duration, cut[1]) - a);
      // (7.52: a part may begin or end where he does not pause, «قصير» of التلقين: its two ends fade, with no click)
      const g = ctx.createGain(), fade = Math.min(0.03, len / 4);
      node.disconnect(); node.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(1, when + fade);
      g.gain.setValueAtTime(1, when + len - fade); g.gain.linearRampToValueAtTime(0, when + len);
      node.start(when, a, len);
      const seg: Seg = { ...st, node, mark: null, at: when, voiceEnd: when + len, trail: 0, end: when + len, lead: a, dur: c.buf.duration };
      node.onended = () => { try { node.disconnect(); } catch {} if (seg === this.cur) this.passed(seg); };
      return seg;
    }
    node.start(when, from);
    const seg: Seg = { ...st, node, mark: null, at: when, voiceEnd: when + Math.max(0.05, c.buf.duration - c.trail - from), trail: c.trail, end: when + c.buf.duration - from, lead: from, dur: c.buf.duration };
    // (its file's end: the listening's end, or the one after had not come in time)
    node.onended = () => { this.tails = this.tails.filter((n) => n !== node); try { node.disconnect(); } catch {} if (seg === this.cur && !this.nxt) this.passed(seg); };
    if (after) {
      // (the moment it begins, said by the sound clock itself and not by a timer: a sound of no length put there)
      const m = ctx.createBufferSource();
      m.buffer = this.silent ??= new AudioBuffer({ length: 1, numberOfChannels: 1, sampleRate: c.buf.sampleRate });
      m.connect(ctx.destination); m.start(when);
      m.onended = () => { try { m.disconnect(); } catch {} if (this.nxt === seg && this.cur === after) this.passed(after); };
      seg.mark = m;
    }
    return seg;
  }
  /** the listening is put at this ayah, with nothing on the clock before it */
  private async begin(st: St) {
    const g = ++this.gen;
    this.kill();
    this.id = st.id; this.left = st.left; this.round = st.round;
    this.wait = 0;
    // (shown at once, as the ayah it is going to: on a slow line its sound comes a moment later)
    this.onAyah(st.id);
    if (this.playing) this.onState(true);
    let c: Clip;
    try { c = await this.get(st.id); } catch (e) {
      if (g !== this.gen || !this.playing) return; // (paused meanwhile: asked for again when it is played)
      // (what the line itself lost, and not a file that is missing or cannot be read)
      if (lineLost(e)) this.lost(); else this.giveUp("تعذّر تشغيل التلاوة. اضغط التشغيل للمحاولة، أو حمّل السورة للاستماع بلا إنترنت.");
      return;
    }
    if (g !== this.gen || !this.ctx) return;
    this.local = c.local;
    this.cur = this.sched(st, c, null);
    this.onTime();
    void this.ahead();
  }
  /** what comes after the one sounding is put on the clock at its end, while it sounds */
  private async ahead() {
    const c = this.cur, g = this.gen;
    if (!c) return;
    const st = this.step(c);
    this.prune(c, st);
    if (!st) return;
    let clip: Clip;
    try { clip = await this.get(st.id); } catch { return; } // (said when the one sounding ends)
    if (g !== this.gen || this.cur !== c || this.nxt || !this.ctx) return;
    this.nxt = this.sched(st, clip, c);
    const after = this.step(st);
    if (after && after.id !== st.id) this.get(after.id).catch(() => {});
  }
  private prune(c: St, n: St | null) {
    const keep = new Set([tkey(c.id)]);
    if (n) { keep.add(tkey(n.id)); const m = this.step(n); if (m) keep.add(tkey(m.id)); }
    for (const k of [...this.clips.keys()]) if (!keep.has(k)) this.clips.delete(k);
  }
  /** the repeat was changed while an ayah sounds: it is that ayah's from now, and what was put on the clock after it goes */
  repeatChanged() {
    const c = this.cur;
    if (!c || this.times) return;
    c.left = this.left = this.each();
    if (this.nxt) { this.off(this.nxt.node); this.off(this.nxt.mark); this.nxt = null; }
    void this.ahead();
  }
  /** an ayah's sound reached its end */
  private passed(seg: Seg) {
    if (seg !== this.cur) return;
    const n = this.nxt;
    if (n) {
      this.tails.push(seg.node);
      const moved = n.id !== seg.id || n.round !== seg.round;
      this.cur = n; this.nxt = null;
      this.id = n.id; this.left = n.left; this.round = n.round;
      if (moved) this.onAyah(n.id); else this.onTime();
      void this.ahead();
      return;
    }
    const st = this.step(seg);
    if (!st) return this.stop();
    // (the next one had not come in time: begun as soon as it comes)
    void this.begin(st);
  }

  // (the sound that stands still while it should be playing)
  private stillT = 0; private wait = 0; private still = 0; private at = -1; private stuck = 0; private renewed = 0;
  private watch() {
    if (this.stillT) return;
    this.wait = this.still = this.stuck = this.renewed = 0; this.at = -1;
    this.stillT = window.setInterval(() => {
      if (!this.playing) return this.unwatch();
      const ctx = this.ctx;
      if (!ctx) return;
      // (the phone took the sound: asked for again every other second for half a minute, then shown as paused)
      if (ctx.state !== "running") {
        this.still++;
        if (this.still >= 30) { askSound("play", false); this.rest(""); }
        else if (this.still % 2 === 0) ctx.resume().catch(() => {});
        return;
      }
      this.still = 0;
      if (this.cur) {
        this.wait = 0;
        // (7.67) the sound clock says it runs and does not move: the phone's way out was taken from under it (after a
        // call, or a change of headphones). It looked as if it played, in silence, for good. Woken, then made anew
        const t = ctx.currentTime;
        if (t !== this.at) { this.at = t; this.stuck = 0; return; }
        if (++this.stuck === 3) ctx.suspend().then(() => (this.playing && this.ctx === ctx ? ctx.resume() : undefined)).catch(() => {});
        else if (this.stuck >= 6) this.renew();
        return;
      }
      if (++this.wait >= 40) this.lost();
    }, 1000);
  }
  private unwatch() { clearInterval(this.stillT); this.stillT = 0; }
  private renew() {
    if (++this.renewed > 3) { askSound("play", false); this.rest("", "توقف صوت الجوال. اضغط التشغيل للمحاولة."); return; }
    this.gen++; this.kill();
    this.ctx?.close().catch(() => {}); this.ctx = null;
    this.at = -1; this.stuck = 0;
    this.open();
    void this.begin({ id: this.id, left: this.left, round: this.round });
  }
  /** it stands still where it is: by hand (""), for the phone, or for the line; its place and its notification kept */
  private rest(why: "" | "phone" | "net", err?: string) {
    this.ctx?.suspend().catch(() => {});
    this.playing = false; this.held = why; this.unwatch();
    this.onState(false, err);
  }
  /** and goes on from there */
  private run() {
    this.endLine();
    this.playing = true; this.held = "";
    this.open(); this.watch();
    if (this.cur) this.onState(true);
    else void this.begin({ id: this.id, left: this.left || this.each(), round: this.round }); // (it had not come: asked for again)
  }
  private giveUp(msg: string) {
    this.gen++; this.kill(); this.clips.clear(); // (a request that never answers is not waited for again: «تشغيل» asks anew)
    askSound("play", false);
    this.rest("", msg);
  }
  /**
   * (7.67) The line is lost: the listening waits, and goes on by itself when it is back (asked again every few seconds,
   * for ten minutes). Until then it gave up after five seconds without a line, as in a lift or a tunnel, and with the
   * screen off nothing said so.
   */
  private lineT = 0; private lineEnd = 0; private asking = false;
  private again = () => void this.askLine();
  private lost() {
    this.gen++; this.kill(); this.clips.clear();
    this.endLine();
    this.lineEnd = Date.now() + 10 * 60e3;
    this.lineT = window.setInterval(this.again, 6000);
    addEventListener("online", this.again);
    this.rest("net", "انقطع الإنترنت. يكمل السماع وحده إذا رجع، أو حمّل السورة للاستماع بلا إنترنت.");
  }
  private endLine() { clearInterval(this.lineT); this.lineT = 0; removeEventListener("online", this.again); }
  private async askLine() {
    if (this.asking || !this.lineT) return;
    this.asking = true;
    const t = this.lineT, id = this.id;
    let came = true;
    try { await this.get(id); } catch { came = false; }
    this.asking = false;
    if (this.lineT !== t || this.held !== "net" || this.id !== id) return;
    if (came) { if (this.away) { this.endLine(); this.rest("phone"); } else this.run(); }
    else if (Date.now() > this.lineEnd) { this.endLine(); askSound("play", false); this.rest(""); }
  }

  get pos() { const c = this.cur, t = this.ctx?.currentTime ?? 0; return c ? Math.min(c.dur, Math.max(0, c.lead + Math.max(0, t - c.at))) : 0; }
  get dur() { return this.cur?.dur ?? 0; }
  get span(): [number, number] { return this.stopAt ? [this.id - this.from, this.stopAt - this.from + 1] : [0, 1]; }

  readonly cuts = true;
  /** `cut`: of the one ayah `id`, only its sound between these two seconds (a part of a long ayah, in التلقين) */
  private cut: [number, number] | null = null;
  play(id: number, stopAt = 0, times = 0, rounds = 1, cut?: [number, number]) {
    this.from = id; this.stopAt = stopAt; this.times = times;
    this.cut = cut && stopAt === id ? cut : null;
    this.rounds = stopAt ? rounds : 1;
    this.start({ id, left: this.each(), round: 1 });
  }
  /** begun at this ayah; or, a call having the phone's sound, there to begin when it ends */
  private start(st: St) {
    this.endLine();
    if (this.ask()) {
      this.playing = true; this.held = "";
      this.open(); this.watch();
      return void this.begin(st);
    }
    this.gen++; this.kill();
    this.id = st.id; this.left = st.left; this.round = st.round;
    this.onAyah(st.id);
    this.rest("phone", IN_CALL);
  }
  /** (7.67) it stands still and goes on by itself: "phone" (a call, another app's sound for a while), or "net" */
  held: "" | "phone" | "net" = "";
  /** the phone has given the sound to another, for a while */
  private away = false;
  private ask() { return !(this.away = !askSound("play", true)); }
  /** the phone took the sound: for a while (`back`: a call, an alarm, a voice message; it says when that ends), or for
   *  good (another app plays: gone on with by hand alone) */
  taken(back: boolean) {
    this.away = back && !!this.id;
    if (!this.id) return;
    if (this.playing) this.rest(back ? "phone" : "");
    else if (!back && this.held) { this.endLine(); this.rest(""); }
  }
  given() { this.away = false; if (this.id && this.held === "phone") this.run(); }
  halt() { if (this.playing || this.held) { this.endLine(); askSound("play", false); this.away = false; this.rest(""); } }
  toggle() {
    if (!this.id) return;
    if (this.playing) return this.halt();
    if (this.ask()) this.run(); else { this.endLine(); this.rest("phone", IN_CALL); }
  }
  skip(d: number) {
    const lo = this.stopAt ? this.from : 1, hi = this.stopAt || 6236;
    const id = Math.min(hi, Math.max(lo, this.id + d));
    if (!this.id || id === this.id) return;
    this.start({ id, left: this.each(), round: this.round });
  }
  stop() {
    this.gen++; this.kill();
    this.playing = false; this.held = ""; this.away = false;
    this.unwatch(); this.endLine();
    this.clips.clear();
    this.ctx?.suspend().catch(() => {});
    askSound("play", false);
    this.id = 0;
    this.onAyah(null);
    this.onState(false);
  }
}
const old = () => { try { return localStorage.getItem("tasmee.oldplayer") === "1"; } catch { return false; } };
/** the new player where the phone has Web Audio, the one before it otherwise; and on an iPhone or an iPad (7.55), where
 *  Web Audio is silenced by the switch on the phone's side and stops when the screen is off, and a sound element not */
export const Player = (Ctx() && Off() && typeof AudioBuffer === "function" && !isApple() && !old() ? WaPlayer : ElPlayer) as unknown as typeof ElPlayer;
export type Player = ElPlayer;
