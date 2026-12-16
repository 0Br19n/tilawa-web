// The player bar, and keeping the screen on.
import { $, toast } from "./common";
import { arNum, ayahAt, surahName, pageOf, itemAt } from "../data";
import { settings, saveSettings } from "../store";
import { player, mushaf } from "./app";
import { reciterName } from "../audio";
import { live, starting } from "./live";

// ---------- player ----------
export const repLabel = () => ($("pl-rep").textContent = `×${settings.repInf ? "∞" : arNum(settings.repeat)}`);
export function playerShown(on: boolean) {
  if ($("player").hidden !== on) return;
  $("player").hidden = !on;
  if (on) playerMini(false); // (it comes open: «تصغير» puts it away into «السماع» below)
  document.body.classList.toggle("has-player", on); // (the page keeps its size: the player floats over it)
}
/** put away (into «السماع» below), or the whole bar: each only by its own button (no timer, no other tap) */
export function playerMini(mini: boolean) {
  $("player").classList.toggle("mini", mini);
}
/** «السماع» in the bar below says that the reciter's voice is playing (or paused) */
function syncDockListen() {
  const b = document.querySelector<HTMLElement>('#dock [data-open="listen"]');
  if (!b) return;
  b.classList.toggle("on", !!player.id);
  b.classList.toggle("paused", !!player.id && !player.playing);
  b.setAttribute("aria-label", player.id ? "شريط الاستماع" : "السماع");
}
// the screen stays on while reciting, listening, or for a while after a touch: not for as long as the app is open
export let audioOn = false, lastTouch = Date.now(), keptOn: boolean | null = null;
export function keepScreen() {
  const sh = (window as unknown as { Shell?: { keepOn?(on: boolean): void } }).Shell;
  if (!sh?.keepOn) return;
  const on = !!live || starting || audioOn || Date.now() - lastTouch < 180000;
  if (on !== keptOn) { keptOn = on; try { sh.keepOn(on); } catch {} }
}
/** the notification while the reciter's voice plays (Android): the ayah, the reciter, and its buttons */
function syncNote() {
  const sh = (window as unknown as { Shell?: { listening?(t: string, s: string, playing: boolean, on: boolean): void } }).Shell;
  if (!sh?.listening) return;
  try {
    if (!player.id) return sh.listening("", "", false, false);
    sh.listening($("pl-title").textContent ?? "", $("pl-reciter").textContent ?? "", player.playing, true);
  } catch { /* an older app */ }
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  repLabel();
  player.onAyah = (id) => {
    mushaf.setPlaying(id);
    if (!id) {
      syncNote(); syncDockListen();
      // (✕: the bar below comes back with the same short rise)
      const d = $("dock"); d.classList.remove("back"); void d.offsetWidth; d.classList.add("back");
      return playerShown(false);
    }
    const a = ayahAt(id);
    playerShown(true);
    $("pl-title").textContent = `${surahName(a.s)} ${arNum(a.a)}${player.rounds !== 1 ? ` · المقطع ${arNum(player.round)}${player.rounds ? ` من ${arNum(player.rounds)}` : ""}` : ""}`;
    $("pl-reciter").textContent = reciterName(settings.reciter);
    syncNote(); syncDockListen();
    const p = pageOf(id);
    if (p !== mushaf.page) mushaf.go(p);
  };
  addEventListener("pointerdown", () => { lastTouch = Date.now(); keepScreen(); }, true);
  setInterval(keepScreen, 15000);
  player.onState = (playing, err) => {
    audioOn = playing; keepScreen();
    $("pl-icon").setAttribute("d", playing ? "M8 5h3v14H8zM13 5h3v14h-3z" : "M7.5 4.5l12 7.5-12 7.5z");
    syncNote(); syncDockListen();
    if (err) toast(err, "err", 4500);
  };
  $("pl-toggle").onclick = () => player.toggle();
  $("pl-max").onclick = () => playerMini(false);
  $("pl-min").onclick = () => playerMini(true);
  // the notification's buttons (Android)
  (window as unknown as { onPlayerAction: (a: string) => void }).onPlayerAction = (a) => {
    if (a === "toggle") player.toggle(); else if (a === "next") player.skip(1); else if (a === "prev") player.skip(-1); else if (a === "stop") player.stop();
  };
  $("pl-prev").onclick = () => player.skip(-1);
  $("pl-next").onclick = () => player.skip(1);
  $("pl-close").onclick = () => player.stop();
  $("pl-rep").onclick = () => {
    // ×١ ×٣ ×٥ ×١٠ ∞ in turn
    const opts = [1, 3, 5, 10];
    if (settings.repInf) { settings.repInf = false; settings.repeat = 1; }
    else { const i = opts.indexOf(settings.repeat); if (i === opts.length - 1) settings.repInf = true; else settings.repeat = itemAt(opts, i + 1); }
    saveSettings(); repLabel();
  };
}
