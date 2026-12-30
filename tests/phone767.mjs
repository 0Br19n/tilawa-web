// 7.67 (the owner: «احس المشغل فيه اخطاء راجعه… وش يحصل في حال الاتصال او المحتوى الاخر اذا بدا وهم شغالين او اشتغلوا
// وهو موجود»): the listening, التلقين and a take when a call comes or another app sounds, when either is begun while a call
// is on, and what is like it: headset buttons, a lost line, a sound clock that stands still, a damaged copy, a deaf mic.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const SECS = 3, sr = 16000;
const wav = (() => { const n = sr * SECS, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40);
  for (let i = sr * 0.2; i < n - sr * 0.3; i++) h.writeInt16LE(Math.round(9000 * Math.sin(i * 0.2)), 44 + i * 2); return h; })();
const only = process.argv[2];
const open = async (net = {}) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, permissions: ["microphone"] });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", (r) => { const u = r.request().url().replace(/.*\/data\//, ""); asked.push(u); if (net.off) return r.abort(); if (net.missing) return r.fulfill({ status: 404, body: "", headers: { "access-control-allow-origin": "*" } }); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(() => {
    if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); for (const [k, v] of [["tasmee.v4", "true"], ["tasmee.tour", "1"], ["tasmee.modeV", "1"], ["tasmee.stopTip", "1"], ["tasmee.page", "3"], ["tasmee.settings", JSON.stringify({ showSummary: false })]]) localStorage.setItem(k, v); }
    // the contexts the page opens (0: the reciter's or the microphone's, in their order), and how many times a sound began
    window.__ctx = []; const C = window.AudioContext; window.AudioContext = class extends C { constructor(o) { super(o); window.__ctx.push(this); } };
    window.__began = 0; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer.duration > 0.01) window.__began++; return st.apply(this, a); };
  });
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  await p.evaluate(() => {
    window.__note = []; window.__sound = []; window.__call = false; window.__taken = false; window.__toast = [];
    window.Shell = { listening: (t, u, pl, on) => window.__note.push(on ? [t, u, "", pl ? "play" : "pause", -1, -1] : ["off"]), listening3: (...a) => window.__note.push(a), keepOn() {}, sound: (k) => { window.__sound.push(k); return !(k && window.__call); }, micTaken: () => window.__taken };
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.textContent && window.__toast.push(n.textContent)))).observe(document.getElementById("toast"), { childList: true, subtree: true });
  });
  const h = { p, asked, net,
    act: (a) => p.evaluate((a) => window.onPlayerAction(a), a),
    // what the phone does: the call has the sound, and tells the page
    call: (on) => p.evaluate((on) => { window.__call = on; window.onPlayerAction(on ? "hold" : "resume"); }, on),
    state: () => p.evaluate(() => { const n = window.__note.at(-1) ?? ["off"]; return n[0] === "off" ? "off" : n[3]; }),
    note: () => p.evaluate(() => window.__note.at(-1)), began: () => p.evaluate(() => window.__began),
    title: () => p.evaluate(() => document.getElementById("pl-title").textContent), sub: () => p.evaluate(() => document.getElementById("pl-reciter").textContent),
    toasts: () => p.evaluate(() => window.__toast.join(" | ")), sounds: () => p.evaluate(() => window.__sound.join()),
    wait: (t) => p.waitForTimeout(t), close: () => ctx.close(),
    choose: async (fa, ta) => { await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400); for (const [k, v] of [["fs", 2], ["ts", 2], ["ta", ta], ["fa", fa]]) { await p.selectOption("#ls-" + k, String(v)); await p.waitForTimeout(80); } },
    listen: async (fa, ta) => { await h.choose(fa, ta); await p.click("#ls-go"); await p.waitForTimeout(400); } };
  return h;
};
const part = async (name, f, net) => { if (only && !name.startsWith(only)) return; console.log("—", name); const h = await open(net); try { await f(h); } catch (e) { ok(false, name + ": " + e.message.split("\n")[0]); } await h.close(); };

await part("1 a call while listening", async (h) => {
  await h.listen(6, 9); await h.wait(700);
  const t = await h.title(), n0 = await h.began();
  await h.call(true); await h.wait(150);
  const a = await h.note();
  ok(a[3] === "hold" && /يكمل وحده/.test(a[2]) && /يكمل وحده/.test(await h.sub()), "it stands still, and says it goes on by itself: " + JSON.stringify(a.slice(0, 4)));
  await h.p.screenshot({ path: "/tmp/p767-hold.png" });
  await h.wait(4000);
  ok((await h.title()) === t && (await h.began()) === n0 && (await h.state()) === "hold", "all through the call: the same ayah, nothing begun");
  const at = await h.p.evaluate(() => window.__ctx[0].currentTime);
  await h.call(false); await h.wait(400);
  ok((await h.state()) === "play" && (await h.title()) === t && (await h.began()) === n0 && (await h.p.evaluate((x) => window.__ctx[0].currentTime - x, at)) > 0.05 && !/يكمل/.test(await h.sub()), "after it: from the very place it stopped at");
  await h.wait(3200); ok((await h.title()) !== t, "and on to the next ayah: " + (await h.title()));
});
await part("2 play pressed in the call", async (h) => {
  await h.listen(6, 9); await h.wait(500); const n0 = await h.began();
  await h.call(true); await h.wait(200); await h.p.click("#pl-toggle"); await h.wait(500);
  ok((await h.state()) === "hold" && (await h.p.evaluate(() => window.__ctx[0].state)) === "suspended" && /بعدها/.test(await h.toasts()), "«تشغيل» does not play over the call, and says so: " + (await h.toasts()));
  await h.p.click("#pl-next"); await h.wait(600);
  ok((await h.state()) === "hold" && (await h.began()) === n0 && /٧/.test(await h.title()), "«التالية» goes there and waits: " + (await h.title()));
  await h.call(false); await h.wait(700); ok((await h.state()) === "play" && /٧/.test(await h.title()) && (await h.began()) > n0, "after the call it begins there");
  await h.call(true); await h.wait(150); await h.act("pause"); await h.wait(150); await h.call(false); await h.wait(400);
  ok((await h.state()) === "pause" && !(await h.sounds()).endsWith("play"), "headphones pulled out in the call: it does not come from the loudspeaker after it");
  await h.p.click("#pl-close"); await h.wait(200); ok((await h.state()) === "off" && (await h.sounds()).endsWith(","), "✕: closed, the phone's sound given back");
});
await part("3 begun in a call", async (h) => {
  await h.p.evaluate(() => { window.__call = true; }); await h.listen(6, 7); await h.wait(500);
  ok((await h.state()) === "hold" && (await h.began()) === 0 && !(await h.p.evaluate(() => document.getElementById("player").hidden)), "nothing sounds over the call; the bar is there");
  await h.call(false); await h.wait(900); ok((await h.state()) === "play" && (await h.began()) > 0, "and it begins when the call ends");
});
await part("4 another app plays", async (h) => {
  await h.listen(6, 9); await h.wait(500); await h.act("lost"); await h.wait(200);
  ok((await h.state()) === "pause", "paused"); await h.act("resume"); await h.wait(300); ok((await h.state()) === "pause", "and does not begin by itself over it");
  await h.p.click("#pl-toggle"); await h.wait(300); ok((await h.state()) === "play" && (await h.sounds()).endsWith("play"), "«تشغيل»: the sound asked for, and it plays on");
  await h.call(true); await h.act("lost"); await h.wait(150); await h.act("resume"); await h.wait(200); ok((await h.state()) === "pause", "a call and then another app: paused for good");
});
await part("5 headset buttons", async (h) => {
  await h.listen(6, 9); await h.wait(500);
  await h.act("play"); await h.wait(200); ok((await h.state()) === "play", "«play» while it plays: plays on");
  await h.act("pause"); await h.act("pause"); await h.wait(200); ok((await h.state()) === "pause", "«pause» twice: paused");
  await h.act("play"); await h.wait(200); ok((await h.state()) === "play", "«play»: plays");
  const c = await h.p.evaluate(async () => { const t = []; for (let i = 0; i < 3; i++) { window.onPlayerAction("toggle"); window.onPlayerAction("toggle"); } const c = window.__ctx[0]; const a = c.currentTime; await new Promise((r) => setTimeout(r, 700)); return c.currentTime - a; });
  ok(c > 0.4, "paused and played again at once: it sounds at once, not two seconds later (" + c.toFixed(2) + " s of 0.7)");
});
await part("6 the line is lost", async (h) => {
  await h.listen(6, 12); await h.wait(300); h.net.off = true; h.p.context(); // (6, 7 and 8 have come)
  let i = 0; for (; i < 60 && (await h.state()) !== "hold"; i++) await h.wait(500);
  const t = await h.title(); ok((await h.state()) === "hold" && /ينتظر الإنترنت/.test(await h.sub()) && /يكمل السماع وحده/.test(await h.toasts()), `it waits at ${t} and says so: ${await h.sub()}`);
  await h.wait(9000); ok((await h.state()) === "hold", "still waiting");
  await h.call(true); await h.wait(100); h.net.off = false; await h.wait(11000);
  ok((await h.state()) === "hold" && /يكمل وحده/.test(await h.sub()), "back in the middle of a call: it waits for the call");
  await h.call(false); await h.wait(500); ok((await h.state()) === "play" && (await h.title()) === t, "then goes on from the same ayah");
}, { off: false });
await part("7 the line comes back by itself", async (h) => {
  await h.listen(6, 7); for (let i = 0; i < 30 && (await h.state()) !== "hold"; i++) await h.wait(500);
  ok((await h.state()) === "hold", "begun with no line: waits"); h.net.off = false; for (let i = 0; i < 30 && (await h.state()) !== "play"; i++) await h.wait(500);
  ok((await h.state()) === "play" && (await h.p.evaluate(() => window.__toast.filter((x) => /انقطع/.test(x)).length)) <= 2, "goes on by itself, and said once");
}, { off: true });
await part("8 a file that is missing", async (h) => {
  await h.listen(6, 7); for (let i = 0; i < 30 && (await h.state()) !== "pause"; i++) await h.wait(500);
  ok((await h.state()) === "pause" && /تعذّر/.test(await h.toasts()) && !(await h.sounds()).endsWith("play"), "said, paused, the phone's sound given back"); const n = h.asked.length; await h.wait(8000); ok(h.asked.length === n, "and not asked for without end");
}, { missing: true });
await part("9 the sound clock stands still", async (h) => {
  await h.listen(6, 9); await h.wait(500); const t = await h.title();
  await h.p.evaluate(() => { const c = window.__ctx[0], at = c.currentTime; Object.defineProperty(c, "currentTime", { get: () => at }); for (const k of ["suspend", "resume"]) c[k] = () => Promise.resolve(); });
  for (let i = 0; i < 24 && (await h.p.evaluate(() => window.__ctx.length)) < 2; i++) await h.wait(500);
  await h.wait(900); ok((await h.p.evaluate(() => window.__ctx.length)) === 2 && (await h.state()) === "play" && (await h.p.evaluate(() => window.__ctx[1].currentTime)) > 0.3, "made anew, and the ayah sounds again: " + (await h.title()));
});
await part("10 a damaged copy on the phone", async (h) => {
  await h.p.evaluate(async () => { const c = await caches.open("audio-Alafasy_128kbps"); await c.put("https://everyayah.com/data/Alafasy_128kbps/002006.mp3", new Response(new Blob(["<html>"]), { headers: { "Content-Type": "audio/mpeg" } })); });
  await h.listen(6, 7); await h.wait(1200); ok((await h.state()) === "play" && h.asked.some((u) => u.endsWith("002006.mp3")) && (await h.began()) > 0, "brought again from the line, and plays");
  ok((await h.p.evaluate(async () => (await (await (await caches.open("audio-Alafasy_128kbps")).match("https://everyayah.com/data/Alafasy_128kbps/002006.mp3")).blob()).size)) > 1000, "and the good copy is kept in its place");
});
await part("11 a call in the reciter's part of التلقين", async (h) => {
  await h.choose(6, 7); await h.p.click("#ls-tq"); await h.wait(400); await h.p.click('#tq-size [data-v="m"]'); await h.p.click("#tq-go");
  const cue = () => h.p.evaluate(() => document.getElementById("cue").textContent.replace(/\s+/g, " ").trim());
  await h.p.waitForFunction(() => /استمع للقارئ/.test(document.getElementById("cue").textContent) && window.__began > 0, null, { timeout: 90000 }); await h.wait(500);
  ok(!(await h.sounds()).split(",").includes("play") && (await h.sounds()).split(",").includes("mic"), "in a take the sound is the take's all through: " + (await h.sounds()));
  await h.call(true); await h.wait(5000);
  ok(/استمع للقارئ/.test(await cue()) && (await h.state()) === "hold", "the reciter stands still, and the reader's turn does not come in the call: " + (await cue()));
  await h.call(false); await h.wait(300); ok((await h.state()) === "play", "he goes on after it");
  await h.p.waitForFunction(() => /أعد بعد القارئ/.test(document.getElementById("cue").textContent), null, { timeout: 15000 }); ok(true, "and then the reader's turn"); const n = await h.began();
  await h.call(true); await h.wait(300); await h.call(false); await h.wait(1200); ok((await h.began()) === n && /أعد بعد القارئ/.test(await cue()), "a call in the reader's turn: the reciter does not begin under him");
  await h.p.click("#tq-again"); await h.wait(1200); await h.act("pause"); await h.wait(700);
  ok(/أعد بعد القارئ/.test(await cue()) && (await h.state()) === "off", "headphones pulled out: the reader's turn, nothing left to begin by itself");
  await h.p.click("#tq-stop"); await h.wait(6000); ok((await h.sounds()).endsWith(","), "at the end the sound is given back: " + (await h.sounds()));
});
await part("12 a take", async (h) => {
  await h.p.click("#mic"); await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  ok((await h.sounds()) === "mic", "other apps' music stops when the take begins"); await h.wait(4500); ok(!/المايك الآن/.test(await h.toasts()), "a silent room: nothing is said");
  await h.p.evaluate(() => { window.__taken = true; }); await h.wait(4500); ok((await h.toasts()).split("المايك الآن مع").length >= 2, "the microphone taken by a call: said"); const n = await h.p.evaluate(() => window.__toast.length); await h.wait(7000); ok((await h.p.evaluate(() => window.__toast.length)) === n, "once");
  await h.p.evaluate(() => { const c = window.__ctx.find((c) => c.sampleRate === 16000); window.__mic = c; return c.suspend(); }); await h.wait(6000); ok((await h.p.evaluate(() => window.__mic.state)) === "running" && (await h.p.evaluate(() => document.getElementById("mic").classList.contains("live"))), "its audio stopped by the phone: woken, the take goes on");
  await h.p.evaluate(() => { window.__mic.resume = () => Promise.resolve(); return window.__mic.suspend(); }); await h.wait(19000); ok(!(await h.p.evaluate(() => document.getElementById("mic").classList.contains("live"))) && /انقطع المايك/.test(await h.toasts()), "and if it does not wake: the take ends and says so");
  await h.wait(3000); ok((await h.sounds()) === "mic,", "the sound given back once: " + (await h.sounds()));
  await h.p.click("#mic"); await h.wait(60); await h.p.click("#mic"); await h.wait(4000); ok((await h.sounds()).endsWith(","), "a take called off while it is made ready: given back: " + (await h.sounds()));
});
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
