// مدة حفظ السجل: takes, their recordings and the wird's log older than the keeping time are deleted. The time is six
// months unless the reciter chose another (7.29, the owner: «خلي الافتراضي 6 اشهر»), and nothing is deleted by itself
// before the reciter has agreed once (KEEP_OK): asked with how many takes would go, and a no makes it «دائماً».
// The weak words' colours, what is memorized and the plan are not part of it.
import { state, settings, stats, saveSettings } from "./store";
import { wlog, wdays, WLOG, WDAYS, dayOrd } from "./wlog";
import { dayKey } from "./data";
import { delRec } from "./rec";
import { safeSet } from "./store";

export const KEEP_DAYS = [0, 365, 180, 90, 30] as const;
export const keepName = (d: number) => (d === 0 ? "دائماً" : d === 365 ? "سنة" : d === 180 ? "٦ أشهر" : d === 90 ? "٣ أشهر" : "شهر");
const cutoff = (days: number) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - days); return d.getTime(); };
/** how many takes a keeping time of `days` would delete now */
export const staleTakes = (days: number) => (days ? state.sessions.filter((s) => s.start < cutoff(days)).length : 0);
/** is there anything of the wird's log that a keeping time of `days` would delete now? */
export const staleLog = (days: number) => { if (!days) return false; const at = cutoff(days), cut = dayOrd(dayKey(at)); return wlog().some((e) => e.t < at) || Object.keys(wdays()).some((k) => dayOrd(k) < cut); };
/** the reciter has agreed to deleting by itself (asked once, or chose a keeping time in the settings) */
export const KEEP_OK = "tasmee.keepOk";
/** (once) the keeping time of whoever had «دائماً» only because it was what the app started with becomes six months, and
 *  whoever chose a time in 7.26 was asked then */
export function keepMigrate() {
  try {
    if (localStorage.getItem("tasmee.keepV")) return;
    localStorage.setItem("tasmee.keepV", "1");
    const raw: unknown = JSON.parse(localStorage.getItem("tasmee.settings") ?? "{}");
    const had = raw && typeof raw === "object" ? (raw as { keepDays?: unknown }).keepDays : undefined;
    if (typeof had === "number" && had > 0) localStorage.setItem(KEEP_OK, "1");
    else if (settings.keepDays === 0) { settings.keepDays = 180; saveSettings(); }
  } catch { /* next time */ }
}
/** Deletes what is older than the keeping time. The days in a row are kept right: what the deleted days added to them is remembered. */
export function pruneLogs(days = settings.keepDays): number {
  if (!days) return 0;
  const at = cutoff(days), all = state.sessions;
  const old = all.filter((s) => s.start < at);
  const cutKey = dayOrd(dayKey(at));
  const ev = wlog(), evKeep = ev.filter((e) => e.t >= at);
  const wd = wdays(), oldDays = Object.keys(wd).filter((k) => dayOrd(k) < cutKey);
  if (!old.length && evKeep.length === ev.length && !oldDays.length) return 0;
  if (old.length) {
    const before = stats(all).streak;
    const kept = all.filter((s) => s.start >= at);
    try { localStorage.removeItem("tasmee.streak0"); } catch {}
    state.sessions = kept;
    const now = stats(kept);
    if (before > now.streak && now.streakFrom) safeSet("tasmee.streak0", JSON.stringify({ day: now.streakFrom, n: before - now.streak }));
    for (const s of old) void delRec(s.start);
  }
  if (evKeep.length !== ev.length) safeSet(WLOG, JSON.stringify(evKeep));
  if (oldDays.length) { for (const k of oldDays) delete wd[k]; safeSet(WDAYS, JSON.stringify(wd)); }
  return old.length;
}
