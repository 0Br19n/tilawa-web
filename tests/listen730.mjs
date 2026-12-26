// 7.30 (the owner): listening. The next ayah is made ready while the one before it plays; a page turned by hand while
// listening is left alone until five seconds after the last touch (or at once, or for good: السماع in the settings);
// the notification's bar is the passage, a share for each ayah, moving inside it by the ayah's time; the reciter
// عبد المحسن القاسم.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required"] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const SECS = 3;
const wav = (() => { const n = 16000 * SECS, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); return h; })();
const open = async (set = {}, page = 3) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", (r) => { asked.push([Date.now(), r.request().url().replace(/.*\/data\//, "")]); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(([set, page]) => {
    if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify(set));
  }, [set, page]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  // (the shell's hook for the notification, set once the page is up: a shell there from the start is taken for the app)
  await p.evaluate(() => { window.__note = []; window.Shell = { listening: (...a) => window.__note.push(["old", ...a]), listening2: (...a) => window.__note.push([Date.now(), ...a]), keepOn() {} }; });
  const page_ = () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p);
  // (the ayah playing, as the notification names it: «البقرة ٧» → "2:7"; the tests here listen in البقرة)
  const playing = () => p.evaluate(() => { const t = window.__note.filter((a) => a[0] !== "old" && a[1]).at(-1)?.[1] ?? ""; const m = /([٠-٩]+)$/.exec(t); return m ? "2:" + [...m[1]].map((d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).join("") : ""; });
  // listen to a passage: from surah:ayah to surah:ayah
  const listen = async (fs, fa, ts, ta) => {
    await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400);
    await p.selectOption("#ls-fs", String(fs)); await p.waitForTimeout(80); await p.selectOption("#ls-ts", String(ts)); await p.waitForTimeout(80);
    await p.selectOption("#ls-ta", String(ta)); await p.waitForTimeout(80); await p.selectOption("#ls-fa", String(fa)); await p.waitForTimeout(80);
    await p.click("#ls-go"); await p.waitForTimeout(300);
  };
  // the hand on the page: a real finger down and up on the pager, then the page turned
  const touch = async () => { const c = await p.context().newCDPSession(p); await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 400 }] }); await p.waitForTimeout(80); await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 214, y: 400 }] }); await p.waitForTimeout(60); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await c.detach(); };
  const turn = async (n) => { await touch(); await p.evaluate((n) => { const el = document.getElementById("pager"); el.scrollBy({ left: -n * el.clientWidth, behavior: "auto" }); }, n); await p.waitForTimeout(350); };
  return { p, asked, page: page_, playing, listen, turn, touch, close: () => ctx.close(), note: () => p.evaluate(() => window.__note) };
};
// 1. the reciter, and «مقطع» first
{
  const h = await open();
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(400);
  ok(await h.p.evaluate(() => [...document.querySelectorAll("#ls-rec option")].some((o) => o.value === "Muhsin_Al_Qasim_192kbps" && o.textContent === "عبد المحسن القاسم")), "the reciter عبد المحسن القاسم is in the list");
  ok(await h.p.evaluate(() => [...document.querySelectorAll("#ls-by button")].map((x) => x.textContent).join("|")) === "مقطع|الصفحة|السورة|الجزء" && await h.p.evaluate(() => document.querySelector("#ls-by .on").dataset.v === "range" && document.getElementById("ls-fs").value === "2" && document.getElementById("ls-fa").value === "6" && document.getElementById("ls-ta").value === "16"), "«مقطع» is first and chosen: from the page's first ayah (البقرة 6) to its last (16)");
  await h.p.selectOption("#ls-rec", "Muhsin_Al_Qasim_192kbps"); await h.p.waitForTimeout(100);
  await h.p.selectOption("#ls-ta", "7"); await h.p.click("#ls-go"); await h.p.waitForTimeout(800);
  ok(h.asked.some(([, u]) => u === "Muhsin_Al_Qasim_192kbps/002006.mp3"), "listening with him asks for his files: " + h.asked.map((x) => x[1]).join(" "));
  await h.close();
}
// 2. from an ayah: «من» is that ayah, to the page's last
{
  const h = await open();
  await h.p.click('[data-k="2:9:0"]'); await h.p.waitForTimeout(400); await h.p.click("#a-play"); await h.p.waitForTimeout(300); await h.p.click("#ls-more"); await h.p.waitForTimeout(400);
  const v = await h.p.evaluate(() => [document.querySelector("#ls-by .on")?.dataset.v, document.getElementById("ls-fs").value, document.getElementById("ls-fa").value, document.getElementById("ls-ta").value]);
  ok(v.join() === "range,2,9,16", "opened from an ayah: «مقطع» from that ayah (9) to the page's last (16): " + v);
  await h.close();
}
// 3. the next ayah is ready before the one playing ends, and the notification's bar
{
  const h = await open();
  await h.listen(2, 6, 2, 8);
  await h.p.waitForTimeout(1200);
  const first = h.asked.map((x) => x[1].slice(-10));
  // (7.41: the one after the next too, so that a short ayah never ends before the one after it has come)
  ok(first.includes("002006.mp3") && first.includes("002007.mp3") && !first.includes("002009.mp3"), "a second into the first ayah, the next one is already asked for (and the one after it, no more): " + first.join(" "));
  await h.p.waitForTimeout(SECS * 1000);
  const t7 = h.asked.filter((x) => x[1].endsWith("002007.mp3")).length, second = h.asked.map((x) => x[1].slice(-10));
  ok((await h.playing()) === "2:7" && t7 === 1 && second.includes("002008.mp3"), "the second ayah plays from what was made ready (asked for once), and the third is being made ready: " + second.join(" "));
  // the bar
  const n = (await h.note()).filter((a) => a[0] !== "old");
  const of7 = n.filter((a) => /٧$/.test(a[1]) && a[7] > 0), last = of7.at(-1);
  // (7.39: the bar is the ayah being read, with its own length; and the notification is written once for the ayah)
  ok(n.length > 0 && last && Math.abs(last[7] - SECS * 1000) < 400 && last[6] < 1000 && last[4] === true, `the notification: the bar is the ayah being read, from its start: ${last ? `${last[6]} of ${last[7]}` : "none"}`);
  ok(of7.length === 1, "…written once for the ayah, not again and again: " + of7.length);
  ok(last && /الآية ٢ من ٣/.test(last[3]) && last[2] === "مشاري العفاسي" || (last && /الآية ٢ من ٣/.test(last[3])), "it says which ayah of the passage: " + (last ? `${last[1]} · ${last[2]} · ${last[3]}` : ""));
  await h.p.evaluate(() => window.onPlayerAction("toggle")); await h.p.waitForTimeout(300);
  const paused = (await h.note()).at(-1);
  ok(paused[4] === false && paused[6] > 0, "paused: the notification says so, with the place it stopped at");
  await h.p.evaluate(() => window.onPlayerAction("stop")); await h.p.waitForTimeout(300);
  ok((await h.note()).at(-1)[1] === "" || (await h.note()).at(-1)[0] === "old", "stopped: the notification goes");
  await h.close();
}
// 4. one ayah repeated: the bar is the ayah, and starts again with each time
{
  const h = await open({ repeat: 3 });
  await h.listen(2, 6, 2, 6);
  await h.p.waitForTimeout(SECS * 1000 + 900);
  const n = (await h.note()).filter((a) => a[0] !== "old" && a[7] > 0);
  const again = n.filter((a) => a[6] < 500);
  ok(n.every((a) => Math.abs(a[7] - SECS * 1000) < 400) && again.length >= 2 && (await h.playing()) === "2:6", `one ayah three times: the bar is the ayah's length (${n.at(-1)?.[7]}), and went back to its start for the second time`);
  ok(h.asked.filter((x) => x[1].endsWith("002006.mp3")).length === 1 && !h.asked.some((x) => x[1].endsWith("002007.mp3")), "and nothing else is asked for");
  await h.close();
}
// 5. the page turned by hand while listening
for (const [mode, name] of [["wait", "after five seconds (as the app starts)"], ["now", "at once"], ["never", "never"]]) {
  const h = await open(mode === "wait" ? {} : { listenBack: mode }, 3);
  await h.listen(2, 6, 2, 16);
  await h.p.waitForTimeout(900); // (the options' sheet has gone down)
  ok((await h.page()) === 3 && (await h.playing()) === "2:6", `[${name}] listening on page 3`);
  const tt0 = Date.now(); await h.turn(1); const tt1 = Date.now(); // (one page on: the pager snaps a page at a time)
  const away = await h.page();
  // (until the next ayah has begun, and no longer: on a slow machine the turn and a fixed wait together passed the five seconds after which the page rightly goes back)
  for (let i = 0; i < SECS * 10 + 10 && (await h.playing()) === "2:6"; i++) await h.p.waitForTimeout(100);
  if (mode === "now") for (let i = 0; i < 20 && (await h.page()) !== 3; i++) await h.p.waitForTimeout(100); else await h.p.waitForTimeout(200);
  const after1 = await h.page(), ay = await h.playing(); const tt2 = Date.now();
  if (mode === "now") ok(away === 4 && after1 === 3, `[${name}] turned to page 4: back on the page being read when the next ayah begins`);
  else ok(away === 4 && after1 === 4 && ay !== "2:6", `[${name}] turned to page 4: left there though the next ayah has begun (${ay}; pages ${away}, ${after1}; the turn took ${tt1 - tt0} ms, the wait ${tt2 - tt1})`);
  if (mode === "wait") {
    await h.p.waitForTimeout(2800);
    ok((await h.page()) === 3, `[${name}] five seconds after the last touch: back on the page being read, in the middle of an ayah`);
    // touching again puts it off
    await h.turn(1); await h.p.waitForTimeout(3000); await h.touch(); await h.p.waitForTimeout(3000);
    { const pg = await h.page(); ok(pg === 4, `[${name}] a touch three seconds later puts the return off (page ${pg}, ${await h.playing()})`); }
    await h.p.waitForTimeout(2800);
    ok((await h.page()) === 3, `[${name}] and five seconds after that touch it comes back`);
  }
  if (mode === "never") { await h.p.waitForTimeout(6000); ok((await h.page()) === 4, `[${name}] and stays there`); }
  await h.close();
}
// 6. the setting
{
  const h = await open();
  await h.p.click("#set-top"); await h.p.waitForTimeout(400);
  ok(await h.p.evaluate(() => { const s = document.getElementById("lback"); return !!s && s.value === "wait" && [...s.options].map((o) => o.textContent).join("|") === "فوراً|بعد ٥ ثوانٍ|لا يرجع"; }), "the settings: «إذا قلّبت أثناء السماع», three choices, five seconds as it starts");
  await h.p.selectOption("#lback", "never"); await h.p.waitForTimeout(150);
  ok(await h.p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).listenBack === "never"), "the choice is kept");
  await h.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
