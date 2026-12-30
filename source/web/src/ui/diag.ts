// (The trial copy only: `Shell.trial()`.) What was heard in a take and when it reached the screen, how late the engine was,
// and what the app said and did of it. Kept with the take's recording when recordings are kept, behind the sound in the
// same file, so that «شارك مع التسجيل» in السجل sends all there is to see why something was missed or came late. It goes
// nowhere by itself.
import { settings, saveSettings } from "../store";

const MARK = "TILAWA-REPORT-1";
const rows: unknown[][] = [];
let t0 = 0, on = false, lagAt = 0;
export const trial = () => !!(window as unknown as { Shell?: { trial?(): boolean } }).Shell?.trial?.();
/** the trial copy keeps its takes' recordings from its first opening (once: turned off in the settings, it stays off) */
export function trialRec() {
  try { if (!trial() || localStorage.getItem("tasmee.trialRec")) return; localStorage.setItem("tasmee.trialRec", "1"); } catch { return; }
  settings.recordTakes = true; saveSettings();
}
export function diagStart() { on = trial() && settings.recordTakes; rows.length = 0; t0 = Date.now(); lagAt = 0; }
export function diag(kind: string, ...x: unknown[]) { if (on && rows.length < 60000) rows.push([Date.now() - t0, kind, ...x]); }
export function diagLag(ms: number) { if (on && Date.now() - lagAt > 900) { lagAt = Date.now(); diag("l", Math.round(ms)); } }
const at = (w?: { surah: number; ayah: number; word: number }) => (w ? `${w.surah}:${w.ayah}:${w.word}` : "");
type Any = { type: string; state?: string; id?: string; timeMs?: number; errorClass?: string; confidence?: number; llr?: number; margin?: number; well?: boolean; location?: never; from?: never; to?: never; at?: never; observed?: { word: never }[] };
export function diagEvent(ev: unknown) {
  if (!on) return;
  const e = ev as Any, ms = Math.round(e.timeMs ?? 0);
  if (e.type === "position") diag("p", at(e.observed?.[0]?.word), e.state, ms);
  else if (e.type === "checker") diag("c", at(e.location), e.errorClass, e.state, ms, e.id, e.confidence, e.llr);
  else if (e.type === "ear") diag("e", at(e.at), e.well ? 1 : 0, ms);
  else if (e.type === "gap" || e.type === "back" || e.type === "unheard") diag(e.type, at(e.from), at(e.to), ms, e.margin);
}
/** the take's recording with the report behind it (what plays the sound passes over what comes after it) */
export async function withReport(rec: Promise<Blob | undefined>, take: Record<string, unknown>): Promise<Blob | undefined> {
  if (!on) return rec;
  on = false;
  const all = rows.splice(0), head = { v: 1, ...take, ua: navigator.userAgent, cores: navigator.hardwareConcurrency, mem: (navigator as unknown as { deviceMemory?: number }).deviceMemory, iso: !!globalThis.crossOriginIsolated, settings: { ...settings, widget: undefined } };
  const blob = await rec;
  if (!blob || blob.type !== "audio/mpeg" || typeof CompressionStream !== "function") return blob;
  try {
    const gz = await new Response(new Blob([JSON.stringify({ head, rows: all })]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
    return new Blob([blob, MARK, gz], { type: blob.type });
  } catch { return blob; }
}
