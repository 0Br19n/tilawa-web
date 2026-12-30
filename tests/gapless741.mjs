// 7.41 (the owner: «جرب عيد كتابة المشغل»): the player written again on the phone's sound clock. Each ayah is put on
// the clock at the very end of the one before it, before that one ends; the ayah again, the passage again, pause,
// the ayah after, and a file that does not come.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required"] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
// a tone with silence at its two ends: 0.5 s before, 1 s of sound, 0.9 s after
const wav = (() => { const sr = 16000, n = sr * 2.4, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40);
  for (let i = sr * 0.5; i < sr * 1.5; i++) h.writeInt16LE(Math.round(9000 * Math.sin(i * 0.2)), 44 + i * 2); return h; })();
const open = async (set = {}, fail = () => false) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", (r) => { const u = r.request().url().replace(/.*\/data\//, ""); asked.push(u); if (fail(u)) return r.abort(); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript((set) => {
    if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.page", "604"); for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v); }
    window.__st = [];
    const st = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (w, o, d) { window.__st.push({ w, o, d, now: this.context.currentTime, len: this.buffer.duration }); return st.call(this, w, o, d); };
    window.__focus = [];
  }, set);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  await p.evaluate(() => { window.__note = []; window.Shell = { listening2: (...a) => window.__note.push([...a, Math.round(performance.now())]), listening: (t, u, pl, on) => window.__note.push([t, u, "", pl, on]), keepOn() {}, audioFocus: (on) => window.__focus.push(on) }; });
  const listen = async (fs, fa, ts, ta) => {
    await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400);
    await p.selectOption("#ls-fs", String(fs)); await p.waitForTimeout(80); await p.selectOption("#ls-ts", String(ts)); await p.waitForTimeout(80);
    await p.selectOption("#ls-ta", String(ta)); await p.waitForTimeout(80); await p.selectOption("#ls-fa", String(fa)); await p.waitForTimeout(80);
    await p.click("#ls-go"); await p.waitForTimeout(300);
  };
  const title = () => p.evaluate(() => window.__note.filter((a) => a[4]).at(-1)?.[0] ?? "");
  return { p, asked, listen, title, st: () => p.evaluate(() => window.__st.filter((x) => x.len > 0.01)), close: () => ctx.close() };
};
// 1. الإخلاص, its four ayahs: each on the clock at the end of the one before, before that end, the silence left out
{
  const h = await open();
  await h.listen(112, 1, 112, 4);
  await h.p.waitForTimeout(6500);
  const st = await h.st();
  ok(st.length === 4, "four ayahs put on the clock: " + st.length);
  // (7.42: the voice is 1 s in a file of 2.4 s, 0.5 s of silence before it and 0.9 s after. The next voice comes 0.45 s
  // after this one's end (two fifths of 1.4 s is over the most a breath is), under the end of this one's file)
  ok(st.slice(1).every((x, i) => Math.abs(x.w - st[i].w - 1.45) < 0.03), "each voice begins a breath (0.45 s) after the voice before it, by the sound clock: " + st.map((x) => x.w.toFixed(3)).join(" "));
  ok(st.every((x) => x.d === undefined), "and no ayah is cut at its end: it sounds to the end of its file");
  ok(st.slice(1).every((x) => x.now < x.w - 0.3), "and is put there well before that end: " + st.slice(1).map((x) => (x.w - x.now).toFixed(2)).join(" "));
  ok(st.every((x) => Math.abs(x.o - 0.47) < 0.03), "it begins just before its voice: from " + st[0]?.o.toFixed(2));
  ok(h.asked.join() === "Alafasy_128kbps/112001.mp3,Alafasy_128kbps/112002.mp3,Alafasy_128kbps/112003.mp3,Alafasy_128kbps/112004.mp3", "each file asked for once: " + h.asked.join(" "));
  ok((await h.p.evaluate(() => window.__note.at(-1)?.[4])) === false, "the passage's end ends the listening");
  ok((await h.p.evaluate(() => window.__focus)).join() === "true,false", "the phone's sound asked for, and given back at the end: " + (await h.p.evaluate(() => window.__focus)).join());
  await h.close();
}
// 2. an ayah three times, and the passage twice
{
  const h = await open({ });
  await h.p.evaluate(() => { const s = JSON.parse(localStorage.getItem("tasmee.settings") || "{}"); s.repeat = 3; localStorage.setItem("tasmee.settings", JSON.stringify(s)); });
  await h.p.reload(); await h.p.waitForTimeout(2500);
  await h.p.evaluate(() => { window.__note = []; window.Shell = { listening2: (...a) => window.__note.push([...a, Math.round(performance.now())]), listening: (t, u, pl, on) => window.__note.push([t, u, "", pl, on]), keepOn() {}, audioFocus() {} }; });
  await h.listen(112, 1, 112, 1);
  await h.p.waitForTimeout(4800);
  const st = await h.st();
  const rep = await h.p.evaluate(() => document.getElementById("pl-rep")?.textContent ?? "");
  ok(st.length === 3 || /١/.test(rep), "the ayah again as its count says (" + rep + "): " + st.length + " on the clock");
  ok(st.slice(1).every((x, i) => Math.abs(x.w - st[i].w - 1.45) < 0.03), "each time a breath after the time before");
  ok(h.asked.length === 1, "its file asked for once: " + h.asked.length);
  await h.close();
}
// 3. pause holds the clock; play goes on from the same place; the ayah after
{
  const h = await open();
  await h.listen(2, 6, 2, 12);
  await h.p.waitForTimeout(700);
  await h.p.evaluate(() => window.onPlayerAction("toggle")); await h.p.waitForTimeout(600);
  const t1 = await h.p.evaluate(() => window.__note.at(-1)); await h.p.waitForTimeout(2500);
  ok((await h.title()) === t1[0] && t1[3] === false, "paused: the notification says so and the ayah does not move on: " + JSON.stringify(await h.p.evaluate(() => window.__note.map((a) => [a[3], a[5], a[7]]))) + " then " + (await h.title()));
  ok((await h.st()).length <= 2, "nothing more put on the clock while paused: " + (await h.st()).length);
  await h.p.evaluate(() => window.onPlayerAction("toggle")); await h.p.waitForTimeout(2200);
  ok((await h.title()) !== t1[0], "played on: the next ayah comes: " + (await h.title()));
  await h.p.evaluate(() => window.onPlayerAction("next")); await h.p.waitForTimeout(500);
  const t2 = await h.title();
  await h.p.evaluate(() => window.onPlayerAction("next")); await h.p.waitForTimeout(500);
  ok((await h.title()) !== t2, "«التالية» goes to the ayah after at once: " + t2 + " → " + (await h.title()));
  // a call: paused by the phone and played on when it ends; a pause by hand is not played on by the phone
  await h.p.evaluate(() => window.onPlayerAction("hold")); await h.p.waitForTimeout(200);
  ok((await h.p.evaluate(() => window.__note.at(-1)[3])) === false, "a call pauses it");
  await h.p.evaluate(() => window.onPlayerAction("resume")); await h.p.waitForTimeout(300);
  ok((await h.p.evaluate(() => window.__note.at(-1)[3])) === true, "and it plays on when the call ends");
  await h.p.evaluate(() => window.onPlayerAction("toggle")); await h.p.waitForTimeout(200);
  await h.p.evaluate(() => window.onPlayerAction("resume")); await h.p.waitForTimeout(300);
  ok((await h.p.evaluate(() => window.__note.at(-1)[3])) === false, "paused by hand: the phone does not play it on");
  await h.p.evaluate(() => window.onPlayerAction("stop")); await h.p.waitForTimeout(300);
  await h.close();
}
// 4. a file that does not come: the listening waits paused and says why, and goes on by itself when it comes (7.67)
{
  let bad = true;
  const h = await open({}, (u) => bad && u.endsWith("112003.mp3"));
  await h.listen(112, 1, 112, 4);
  let toastTxt = "";
  for (let i = 0; i < 27; i++) { await h.p.waitForTimeout(500); toastTxt ||= await h.p.evaluate(() => [...document.querySelectorAll("#toast .t")].map((x) => x.textContent).join("|")); }
  const n = await h.p.evaluate(() => window.__note.at(-1));
  ok(n && n[4] === true && n[3] === false, "the third ayah does not come: paused, its notification kept: " + JSON.stringify(n?.slice(0, 5)));
  ok(/انقطع الإنترنت/.test(toastTxt), "said: " + toastTxt.slice(0, 60));
  bad = false;
  for (let i = 0; i < 44 && (await h.p.evaluate(() => window.__note.at(-1)?.[4])) !== false; i++) await h.p.waitForTimeout(500);
  ok((await h.p.evaluate(() => window.__note.at(-1)?.[4])) === false, "it goes on by itself, to the passage's end");
  await h.close();
}
// 5. the player before it is still there to go back to
{
  const h = await open({ "tasmee.oldplayer": "1" });
  await h.listen(112, 1, 112, 2);
  await h.p.waitForTimeout(1500);
  ok((await h.st()).length === 0 && h.asked.length >= 1, "with «tasmee.oldplayer» the player of 7.40 plays");
  await h.close();
}
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
