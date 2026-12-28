// Backups: weekly automatic, saving and opening a file.
import { shell } from "./widget";
import { settings, backupJson, backupInfo, restoreJson, okTime } from "../store";
import { live, starting } from "./live";
import { toast, ask, $ } from "./common";
import { pagesN } from "../hifz";
import { fmtWhen, plural } from "./shared";
import { indexSheet, searchSheet } from "./index";
import { hifzHub } from "./hub";
import { settingsSheet } from "./settings";
import { listenMore } from "./listen";
import { player } from "./app";
import { playerMini } from "./player";

// ---------- backup ----------
/** when the last weekly one was written (nothing, if what is kept of it is damaged: the settings must open all the same) */
function lastAuto(): number { try { const v = JSON.parse(localStorage.getItem(AB_KEY) ?? "null")?.t; return okTime(v) ? v : 0; } catch { return 0; } }
/** the weekly backup (Android): written quietly, once a week, over the last one */
export const AB_KEY = "tasmee.autobk";
export function autoBackup(force = false) {
  const sh = shell();
  if (!settings.autoBackup || !sh?.autoBackup) return;
  const last = lastAuto();
  if (!force && last && Date.now() - last < 7 * 86400000) return;
  const json = backupJson(), d = (JSON.parse(json) as { data: Record<string, unknown> }).data;
  const some = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v && typeof v === "object" && Object.keys(v).length > 0);
  // (nothing of his in the app yet, as after its data was cleared: the last good copy is not written over)
  if (!some((d.hifz as { memorized?: unknown } | undefined)?.memorized) && !["sessions", "bookmarks", "khatms", "thabits", "wlog", "wdays"].some((k) => some(d[k])) && !["hifz", "khatm", "thabit"].some((k) => (d[k] as { enabled?: boolean } | undefined)?.enabled)) return;
  const where = sh.autoBackup(json);
  if (where) localStorage.setItem(AB_KEY, JSON.stringify({ t: Date.now(), where }));
}
export function autoBackupNote() {
  if (!shell()?.autoBackup) return "في تطبيق أندرويد";
  const last = lastAuto();
  if (!settings.autoBackup) return "موقوفة";
  return last ? `آخر نسخة ${fmtWhen(last, { day: "numeric", month: "long" })} · التنزيلات «Tilawa»` : "في مجلد التنزيلات «Tilawa»";
}
export function saveBackup() {
  const d = new Date();
  const name = `tilawa-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  const json = backupJson();
  const sh = shell();
  if (sh?.saveBackup) return sh.saveBackup(name, json);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function openBackup() {
  if (live || starting) return void toast("أوقف التلاوة أولاً"); // (what is brought back opens the app anew: the take would be lost)
  const sh = shell();
  if (sh?.openBackup) return sh.openBackup();
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "application/json,.json";
  inp.onchange = async () => { const f = inp.files?.[0]; if (f) onBackupFile(await f.text()); };
  inp.click();
}
export async function onBackupFile(text: string) {
  const info = backupInfo(text);
  if (!info) return void toast("هذا الملف ليس نسخة احتياطية من تطبيق تلاوة", "err", 3500);
  const when = info.at && !Number.isNaN(Date.parse(info.at)) ? fmtWhen(Date.parse(info.at), { day: "numeric", month: "long", year: "numeric" }) : "";
  if (!(await ask("استرجاع النسخة", `${when ? `نسخة بتاريخ <strong>${when}</strong>: ` : "في النسخة: "}${info.pages ? `محفوظ ${pagesN(info.pages)}` : "بلا محفوظ"}، ${info.takes ? `وسجل فيه ${plural(info.takes, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")}` : "وبلا سجل تلاوات"}. <strong>يُستبدل بها كل ما في التطبيق الآن</strong> (الأوراد والمحفوظ والسجل والإعدادات)، ولا يمكن التراجع.`, "استرجع النسخة", { danger: true }))) return;
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  try {
    if (!restoreJson(text)) return void toast("هذا الملف ليس نسخة احتياطية من تطبيق تلاوة", "err", 3500);
  } catch { return void toast("تعذّرت قراءة الملف", "err", 3500); }
  toast("استُرجعت النسخة، يُعاد فتح التطبيق…");
  setTimeout(() => location.reload(), 900);
}
export const w0 = window as unknown as { onBackupFile: (t: string) => void; onBackupSaved: (ok: boolean) => void };

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  w0.onBackupFile = onBackupFile;
  w0.onBackupSaved = (ok) => toast(ok ? "حُفظت النسخة الاحتياطية" : "لم تُحفظ النسخة", ok ? "" : "err");
  document.querySelectorAll<HTMLElement>("[data-open]").forEach((b) => (b.onclick = () => {
    const k = b.dataset.open;
    if (k === "index") indexSheet(); else if (k === "search") searchSheet(); else if (k === "hifzhub") hifzHub(); else if (k === "listen") { if (document.body.classList.contains("tq-on")) document.body.classList.toggle("tq-mini"); else if (player.id) playerMini(!$("player").classList.contains("mini")); else listenMore(); } else settingsSheet();
  }));
  $("where").onclick = () => indexSheet();
  $("search-top").onclick = () => searchSheet();
}
