// 7.43: what the other conversation's review of 7.42 found, each shown first and then mended.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required"] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
// a tone with silence at its two ends: 0.5 s before, 1 s of sound, 0.9 s after
const wav = (() => { const sr = 16000, n = sr * 2.4, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40);
  for (let i = sr * 0.5; i < sr * 1.5; i++) h.writeInt16LE(Math.round(9000 * Math.sin(i * 0.2)), 44 + i * 2); return h; })();
const open = async (set = {}, fail = () => false, hang = () => false) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", (r) => { const u = r.request().url().replace(/.*\/data\//, ""); asked.push(u); if (hang(u, asked.filter((x) => x === u).length)) return; if (fail(u)) return r.abort(); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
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

// 4. the repeat pressed while an ayah sounds is that ayah's, not the one two after it
{
  const h = await open();
  await h.listen(112, 1, 112, 4);
  await h.p.waitForTimeout(500);
  await h.p.click("#pl-rep"); // ×٢
  await h.p.waitForTimeout(1700);
  const t1 = await h.title();
  await h.p.waitForTimeout(1500);
  const t2 = await h.title();
  ok(/١$/.test(t1), "×٢ pressed in the first ayah: it is heard again (was: the second began): " + t1);
  ok(/٢$/.test(t2), "then the second: " + t2);
  await h.p.evaluate(() => window.onPlayerAction("stop"));
  await h.close();
}
// 5. an ayah whose request never answers is asked for again by itself
{
  const h = await open({}, () => false, (u, n) => u.endsWith("112002.mp3") && n === 1);
  await h.listen(112, 1, 112, 4);
  await h.p.waitForTimeout(21000);
  const n2 = h.asked.filter((u) => u.endsWith("112002.mp3")).length;
  ok(n2 === 2, "the second ayah's request hung: asked for again after its wait (" + n2 + " requests)");
  ok((await h.p.evaluate(() => window.__note.at(-1)?.[4])) === false, "and the listening went on by itself to the passage's end");
  await h.close();
}
// 12. the mark button on a page with three marks: they go, with a way back
{
  const h = await open({ "tasmee.bookmarks": "[6222,6226,6231]" });
  await h.p.click("#bm"); await h.p.waitForTimeout(300);
  ok((await h.p.evaluate(() => localStorage.getItem("tasmee.bookmarks"))) === "[]", "the three marks of the page are taken");
  const u = await h.p.$("#toast .undo");
  ok(!!u, "with «تراجع»");
  await u?.click(); await h.p.waitForTimeout(300);
  ok((await h.p.evaluate(() => localStorage.getItem("tasmee.bookmarks"))) === "[6222,6226,6231]", "which puts the three back");
  await h.p.evaluate(() => { document.querySelectorAll("#toast .undo-t").forEach((x) => x.remove()); localStorage.setItem("tasmee.bookmarks", "[6222]"); });
  await h.p.click("#bm"); await h.p.waitForTimeout(300);
  ok(!(await h.p.$("#toast .undo-t")) && (await h.p.evaluate(() => localStorage.getItem("tasmee.bookmarks"))) === "[]", "one mark alone goes as before, with no question");
  await h.close();
}
// 15. «أكمل من حيث توقفت» after a quiz in another surah goes on from the recitation, not the quiz
{
  const t = Date.now();
  const ss = [{ start: t - 7200000, ms: 60000, ayahs: Array.from({ length: 20 }, (_, i) => 8 + i), mistakes: [] }, { start: t - 3600000, ms: 60000, kind: "quiz", ayahs: [5242, 5243, 5244], mistakes: [] }];
  const h = await open({ "tasmee.sessions": JSON.stringify(ss) });
  await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(600);
  const b = await h.p.$('#sheet [data-f="resume"]');
  ok(!!b, "«أكمل من حيث توقفت» is there");
  await b?.click(); await h.p.waitForTimeout(1200);
  const pg = await h.p.evaluate(() => Number(localStorage.getItem("tasmee.page")));
  ok(pg === 4, "it opens البقرة where the recitation ended (page 4), not the quiz's surah: page " + pg);
  await h.close();
}
// 1, 16: the site's worker answers with the engine's files of any version; a browser too old is told
{
  const sw = await (await fetch(`http://127.0.0.1:${PORT}/sw.js`)).text();
  const m = /const engine = \(u\) => (\/.*\/)\.test\(u\);/.exec(sw);
  const re = m ? new RegExp(m[1].slice(1, -1)) : null;
  ok(!!re && re.test("https://tilawa.dev/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.mjs") && re.test("https://tilawa.dev/v3/reference/ref-v3.json") && !re.test("https://x/v3/models/a.onnx"), "sw.js: the engine's v3 files are the worker's to answer (it looked for v2)");
  const html = await (await fetch(`http://127.0.0.1:${PORT}/index.html`)).text();
  ok(/__read/.test(html) && /Android System WebView/.test(html), "index.html: a word for a browser that cannot read the app's script");
}
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
