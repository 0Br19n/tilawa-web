// 7.22: the player: a passage repeated N times or without end, each ayah N times or without end
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
globalThis.caches = { open: async () => ({ match: async () => undefined }) };
class FakeAudio { constructor() { this.ls = {}; this.currentTime = 0; } addEventListener(t, f) { this.ls[t] = f; } play() { return Promise.resolve(); } pause() {} load() {} removeAttribute() {} end() { this.ls.ended?.(); } }
globalThis.Audio = FakeAudio;
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { data: D, store: St, audio: A } = await import("./bundle.mjs");
await D.loadData();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const tick = () => new Promise((r) => setTimeout(r, 5));
const P = new A.Player(); const heard = [];
P.onAyah = (id) => { if (id) heard.push(id); };
const au = () => P.audio;
const run = async (n) => { for (let i = 0; i < n && P.playing; i++) { await tick(); au().end(); } await tick(); };
St.settings.repeat = 1;
P.play(10, 12, 0, 3); await run(20);
ok(heard.join() === "10,11,12,10,11,12,10,11,12" && !P.playing, `passage 10–12 three times: ${heard}`);
heard.length = 0; St.settings.repeat = 2;
P.play(10, 11, 0, 1); await run(20);
ok(heard.join() === "10,11" && !P.playing, `each ayah twice, once through: ${heard} (ayah heard twice without reloading)`);
heard.length = 0; St.settings.repeat = 1;
P.play(10, 11, 0, 0); await run(9);
ok(P.playing && heard.length >= 5 && heard.every((x) => x === 10 || x === 11), `passage without end: still playing after ${heard.length} ayahs`);
P.stop();
heard.length = 0; St.settings.repInf = true;
P.play(20, 20); await run(12);
ok(P.playing && heard.join() === "20", "an ayah without end: the same ayah, still playing");
P.stop(); St.settings.repInf = false; St.settings.repeat = 1;
heard.length = 0;
P.play(30); await run(3);
ok(heard.join() === "30,31,32,33", `from an ayah on: ${heard}`);
P.stop();
// skip stays within the passage
heard.length = 0; P.play(40, 42, 0, 2); await tick(); P.skip(1); await tick(); P.skip(1); await tick(); P.skip(1); await tick();
ok(P.id === 42 && P.playing, `next past the passage's end stays at its last ayah: ${P.id}`);
P.skip(-5); await tick(); ok(P.id === 40, `back before its start stays at its first: ${P.id}`);
P.stop();
// (7.38) paused at once after «التالي», before the next ayah's sound was found: it is that ayah that goes on
heard.length = 0; P.play(50, 55, 0, 1); await tick(); await tick(); P.dropPre(); P.skip(1); P.toggle(); await tick();
const at = String(P.audio.src); P.toggle(); await tick();
ok(P.id === 51 && at === String((await A.srcFor(51)).src), "paused while the next ayah was being fetched: it is the one gone on with: " + at.slice(-10));
P.stop();
// (7.39) the next ayah is begun a moment before this one's end, and this one's own end then changes nothing
heard.length = 0; St.settings.repeat = 1; P.play(60, 62); await tick(); await tick();
{ const a = au(); a.duration = 5; a.currentTime = 4.9; a.paused = false; P.pre.el.readyState = 4; a.ls.timeupdate(); await new Promise((r) => setTimeout(r, 40));
  ok(P.id === 61 && au() !== a && heard.join() === "60,61", "0.1 s before the ayah's end: the next one is playing already: " + heard);
  a.end(); await tick(); ok(P.id === 61 && heard.join() === "60,61", "…and the first one's end after that is not taken for the second's: " + P.id); }
{ const a = au(); a.duration = 5; a.currentTime = 2; a.paused = false; if (P.pre) P.pre.el.readyState = 4; a.ls.timeupdate(); await new Promise((r) => setTimeout(r, 40)); ok(P.id === 61, "in its middle: nothing is begun"); }
P.stop();
// each ayah twice: its first time through is not cut into by the next
heard.length = 0; St.settings.repeat = 2; P.play(60, 62); await tick(); await tick();
{ const a = au(); a.duration = 5; a.currentTime = 4.9; a.paused = false; if (P.pre) P.pre.el.readyState = 4; a.ls.timeupdate(); await new Promise((r) => setTimeout(r, 40)); ok(P.id === 60, "an ayah to be heard again: the next is not begun over it"); }
P.stop(); St.settings.repeat = 1;
// settings: 0 is kept (∞)

console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
