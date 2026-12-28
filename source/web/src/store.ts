import { dayKey, surahs } from "./data";
export type Theme = "auto" | "light" | "dark";
export const ACCENT_IDS = ["gold", "green", "teal", "blue", "violet", "rose", "copper", "silver"] as const;
export type Accent = (typeof ACCENT_IDS)[number];
export const NIGHT_BGS = ["deep", "black", "charcoal", "navy", "brown", "slate"] as const;
export type NightBg = (typeof NIGHT_BGS)[number];
export const DAY_BGS = ["cream", "white", "sepia", "gray", "mint", "sky"] as const;
export type DayBg = (typeof DAY_BGS)[number];
export const DOCK_KEYS = ["hifzhub", "veil", "pron", "listen"] as const;
export type DockKey = (typeof DOCK_KEYS)[number];
export interface Settings {
  theme: Theme;
  fontScale: number; // 0.8 – 2.5
  veil: boolean; // hide text while reciting
  blind: boolean; // تسميع بلا مصحف: no page at all, only the words already recited
  vibrate: boolean;
  confirm: "next-word" | "delay";
  tier: "auto" | "full" | "lite";
  reciter: string;
  repeat: number; // per-ayah repeat when listening (1…50)
  segRep: number; // the whole passage listened to, how many times (1…50)
  tjScheme: "classic" | "soft" | "bold"; // the colours of the tajweed mushaf
  accent: Accent; // المظهر: the app's colour
  nightBg: NightBg; // …the night's background
  dayBg: DayBg; // …the day's background
  dock: DockKey[]; // …the four buttons of the bar below, in their order (the microphone stays in the middle)
  repInf: boolean; // each ayah without end (the count above is kept for when it is turned off)
  segInf: boolean; // the passage without end
  goal: number; // minutes per day
  follow: boolean; // turn pages automatically
  listenBack: "now" | "wait" | "never"; // السماع: when the page is turned by hand while listening, the mushaf comes back to the ayah being read at once, a few seconds after the last touch, or not at all
  jump: "hold" | "follow"; // «وضع القراءة»: التنقّل ("follow" = on: the reading is followed wherever it goes; "hold": the follow keeps to its place)
  showMistakes: boolean; // (older versions: off = follow quietly; now `plain`)
  autoBackup: boolean; // a backup file written once a week (Android)
  digits: "ar" | "en"; // the numerals of the interface: ١٢٣ or 123 (the mushaf's own are always ١٢٣)
  recordTakes: boolean; // each take's audio kept on the device, to share
  talqinWaqf: boolean; // التلقين: a long ayah is taken in parts, at the stops where the reciter pauses
  talqinLine: boolean; // التلقين: short ayahs are taken a line of the mushaf at a time, not one by one
  keepDays: 0 | 30 | 90 | 180 | 365; // السجل: takes and the wird's log older than this are deleted (0: kept always). Six months unless chosen; the first deletion is asked about (ui/app.ts autoPrune)
  pron: boolean; // فحص النطق والتجويد: the engine also judges makharij, harakat, shadda, madd and tajweed
  verifier: boolean; // «مدقّق الكلمات»: the engine's second look at each word (2.5); off unless the reciter turns it on in «وضع القراءة»
  plain: boolean; // «وضع القراءة»: الأخطاء off (the reading is followed with no mistakes or alerts)
  tafsir: string; // last tafsir tab
  hint: "word" | "ayah"; // الفتح: how much to reveal when prompted
  autoHint: number; // seconds of silence before prompting on its own (0 = off)
  heat: boolean; // show past mistakes on the pages, darker the more often
  showSummary: boolean; // show the result sheet after each recitation
  mushaf: "app" | "madina" | "tajweed"; // which mushaf is drawn
  /** the home-screen widget's look (Android) */
  widget: WidgetLook;
}
export interface WidgetLook { theme: "app" | "dark" | "light"; accent: "g" | "e" | "b" | "r" | "s"; alpha: 100 | 70 | 40; round: boolean; btn: "auto" | "icons" | "words"; done: boolean }
export const WIDGET_DEFAULT: WidgetLook = { theme: "app", accent: "g", alpha: 100, round: true, btn: "auto", done: true };
export interface Mistake { cls: string; s: number; a: number; w: number; text: string }
export interface SessionRec {
  id: string;
  start: number;
  ms: number;
  mode: "free";
  ayahs: number[]; // ayah ids recited
  mistakes: Mistake[];
  /** what the take was (absent in records from before it was kept) */
  kind?: TakeKind;
  /** times «افتح عليّ» was used */
  hints?: number;
  /** pages read to their end for a wird (repetitions and review) */
  passes?: number;
}
export type TakeKind = "tasmee" | "read" | "hifz" | "thabit" | "quiz" | "talqin";
/** a record taken out of the history (its mistakes stay in the colours of the words) */
export function deleteSession(id: string) {
  // (its recording goes a little after, once «تراجع» cannot bring the take back: dropRecLater in rec.ts)
  state.sessions = state.sessions.filter((s) => s.id !== id);
}

const DEFAULTS: Settings = {
  theme: "dark", mushaf: "app", fontScale: 1, veil: false, blind: false, vibrate: true, confirm: "next-word",
  tier: "auto", listenBack: "wait", reciter: "Alafasy_128kbps", repeat: 1, segRep: 1, repInf: false, segInf: false, tjScheme: "classic", accent: "gold", nightBg: "deep", dayBg: "cream", dock: [...DOCK_KEYS], goal: 15, follow: true, jump: "hold", showMistakes: true, tafsir: "muyassar", hint: "word", autoHint: 0, heat: false, showSummary: true, plain: false, autoBackup: true,
 recordTakes: false, talqinLine: true, talqinWaqf: true, keepDays: 180, pron: false, verifier: false, digits: "ar", widget: { ...WIDGET_DEFAULT } };

function get<T>(k: string, d: T): T {
  try {
    const v = localStorage.getItem("tasmee." + k);
    return v ? (JSON.parse(v) as T) : d;
  } catch { return d; }
}
/**
 * A value written to the phone's storage. If the storage is full, the oldest takes of the log are dropped (the
 * newest 80 stay) and the write is tried again, so that a wird or a setting is never the thing lost; only if
 * that fails too is the reader told (once, by the page).
 */
export function safeSet(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch {}
  try {
    const ss = JSON.parse(localStorage.getItem("tasmee.sessions") || "[]");
    if (Array.isArray(ss) && ss.length > 80) localStorage.setItem("tasmee.sessions", JSON.stringify(capped(ss as SessionRec[], 80)));
    localStorage.setItem(key, value);
    return true;
  } catch {}
  try { window.dispatchEvent(new Event("tasmee-save-failed")); } catch {}
  return false;
}
function put(k: string, v: unknown) {
  safeSet("tasmee." + k, JSON.stringify(v));
}

const saved = get<unknown>("settings", {});
/** What was saved (or restored from a backup file) with anything unusable put back to its default. */
function cleanSettings(v: unknown): Settings {
  const s: Settings = { ...DEFAULTS, ...(v && typeof v === "object" && !Array.isArray(v) ? v as Partial<Settings> : {}) };
  const one = <T>(x: unknown, allowed: readonly T[], d: T) => (allowed.includes(x as T) ? (x as T) : d);
  const num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
  s.theme = one(s.theme, ["auto", "light", "dark"] as const, DEFAULTS.theme);
  s.mushaf = one(s.mushaf, ["app", "madina", "tajweed"] as const, DEFAULTS.mushaf);
  s.confirm = one(s.confirm, ["next-word", "delay"] as const, DEFAULTS.confirm);
  s.tier = one(s.tier, ["auto", "full", "lite"] as const, DEFAULTS.tier);
  s.hint = one(s.hint, ["word", "ayah"] as const, DEFAULTS.hint);
  s.jump = one(s.jump, ["hold", "follow"] as const, DEFAULTS.jump);
  s.listenBack = one(s.listenBack, ["now", "wait", "never"] as const, DEFAULTS.listenBack);
  s.digits = one(s.digits, ["ar", "en"] as const, DEFAULTS.digits);
  s.fontScale = num(s.fontScale, 0.8, 2.5, DEFAULTS.fontScale);
  // (7.22 kept "without end" as 0 in the count itself)
  if (s.repeat === 0) { s.repeat = 1; s.repInf = true; }
  if (s.segRep === 0) { s.segRep = 1; s.segInf = true; }
  s.repeat = Math.round(num(s.repeat, 1, 50, DEFAULTS.repeat));
  s.segRep = Math.round(num(s.segRep, 1, 50, DEFAULTS.segRep));
  s.repInf = s.repInf === true; s.segInf = s.segInf === true;
  s.tjScheme = one(s.tjScheme, ["classic", "soft", "bold"] as const, "classic");
  s.keepDays = one(s.keepDays, [0, 30, 90, 180, 365] as const, DEFAULTS.keepDays);
  s.accent = one(s.accent, ACCENT_IDS, "gold");
  s.nightBg = one(s.nightBg, NIGHT_BGS, "deep");
  s.dayBg = one(s.dayBg, DAY_BGS, "cream");
  // (the bar's order: each of its four buttons once, else the usual order)
  s.dock = Array.isArray(s.dock) && s.dock.length === 4 && DOCK_KEYS.every((k) => (s.dock as unknown[]).includes(k)) ? [...s.dock] : [...DOCK_KEYS];
  s.goal = Math.round(num(s.goal, 5, 120, DEFAULTS.goal));
  s.autoHint = Math.round(num(s.autoHint, 0, 60, DEFAULTS.autoHint));
  for (const k of ["veil", "blind", "vibrate", "follow", "showMistakes", "heat", "showSummary", "plain", "autoBackup", "recordTakes", "talqinLine", "talqinWaqf", "pron", "verifier"] as const) if (typeof s[k] !== "boolean") s[k] = DEFAULTS[k];
  // «إظهار الأخطاء» turned off in an older version was the quiet reading: it is «قراءة فقط» now
  if (!s.showMistakes) { s.plain = true; s.showMistakes = true; }
  {
    const w = (s.widget && typeof s.widget === "object" ? s.widget : {}) as Partial<WidgetLook>;
    s.widget = { theme: one(w.theme, ["app", "dark", "light"] as const, "app"), accent: one(w.accent, ["g", "e", "b", "r", "s"] as const, "g"), alpha: one(w.alpha, [100, 70, 40] as const, 100),
      round: w.round !== false, btn: one(w.btn, ["auto", "icons", "words"] as const, "auto"), done: w.done !== false };
  }
  if (typeof s.reciter !== "string" || !s.reciter) s.reciter = DEFAULTS.reciter;
  if (typeof s.tafsir !== "string" || !s.tafsir) s.tafsir = DEFAULTS.tafsir;
  return s;
}
export const settings: Settings = cleanSettings(saved);
/** The view a recital from memory forces while it lasts (the mushaf hidden) is never what gets saved: whatever
 *  saves the settings meanwhile writes the reciter's own choice. */
let held: Pick<Settings, "veil" | "blind"> | null = null;
export const holdVeil = (v: Pick<Settings, "veil" | "blind"> | null) => { held = v; };
export const saveSettings = () => put("settings", held ? { ...settings, ...held } : settings);
// v4 (ليل) opens dark once, even for people who had the old default saved
if (!get<boolean>("v4", false)) { settings.theme = "dark"; saveSettings(); put("v4", true); }

const ids = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x) => Number.isInteger(x) && x >= 1 && x <= 6236) : []);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
/** a mistake that points at a real word (an entry from an old version or a damaged backup is left out when reading,
 *  so it cannot stop the screens that list mistakes from opening) */
const validMistake = (m: unknown): m is Mistake => {
  if (!isObj(m)) return false;
  const { s, a, w } = m, su = typeof s === "number" ? surahs[s - 1] : undefined;
  // (its kind is a plain name: it is written into the page as a class, so nothing else is let in)
  return !!su && Number.isInteger(a) && (a as number) >= 1 && (a as number) <= su.n && Number.isInteger(w) && (w as number) >= 0 && typeof m.text === "string"
    && typeof m.cls === "string" && /^[a-z_]{1,40}$/.test(m.cls);
};
const validSession = (s: unknown): s is SessionRec => isObj(s) && okTime(s.start) && typeof s.ms === "number" && s.ms >= 0 && s.ms < 1e9 && Array.isArray(s.ayahs) && Array.isArray(s.mistakes);
/** a moment a date can be made of (between the years 2001 and 2100): a number out of that made the log's sheet throw */
export const okTime = (t: unknown): t is number => typeof t === "number" && t > 1e12 && t < 4.1e12;
const KINDS: readonly TakeKind[] = ["tasmee", "read", "hifz", "thabit", "quiz", "talqin"];
/** (7.37) A take as read from the phone, each field checked: a backup file from elsewhere, or a value spoiled on the
 *  phone, was until then let through as it stood (its name and its mistakes' kinds are written into the page). */
const cleanSession = (s: SessionRec): SessionRec => {
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.round(x) : 0);
  const hints = n(s.hints), passes = n(s.passes);
  return {
    id: typeof s.id === "string" && /^[\w.:-]{1,40}$/.test(s.id) ? s.id : String(Math.round(s.start)),
    start: s.start, ms: s.ms, mode: "free", ayahs: ids(s.ayahs), mistakes: s.mistakes.filter(validMistake).map((m) => ({ cls: m.cls, s: m.s, a: m.a, w: m.w, text: m.text.slice(0, 80) })),
    ...(KINDS.includes(s.kind as TakeKind) ? { kind: s.kind } : {}), ...(hints ? { hints } : {}), ...(passes ? { passes } : {}),
  };
};
let sessRaw: string | null = null, sessKept: SessionRec[] | null = null;
export const state = {
  get page() { const p = get<number>("page", 1); return Number.isInteger(p) && p >= 1 && p <= 604 ? p : 1; },
  set page(p: number) { put("page", p); },
  get bookmarks() { return ids(get<unknown>("bookmarks", [])); }, // ayah ids
  set bookmarks(b: number[]) { put("bookmarks", b); },
  get sessions() {
    // (7.34) the log as last read is kept while what is stored has not changed: reading and checking 400 takes at
    // every use (several at opening, and at each sheet) was felt on a slow phone. Each caller gets its own copy
    let raw: string | null = null; try { raw = localStorage.getItem("tasmee.sessions"); } catch { /* none */ }
    if (raw !== sessRaw || !sessKept) {
      let v: unknown = []; try { v = raw ? JSON.parse(raw) : []; } catch { /* unreadable: none */ }
      sessKept = (Array.isArray(v) ? v.filter(validSession) : []).map(cleanSession);
      sessRaw = raw;
    }
    return sessKept.map((s) => ({ ...s, ayahs: s.ayahs.slice(), mistakes: s.mistakes.map((m) => ({ ...m })) }));
  },
  set sessions(s: SessionRec[]) { put("sessions", capped(s)); },
  get covered() { return ids(get<unknown>("covered", [])); }, // ayah ids ever recited
  set covered(c: number[]) { put("covered", c); },
  /** word key → 1..5: how strongly that word is a weak spot */
  get wscore() { const v = get<unknown>("wscore", null); return (isObj(v) ? v : null) as Record<string, number>; },
  set wscore(w: Record<string, number>) { put("wscore", w); },
};

export const HEAT_MAX = 5;
/** After a session: each word missed gets darker (once per session); each weak word read correctly gets lighter. */
export function updateScores(missed: Iterable<string>, said: Iterable<string>) {
  const w = { ...(state.wscore ?? {}) };
  const miss = new Set(missed);
  for (const k of miss) w[k] = Math.min(HEAT_MAX, (w[k] ?? 0) + 1);
  for (const k of said) if (!miss.has(k) && w[k]) { w[k]--; if (!w[k]) delete w[k]; }
  state.wscore = w;
}
/** First use: rebuild scores from the session history (ayah level, since words read correctly were not stored). */
export function ensureScores(ayahWords: (id: number) => string[]) {
  if (state.wscore) return;
  const w: Record<string, number> = {};
  for (const s of state.sessions) {
    const miss = new Set(s.mistakes.map((m) => `${m.s}:${m.a}:${m.w}`));
    for (const k of miss) w[k] = Math.min(HEAT_MAX, (w[k] ?? 0) + 1);
    for (const id of s.ayahs) for (const k of ayahWords(id)) if (!miss.has(k) && w[k]) { w[k]--; if (!w[k]) delete w[k]; }
  }
  state.wscore = w;
}

// (review 12-24: the cut at 400 broke «الأيام المتتالية» for one who recites many times a day. 1500 takes is about
// a megabyte of the five the page has; what is cut still adds its days in a row)
const CAP = 1500;
/** the log kept to its size, with the days in a row the dropped takes added remembered (as prune.ts does) */
function capped(all: SessionRec[], cap = CAP): SessionRec[] {
  if (all.length <= cap) return all;
  const before = stats(all).streak, kept = all.slice(-cap);
  try { localStorage.removeItem("tasmee.streak0"); } catch {}
  const now = stats(kept);
  // (not through safeSet: this is also what safeSet itself does when the storage is full)
  if (before > now.streak && now.streakFrom) try { localStorage.setItem("tasmee.streak0", JSON.stringify({ day: now.streakFrom, n: before - now.streak })); } catch {}
  return kept;
}
export function addSession(rec: SessionRec) {
  const all = state.sessions;
  all.push(rec);
  state.sessions = all;
  const cov = new Set(state.covered);
  rec.ayahs.forEach((a) => cov.add(a));
  state.covered = [...cov];
}

/** "مسح سجل التقدّم والعلامات": history, bookmarks and searches only — settings and downloaded audio stay. */
export function clearAll() {
  for (const k of ["sessions", "covered", "bookmarks", "recent", "wscore", "wlog", "wdays", "streak0", "similar"]) localStorage.removeItem("tasmee." + k);
}

// ---------- stats ----------
export function stats(all: SessionRec[] = state.sessions) {
  // a mistake marked by hand on a day with no recitation is kept in a record of its own: it is not a recitation
  const ss = all.filter((s) => s.ms > 0);
  const byDay = new Map<string, number>();
  for (const s of ss) byDay.set(dayKey(s.start), (byDay.get(dayKey(s.start)) ?? 0) + s.ms);
  const today = byDay.get(dayKey(Date.now())) ?? 0;
  let streak = 0, streakFrom = "";
  const d = new Date();
  if (!byDay.has(dayKey(d.getTime()))) d.setDate(d.getDate() - 1); // today not yet counted
  while (byDay.has(dayKey(d.getTime()))) { streak++; streakFrom = dayKey(d.getTime()); d.setDate(d.getDate() - 1); }
  // (days in a row that reach back into takes deleted by «مدة حفظ السجل»: what those days added is remembered)
  if (streakFrom) try { const s0 = JSON.parse(localStorage.getItem("tasmee.streak0") ?? "null") as { day?: string; n?: number } | null; if (s0 && s0.day === streakFrom && typeof s0.n === "number" && s0.n > 0) streak += Math.round(s0.n); } catch {}
  const totalMs = ss.reduce((n, s) => n + s.ms, 0);
  // weak spots
  const weak = new Map<string, { m: Mistake; n: number }>();
  for (const s of all) for (const m of s.mistakes) {
    const k = `${m.s}:${m.a}:${m.w}`;
    const e = weak.get(k);
    if (e) e.n++; else weak.set(k, { m, n: 1 });
  }
  return {
    byDay, todayMin: today / 60000, streak, streakFrom, totalMin: totalMs / 60000, sessions: ss.length,
    covered: state.covered.length,
    weak: [...weak.values()].sort((a, b) => b.n - a.n).slice(0, 12),
    dayKey,
  };
}

/** A mistake the reciter marked himself outside a take: into that take's record (or today's latest), and onto the colours. Returns the word's old score. */
export function addManualMistake(m: Mistake, sessionId: string | null): { old: number; sid: string } {
  const ss = state.sessions;
  let i = sessionId ? ss.findIndex((s) => s.id === sessionId) : -1;
  const last = ss[ss.length - 1];
  if (i < 0 && last && dayKey(last.start) === dayKey(Date.now())) i = ss.length - 1;
  const cur = ss[i];
  let sid: string;
  if (cur) { ss[i] = { ...cur, mistakes: [...cur.mistakes.filter((x) => !(x.s === m.s && x.a === m.a && x.w === m.w)), m] }; sid = cur.id; }
  else { const n: SessionRec = { id: String(Date.now()), start: Date.now(), ms: 0, mode: "free", ayahs: [], mistakes: [m] }; ss.push(n); sid = n.id; }
  state.sessions = ss;
  const sc = { ...(state.wscore ?? {}) }; const k = `${m.s}:${m.a}:${m.w}`;
  const old = sc[k] ?? 0;
  sc[k] = Math.min(HEAT_MAX, old + 1);
  state.wscore = sc;
  return { old, sid };
}
/** "Not a mistake" for one take that is already saved: drop it from that session and put the colour back as if it had been read right. */
export function forgetTakeMistake(sessionId: string, s0: number, a: number, w: number, before: number) {
  state.sessions = state.sessions.map((s) => s.id !== sessionId ? s : { ...s, mistakes: s.mistakes.filter((m) => !(m.s === s0 && m.a === a && m.w === w)) });
  const sc = { ...(state.wscore ?? {}) }; const k = `${s0}:${a}:${w}`;
  const v = Math.max(0, before - 1);
  if (v) sc[k] = v; else delete sc[k];
  state.wscore = sc;
}
/** Forget one word's mistakes everywhere (after the reciter has reviewed it). */
export function forgetMistake(s0: number, a: number, w: number) {
  state.sessions = state.sessions.map((s) => ({ ...s, mistakes: s.mistakes.filter((m) => !(m.s === s0 && m.a === a && m.w === w)) }));
  const sc = { ...(state.wscore ?? {}) }; delete sc[`${s0}:${a}:${w}`]; state.wscore = sc;
}
export function forgetAllMistakes() {
  state.sessions = state.sessions.map((s) => ({ ...s, mistakes: [] }));
  state.wscore = {};
  try { localStorage.removeItem("tasmee.similar"); } catch {} // (المتشابهات are made of mistakes: they go with them)
}

// ---------- backup ----------
const BACKUP_KEYS = ["settings", "page", "bookmarks", "sessions", "covered", "recent", "hifz", "khatm", "thabit", "khatms", "thabits", "wscore", "reminders", "similar", "wlog", "wdays", "streak0"];
export function backupJson(): string {
  const data: Record<string, unknown> = {};
  // (a value that cannot be read is left out: the rest of the backup is still worth having)
  for (const k of BACKUP_KEYS) { const v = localStorage.getItem("tasmee." + k); if (v != null) try { data[k] = JSON.parse(v); } catch {} }
  return JSON.stringify({ app: "tasmee", v: 1, at: new Date().toISOString(), data });
}
/** a backup file looked at before it is restored: when it was made and what is in it (null: not one of ours) */
export function backupInfo(text: string): { at: string; pages: number; takes: number } | null {
  try {
    const o = JSON.parse(text);
    if (!isObj(o) || o.app !== "tasmee" || !isObj(o.data)) return null;
    const h = o.data.hifz, ss = o.data.sessions;
    return { at: typeof o.at === "string" ? o.at : "", pages: isObj(h) && Array.isArray(h.memorized) ? h.memorized.length : 0, takes: Array.isArray(ss) ? ss.length : 0 };
  } catch { return null; }
}
export function restoreJson(text: string): boolean {
  const o = JSON.parse(text);
  if (!isObj(o) || o.app !== "tasmee" || !isObj(o.data)) return false;
  const d = o.data;
  const arr = ["bookmarks", "sessions", "covered", "recent", "reminders"], obj = ["settings", "hifz", "khatm", "thabit", "khatms", "thabits", "wscore", "similar"];
  if (arr.some((k) => k in d && !Array.isArray(d[k])) || obj.some((k) => k in d && d[k] !== null && !isObj(d[k]))) return false;
  // all of it or none of it: what was there is put back if any part cannot be written
  const old = BACKUP_KEYS.map((k) => localStorage.getItem("tasmee." + k));
  try {
    for (const k of BACKUP_KEYS) {
      if (k in o.data) localStorage.setItem("tasmee." + k, JSON.stringify(o.data[k]));
      else localStorage.removeItem("tasmee." + k);
    }
  } catch {
    BACKUP_KEYS.forEach((k, i) => { try { if (old[i] == null) localStorage.removeItem("tasmee." + k); else localStorage.setItem("tasmee." + k, old[i]!); } catch {} });
    return false;
  }
  return true;
}
