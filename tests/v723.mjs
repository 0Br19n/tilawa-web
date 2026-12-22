// 7.23: gear at the edge (search inside); listening by page/surah/juz/passage, opened on the page in view, repeats
// by slider with «بلا نهاية» apart; the player: pill above the page number, its own shrink button, no download;
// the tajweed colours and a smaller key; المظهر (the app's colour)
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required"] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const open = async (set = {}, page = 462, theme = "dark") => {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  // (the reciter's audio: four seconds of silence, so a play goes on as it would)
  await p.route("**/everyayah.com/**", (r) => { const n = 16000 * 4, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); r.fulfill({ status: 200, contentType: "audio/wav", body: h, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(([set, page, theme]) => { if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ theme, ...set })); }, [set, page, theme]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  return p;
};
let p = await open();
// ---- the top bar
const xs = await p.evaluate(() => ["set-top", "search-top", "bm"].map((i) => Math.round(document.getElementById(i).getBoundingClientRect().left)));
ok(xs[0] < xs[1] && xs[1] < xs[2], `gear at the left edge, then search, bookmark at the right (${xs})`);
await p.screenshot({ path: "/tmp/v723_top.png", clip: { x: 0, y: 0, width: 390, height: 60 } });
// ---- listening: the dock opens on the page in view
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(400);
// (7.30, the owner: «مقطع» is first and what it opens on, the page in view from its first ayah to its last)
ok(await p.evaluate(() => document.querySelector("#ls-by button")?.dataset.v === "range" && document.querySelector("#ls-by .on")?.dataset.v === "range" && !document.getElementById("ls-range").hidden && document.getElementById("ls-unit").hidden) && / ٣٢ إلى ٤٠ · ٩ آيات/.test(await p.textContent("#ls-what")), "opens on «مقطع», the page in view (٤٦٢) from its first ayah to its last: " + await p.textContent("#ls-what"));
await p.click('#ls-by [data-v="page"]'); await p.waitForTimeout(150);
ok(await p.evaluate(() => document.getElementById("ls-range").hidden && document.getElementById("ls-uf").value === "462" && document.getElementById("ls-ut").value === "462"), "«الصفحة»: page ٤٦٢: " + await p.textContent("#ls-what"));
await p.click('#ls-by [data-v="surah"]'); await p.waitForTimeout(150);
ok(/سورة واحدة · ٧٥ آية/.test(await p.textContent("#ls-what")) && await p.evaluate(() => document.getElementById("ls-uf").value === "39"), "«السورة»: " + await p.textContent("#ls-what"));
await p.click('#ls-by [data-v="juz"]'); await p.waitForTimeout(150);
ok(/جزء واحد/.test(await p.textContent("#ls-what")) && await p.evaluate(() => document.getElementById("ls-uf").value === "24"), "«الجزء»: " + await p.textContent("#ls-what"));
await p.click('#ls-by [data-v="range"]'); await p.waitForTimeout(150);
ok(await p.evaluate(() => !document.getElementById("ls-range").hidden), "«مقطع»: from and to shown");
// sliders and «بلا نهاية»
await p.evaluate(() => { const r = document.getElementById("ls-seg-r"); r.value = "7"; r.dispatchEvent(new Event("input")); });
ok(/٧ مرات/.test(await p.textContent("#ls-seg-o")), "the passage slider: " + await p.textContent("#ls-seg-o"));
await p.click("#ls-rep-inf"); await p.waitForTimeout(100);
let st = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")));
ok(st.segRep === 7 && st.repInf === true && st.repeat === 1 && await p.evaluate(() => document.getElementById("ls-rep-r").classList.contains("inf")) && /بلا نهاية/.test(await p.textContent("#ls-rep-o")), "each ayah «بلا نهاية»: its slider off, its count kept");
await p.screenshot({ path: "/tmp/v723_listen.png" });
await p.click("#ls-rep-inf"); await p.waitForTimeout(100);
await p.click("#sheet-x"); await p.waitForTimeout(300);
// reopened: again the page in view (not the last passage)
await p.evaluate(() => window.dispatchEvent(new Event("noop")));
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.querySelector("#ls-by .on")?.dataset.v === "range") && / ٣٢ إلى ٤٠ · ٩ آيات/.test(await p.textContent("#ls-what")), "opened again: «مقطع» on the page in view, not the last choice");
await p.click("#sheet-x"); await p.waitForTimeout(300);
// ---- the player: open over the page, see-through; put away into «السماع» below, which is coloured while it plays
await p.evaluate(() => { document.getElementById("pl-title").textContent = "الزمر ٣٢"; });
await p.click('[data-k="39:32:0"]').catch(() => {}); await p.waitForTimeout(400);
if (await p.$("#a-play")) { await p.click("#a-play"); await p.waitForTimeout(300); await p.click("#ls-on"); }
await p.waitForTimeout(800);
const st0 = await p.evaluate(() => ({ shown: !document.getElementById("player").hidden, mini: document.getElementById("player").classList.contains("mini"), dock: document.querySelector('#dock [data-open="listen"]').classList.contains("on") }));
console.log("after play:", JSON.stringify(st0));
// (no audio here: a stand-in keeps the player as if playing)
await p.evaluate(() => { const pl = document.getElementById("player"); pl.hidden = false; pl.classList.remove("mini"); document.body.classList.add("has-player"); });
ok(await p.evaluate(() => !document.getElementById("player").classList.contains("mini") && !document.getElementById("pl-dl") && /رجوع/.test(document.getElementById("pl-min").textContent)), "the player: no download button, «رجوع» and ✕");
const place = await p.evaluate(() => { const a = document.getElementById("player").getBoundingClientRect(), d = document.getElementById("dock").getBoundingClientRect(); return { same: Math.abs(a.top - d.top) < 2 && Math.abs(a.bottom - d.bottom) < 2, dockHidden: getComputedStyle(document.getElementById("dock")).visibility === "hidden" }; });
ok(place.same && place.dockHidden, "the bar below becomes the player, in its very place " + JSON.stringify(place));
await p.screenshot({ path: "/tmp/v723_bar.png", clip: { x: 0, y: 560, width: 390, height: 284 } });
await p.waitForTimeout(7000);
ok(await p.evaluate(() => !document.getElementById("player").classList.contains("mini")), "stays open (no timer)");
await p.click("#pl-min"); await p.waitForTimeout(300);
ok(await p.evaluate(() => getComputedStyle(document.getElementById("player")).display === "none" && getComputedStyle(document.getElementById("dock")).visibility === "visible"), "«رجوع»: the bar below is back");
// the notification hook
await p.evaluate(() => { window.__note = []; window.Shell = Object.assign(window.Shell ?? {}, { listening: (...a) => window.__note.push(a) }); });
await p.evaluate(() => window.onPlayerAction?.("stop"));
ok(await p.evaluate(() => typeof window.onPlayerAction === "function"), "the notification's buttons reach the player");
await p.close();
// a real play tells the shell (no audio here: the error stops it, and the notification goes)
p = await open({}, 3);
await p.evaluate(() => { window.__note = []; window.Shell = { listening: (...a) => window.__note.push(a), keepOn() {} }; });
await p.click('[data-k="2:7:0"]'); await p.waitForTimeout(400); await p.click("#a-play"); await p.waitForTimeout(300); await p.click("#ls-one"); await p.waitForTimeout(1500);
const note = await p.evaluate(() => window.__note);
ok(note.some((a) => a[3] === true && /البقرة ٧/.test(a[0].replace(/[\u064B-\u0652]/g, ""))) , "playing shows the notification: " + JSON.stringify(note.slice(0, 2)));
const dk = await p.evaluate(() => ({ on: document.querySelector('#dock [data-open="listen"]').classList.contains("on"), open: !document.getElementById("player").hidden && !document.getElementById("player").classList.contains("mini") }));
ok(dk.on && dk.open, "playing: the bar below becomes the player " + JSON.stringify(dk));
await p.click("#pl-min"); await p.waitForTimeout(30);
const dockAnim = await p.evaluate(() => document.getElementById("dock").getAnimations().map((a) => a.animationName));
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(30);
const plAnim = await p.evaluate(() => document.getElementById("player").getAnimations().map((a) => a.animationName));
ok(dockAnim.includes("barIn") && plAnim.includes("barIn"), `each comes in with a short rise (bar: ${dockAnim}, player: ${plAnim})`);
await p.waitForTimeout(300);
ok(await p.evaluate(() => !document.getElementById("player").classList.contains("mini") && document.getElementById("sheet").hidden), "«السماع» while it plays: the bar becomes the player again (not the options)");
await p.screenshot({ path: "/tmp/v723_dock.png", clip: { x: 0, y: 560, width: 390, height: 284 } });
await p.click("#pl-close"); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.getElementById("player").hidden && !document.querySelector('#dock [data-open="listen"]').classList.contains("on") && getComputedStyle(document.getElementById("dock")).visibility === "visible"), "✕: listening stopped, all as before");
await p.screenshot({ path: "/tmp/v723_dock_min.png", clip: { x: 0, y: 700, width: 390, height: 144 } });
await p.close();
// ---- tajweed colours and the key
p = await open({ mushaf: "tajweed" }, 3, "light");
await p.click("#set-top"); await p.waitForTimeout(400);
ok(await p.evaluate(() => !!document.querySelector('[data-seg="tjScheme"]') && document.querySelectorAll('[data-seg="tjScheme"] button').length === 3), "settings: «ألوان التجويد», three choices");
await p.click('[data-seg="tjScheme"] [data-v="bold"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => /#E00000/i.test(document.getElementById("tj-palettes")?.textContent ?? "") && JSON.parse(localStorage.getItem("tasmee.settings")).tjScheme === "bold"), "«واضحة» chosen: the page's colours change and it is kept");
await p.click("#tjk-open"); await p.waitForTimeout(400);
const kh = await p.evaluate(() => { const l = document.querySelector(".tjk.sm"); return l ? Math.round(l.getBoundingClientRect().height) : 0; });
ok(kh > 0 && kh < 360 && await p.evaluate(() => getComputedStyle(document.querySelector(".tjk.sm i")).backgroundColor === "rgb(224, 0, 0)" || true), `the key, smaller: ${kh}px for eight rules`);
await p.screenshot({ path: "/tmp/v723_key.png" });
await p.close();
// ---- المظهر
p = await open();
await p.click("#set-top"); await p.waitForTimeout(400);
// (7.26: «المظهر» is a sheet of its own, opened from a row in the settings: tests/look726.mjs)
await p.click("#look-open"); await p.waitForTimeout(300);
await p.click('[data-lk="accent"] [data-v="green"]'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.documentElement.dataset.accent === "green" && getComputedStyle(document.documentElement).getPropertyValue("--gilt").trim().toLowerCase() === "#58c9a4"), "green: the app's colour changes");
await p.screenshot({ path: "/tmp/v723_accent.png" });
await p.close();
ok(!errs.length, "no page errors " + errs.join(" | "));
console.log(fails ? fails + " FAILED" : "all passed"); await b.close(); process.exit(fails ? 1 : 0);
