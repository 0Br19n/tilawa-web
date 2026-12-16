// The player bar, and keeping the screen on.
import { $, toast } from "./common";
import { arNum, ayahAt, surahName, pageOf, itemAt } from "../data";
import { settings, saveSettings } from "../store";
import { player, mushaf } from "./app";
import { reciterName, downloaded, download, onJob, job } from "../audio";
import { live, starting } from "./live";

// ---------- player ----------
export const repLabel = () => ($("pl-rep").textContent = `×${settings.repeat ? arNum(settings.repeat) : "∞"}`);
export function playerShown(on: boolean) {
  if ($("player").hidden !== on) return;
  $("player").hidden = !on;
  if (on) playerMini(true);
  document.body.classList.toggle("has-player", on); // (the page keeps its size: the player floats over it)
}
let miniT = 0;
/** small (the pill) or whole; opened whole, it goes small again after a few seconds without a touch */
export function playerMini(mini: boolean) {
  $("player").classList.toggle("mini", mini);
  clearTimeout(miniT);
  if (!mini) miniT = window.setTimeout(() => playerMini(true), 6000);
}
// the screen stays on while reciting, listening, or for a while after a touch: not for as long as the app is open
export let audioOn = false, lastTouch = Date.now(), keptOn: boolean | null = null;
export function keepScreen() {
  const sh = (window as unknown as { Shell?: { keepOn?(on: boolean): void } }).Shell;
  if (!sh?.keepOn) return;
  const on = !!live || starting || audioOn || Date.now() - lastTouch < 180000;
  if (on !== keptOn) { keptOn = on; try { sh.keepOn(on); } catch {} }
}
export function syncPlDl() {
  if (!player.id) return;
  const su = ayahAt(player.id).s;
  const done = downloaded(settings.reciter).surahs.includes(su);
  const busy = !!job && job.rec === settings.reciter && job.queue.includes(su);
  $("pl-dl").classList.toggle("done", done);
  $("pl-dl").classList.toggle("busy", busy && !done);
  $("pl-dl").setAttribute("aria-label", done ? "السورة محمّلة" : "تحميل السورة للاستماع بلا إنترنت");
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  repLabel();
  player.onAyah = (id) => {
    mushaf.setPlaying(id);
    if (!id) return playerShown(false);
    const a = ayahAt(id);
    playerShown(true);
    $("pl-title").textContent = `${surahName(a.s)} ${arNum(a.a)}${player.rounds !== 1 ? ` · المقطع ${arNum(player.round)}${player.rounds ? ` من ${arNum(player.rounds)}` : ""}` : ""}`;
    $("pl-reciter").textContent = reciterName(settings.reciter) + (player.local ? " · محمّلة" : "");
    syncPlDl();
    const p = pageOf(id);
    if (p !== mushaf.page) mushaf.go(p);
  };
  addEventListener("pointerdown", () => { lastTouch = Date.now(); keepScreen(); }, true);
  setInterval(keepScreen, 15000);
  player.onState = (playing, err) => {
    audioOn = playing; keepScreen();
    $("pl-icon").setAttribute("d", playing ? "M8 5h3v14H8zM13 5h3v14h-3z" : "M7.5 4.5l12 7.5-12 7.5z");
    if (err) toast(err, "err", 4500);
  };
  $("pl-toggle").onclick = () => player.toggle();
  document.querySelector<HTMLElement>("#player .pl-info")!.onclick = () => playerMini(!$("player").classList.contains("mini"));
  $("player").addEventListener("pointerdown", () => { if (!$("player").classList.contains("mini")) playerMini(false); }, true);
  $("pl-prev").onclick = () => player.skip(-1);
  $("pl-next").onclick = () => player.skip(1);
  $("pl-close").onclick = () => player.stop();
  $("pl-dl").onclick = () => {
    if (!player.id) return;
    const su = ayahAt(player.id).s;
    if (downloaded(settings.reciter).surahs.includes(su)) return void toast(`سورة ${surahName(su)} محمّلة بصوت ${reciterName(settings.reciter)}`);
    download(settings.reciter, [su]);
    toast(`بدأ تحميل سورة ${surahName(su)}، تابع الاستماع`);
  };
  onJob(() => syncPlDl());
  $("pl-rep").onclick = () => {
    const opts = [1, 3, 5, 10, 0];
    settings.repeat = itemAt(opts, (opts.indexOf(settings.repeat) + 1) % opts.length);
    saveSettings(); repLabel();
  };
}
