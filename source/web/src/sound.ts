/**
 * (7.67) The phone's sound, asked for in one place: by the reciter's voice («play») and by a take («mic»: other apps'
 * music stops while the microphone hears, and goes on after it). In a take that also plays the reciter (التلقين) it is
 * the take's, all through. Android only: a browser gives a page no such thing.
 */
type Shell = { sound?(kind: string): boolean; audioFocus?(on: boolean): void; micTaken?(): boolean };
const shell = () => (globalThis as unknown as { Shell?: Shell }).Shell;
const want = { play: false, mic: false };
let last = "";
/** false: a call has the phone's sound now (the phone says «resume» when it ends) */
export function askSound(who: "play" | "mic", on: boolean): boolean {
  want[who] = on;
  const kind = want.mic ? "mic" : want.play ? "play" : "";
  if (!on && kind === last) return true;
  last = kind;
  try {
    const sh = shell();
    if (sh?.sound) return sh.sound(kind) !== false;
    sh?.audioFocus?.(kind !== "");
  } catch { /* played without asking */ }
  return true;
}
/** the microphone gives only silence, for a call or another app has it */
export const micTaken = () => { try { return !!shell()?.micTaken?.(); } catch { return false; } };
