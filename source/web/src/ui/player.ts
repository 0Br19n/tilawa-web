// The player bar, and keeping the screen on.
import { $, toast } from "./common";
import { arNum, ayahAt, surahName, pageOf, few } from "../data";
import { settings, saveSettings } from "../store";
import { player, mushaf } from "./app";
import { reciterName, shortName } from "../audio";
import { live, starting } from "./live";

// ---------- a repeat count: a slider 1…50 and, on its line, ∞ (it fills the slider) ----------
export const REP_MAX = 50;
type RepK = "segRep" | "repeat"; type InfK = "segInf" | "repInf";
export const repHtml = (id: string, label: string) => `
  <div class="ls-rep"><div class="ls-rep-top"><span>${label}</span>
      <div class="rep-step"><button type="button" id="${id}-m" aria-label="أنقص">−</button><output id="${id}-o"></output><button type="button" id="${id}-p" aria-label="زد">+</button></div></div>
    <div class="ls-rep-row"><input type="range" min="1" max="${REP_MAX}" step="1" id="${id}-r" aria-label="${label}"><button type="button" class="ls-infb" id="${id}-inf" aria-label="بلا نهاية">∞</button></div></div>`;
export const repText = (k: RepK, inf: InfK) => settings[inf] ? "بلا نهاية" : settings[k] === 1 ? "مرة" : settings[k] === 2 ? "مرتان" : few(settings[k]) ? `${arNum(settings[k])} مرات` : `${arNum(settings[k])} مرة`;
export function repWire(id: string, k: RepK, inf: InfK, changed: () => void = () => {}) {
  const r = $<HTMLInputElement>(`${id}-r`), b = $(`${id}-inf`), minus = $<HTMLButtonElement>(`${id}-m`), plus = $<HTMLButtonElement>(`${id}-p`);
  const draw = () => {
    r.value = String(settings[k]);
    r.classList.toggle("inf", settings[inf]);
    r.style.setProperty("--p", settings[inf] ? "100%" : `${((settings[k] - 1) / (REP_MAX - 1)) * 100}%`);
    $(`${id}-o`).textContent = repText(k, inf);
    b.classList.toggle("on", settings[inf]); b.setAttribute("aria-pressed", String(settings[inf]));
    minus.disabled = !settings[inf] && settings[k] <= 1;
    plus.disabled = !settings[inf] && settings[k] >= REP_MAX;
  };
  const set = (v: number, infOn = false) => { settings[k] = Math.max(1, Math.min(REP_MAX, v)); settings[inf] = infOn; saveSettings(); repLabel(); draw(); changed(); };
  r.oninput = () => set(+r.value);
  b.onclick = () => set(settings[k], !settings[inf]);
  // − and +: one at a time; held, they run on (faster the longer they are held)
  for (const [btn, d] of [[minus, -1], [plus, 1]] as const) {
    let t = 0, n = 0;
    const step = () => { if (settings[inf]) return set(settings[k]); set(settings[k] + d); };
    const stop = () => { clearTimeout(t); t = 0; };
    btn.onpointerdown = (e) => { e.preventDefault(); n = 0; step(); const go = () => { n++; step(); t = window.setTimeout(go, n > 6 ? 50 : 110); }; t = window.setTimeout(go, 380); };
    btn.onpointerup = btn.onpointerleave = btn.onpointercancel = stop;
    btn.oncontextmenu = (e) => e.preventDefault();
    btn.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); step(); } };
  }
  draw();
  return draw;
}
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
// (7.33, the owner: «شيل الميزة هذه دام يستهلك البطارية») The screen is kept on only while a recitation is listened
// to (the microphone open or about to be): if it went dark then, the take would end half a minute later. While the
// reciter's voice plays, and while the mushaf is only read, the screen follows the phone's own timeout (the voice goes
// on with the screen off: ListenService). Before 7.33: also while listening, and for three minutes after a touch.
type ScreenLock = { release(): Promise<void>; addEventListener(t: "release", f: () => void): void };
let keptOn: boolean | null = null, screenLock: ScreenLock | null = null;
export function keepScreen() {
  const on = !!live || starting;
  const sh = (window as unknown as { Shell?: { keepOn?(on: boolean): void } }).Shell;
  if (sh?.keepOn) { if (on !== keptOn) { keptOn = on; try { sh.keepOn(on); } catch {} } return; }
  // (the web version: the browser's own screen lock, where it has one)
  const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<ScreenLock> } }).wakeLock;
  if (!wl) return;
  if (on && !screenLock && document.visibilityState === "visible") {
    wl.request("screen").then((l) => {
      if (!(live || starting) || screenLock) return void l.release().catch(() => {});
      screenLock = l; l.addEventListener("release", () => { if (screenLock === l) screenLock = null; });
    }).catch(() => {});
  } else if (!on && screenLock) { const l = screenLock; screenLock = null; l.release().catch(() => {}); }
}
/** the notification while the reciter's voice plays (Android): the ayah, the reciter, and its buttons.
 *  (7.39, the owner: «شريط الإشعارات في السماع ماهو مستقر»: it was written anew two or three times at every ayah, and
 *  its bar was the whole passage measured by the ayah playing, so its length and place jumped at each one. Now once
 *  for each change, and the bar is the ayah being read, like a track in any player.) */
let noteT = 0, noteSig = "";
/** why it stands still, when it goes on by itself (7.67) */
const waits = (long = false) => player.held === "phone" ? (long ? "متوقف مؤقتاً، ويكمل وحده" : "يكمل وحده") : player.held === "net" ? "ينتظر الإنترنت" : "";
function syncNote() { clearTimeout(noteT); noteT = window.setTimeout(writeNote, player.id ? 150 : 0); }
function writeNote() {
  const sh = (window as unknown as { Shell?: { listening?(t: string, s: string, playing: boolean, on: boolean): void; listening2?(t: string, s: string, more: string, playing: boolean, on: boolean, pos: number, dur: number): void; listening3?(t: string, s: string, more: string, state: string, pos: number, dur: number): void } }).Shell;
  if (!sh?.listening) return;
  clearTimeout(noteT);
  try {
    if (!player.id) { noteSig = ""; return sh.listening("", "", false, false); }
    const a = ayahAt(player.id), title = `${surahName(a.s)} ${arNum(a.a)}`;
    const [i, n] = player.span;
    const st = player.playing ? "play" : player.held ? "hold" : "pause";
    const more = waits(true) || [n > 1 ? `الآية ${arNum(i + 1)} من ${arNum(n)}` : "", player.rounds !== 1 ? `المقطع ${arNum(player.round)}${player.rounds ? ` من ${arNum(player.rounds)}` : ""}` : ""].filter(Boolean).join(" · ");
    // (7.30) the notification's bar: the whole of it is the passage, an equal share for each ayah, and inside its share
    // it moves with the ayah's own time; it starts again with each repeat. One ayah alone: the bar is the ayah.
    const d = Math.round(player.dur * 1000), pos = Math.round(Math.min(player.pos * 1000, d));
    // (nothing to say that the notification does not show already: the system moves the bar on by the clock itself)
    const sig = [title, settings.reciter, more, st, d, Math.round((Date.now() - pos) / 1500)].join("|");
    if (sig === noteSig) return;
    noteSig = sig;
    if (sh.listening3) sh.listening3(title, reciterName(settings.reciter), more, st, d ? pos : -1, d || -1);
    else if (sh.listening2) sh.listening2(title, reciterName(settings.reciter), more, player.playing, true, d ? pos : -1, d || -1);
    else sh.listening($("pl-title").textContent ?? "", $("pl-reciter").textContent ?? "", player.playing, true);
  } catch { /* an older app */ }
}
/** the bar's small line: the reciter and which time this is, or what it waits for */
function subLine() {
  $("pl-reciter").textContent = waits() || `${shortName(settings.reciter)}${player.rounds !== 1 ? ` · ${arNum(player.round)}${player.rounds ? ` من ${arNum(player.rounds)}` : ""}` : ""}`;
}
/** the last time the page was paged or scrolled by hand (السماع waits before it brings the reader back) */
let lastBrowse = 0, backT = 0;
const BACK_MS = 5000;
/** the mushaf goes to the ayah being read: at once, or once the hand has left the page alone for a few seconds, or never */
function followListen() {
  clearTimeout(backT);
  if (!player.id || settings.listenBack === "never") return;
  const p = pageOf(player.id);
  if (p === mushaf.page) return;
  const wait = settings.listenBack === "wait" ? lastBrowse + BACK_MS - Date.now() : 0;
  if (wait > 0) { backT = window.setTimeout(followListen, wait + 50); return; }
  mushaf.go(p);
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  repLabel();
  let fresh = true;
  player.onAyah = (id) => {
    mushaf.setPlaying(id);
    if (!id) {
      fresh = true; clearTimeout(backT); backT = 0;
      syncNote(); syncDockListen();
      // (✕: the bar below comes back with the same short rise)
      const d = $("dock"); d.classList.remove("back"); void d.offsetWidth; d.classList.add("back");
      return playerShown(false);
    }
    const a = ayahAt(id);
    playerShown(true);
    // (7.55: the place alone above, where it was cut short by the passage's count, and the count under it)
    $("pl-title").textContent = `${surahName(a.s)} ${arNum(a.a)}`;
    subLine();
    syncNote(); syncDockListen();
    // (7.30) a page turned by hand while listening is left alone for a while (or for good, or not at all: السماع in the
    // settings); a listening just started goes to its place at once
    if (fresh) { fresh = false; lastBrowse = 0; }
    followListen();
  };
  player.onTime = syncNote;
  // (the hand on the page: the return to the ayah being read is put off until it has left the page alone)
  const browsed = () => { if (!player.id) return; lastBrowse = Date.now(); clearTimeout(backT); if (settings.listenBack === "wait") backT = window.setTimeout(followListen, BACK_MS + 50); };
  $("pager").addEventListener("pointerdown", browsed, { passive: true });
  $("pager").addEventListener("touchmove", browsed, { passive: true });
  // (the microphone opened or closed; and now and then, for a lock the browser took back while the page was away)
  addEventListener("tasmee-mic", keepScreen);
  document.addEventListener("visibilitychange", keepScreen);
  setInterval(keepScreen, 15000);
  keepScreen();
  let was = false;
  player.onState = (playing, err) => {
    // (another sound of the app's own, a take's recording in the log: one at a time)
    if (playing) document.querySelectorAll("audio").forEach((a) => a.pause());
    $("pl-icon").setAttribute("d", playing ? "M8 5h3v14H8zM13 5h3v14h-3z" : "M7.5 4.5l12 7.5-12 7.5z");
    subLine();
    // (7.67: played or paused, it is said at once and not a moment later: with the screen off the page's own timers may
    // wait a minute, and the phone lets the app keep itself alive only right after the button or the call that asked)
    if (playing !== was) { was = playing; writeNote(); } else syncNote();
    syncDockListen();
    if (err) toast(err, "err", 4500);
  };
  $("pl-toggle").onclick = () => player.toggle();
  $("pl-max").onclick = () => playerMini(false);
  $("pl-min").onclick = () => playerMini(true);
  // the notification's buttons (Android)
  (window as unknown as { onPlayerAction: (a: string) => void }).onPlayerAction = (a) => {
    if (a === "toggle") player.toggle(); else if (a === "next") player.skip(1); else if (a === "prev") player.skip(-1); else if (a === "stop") player.stop();
    // (a headset, a car, the headphones pulled out: what they ask for, whatever it is doing now)
    else if (a === "play") { if (!player.playing) player.toggle(); } else if (a === "pause") player.halt();
    // (the phone: a call or another app's sound, for a while; given back; or taken for good)
    else if (a === "hold") player.taken(true); else if (a === "resume") player.given(); else if (a === "lost") player.taken(false);
  };
  $("pl-prev").onclick = () => player.skip(-1);
  $("pl-next").onclick = () => player.skip(1);
  $("pl-close").onclick = () => player.stop();
  // a tap: ×١ ×٢ … ×١٠ then ∞, and round again; held: the slider, to choose any count
  let held = false, holdT = 0;
  const rb = $("pl-rep");
  rb.onpointerdown = () => { held = false; clearTimeout(holdT); holdT = window.setTimeout(() => { held = true; navigator.vibrate?.(15); repPop(); }, 480); };
  rb.onpointerup = rb.onpointerleave = rb.onpointercancel = () => clearTimeout(holdT);
  rb.oncontextmenu = (e) => e.preventDefault();
  rb.onclick = () => {
    if (held) { held = false; return; }
    if (settings.repInf) { settings.repInf = false; settings.repeat = 1; }
    else if (settings.repeat >= 10) settings.repInf = true;
    else settings.repeat++;
    saveSettings(); repLabel(); player.repeatChanged();
  };
}

/** the player's repeat, held: a small card above the bar with the slider */
function repPop() {
  document.getElementById("rep-pop")?.remove();
  const pop = document.createElement("div");
  pop.id = "rep-pop";
  pop.innerHTML = `<div class="rep-card">${repHtml("rp", "تكرار الآية")}<button class="btn" type="button" id="rp-ok">تم</button></div>`;
  document.body.appendChild(pop);
  repWire("rp", "repeat", "repInf", () => player.repeatChanged());
  const close = () => pop.remove();
  $("rp-ok").onclick = close;
  pop.addEventListener("click", (e) => { if (e.target === pop) close(); });
}
