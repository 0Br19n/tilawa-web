// 7.33 (the owner, 12-22): the screen is kept on only while a recitation is listened to (not while the reciter's voice
// plays, nor after a touch); the settings are short: a line under an option at most, the credits folded away.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const n = 16000 * 3, wav = Buffer.alloc(44 + n * 2); wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
const p = await b.newPage({ viewport: { width: 360, height: 740 } }); p.setDefaultTimeout(8000);
p.on("pageerror", (e) => errs.push(e.message));
await p.route("**/everyayah.com/**", (r) => r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }));
await p.addInitScript(() => {
  window.__k = []; window.__note = [];
  window.Shell = { keepOn: (v) => window.__k.push(v), listening: () => {}, listening2: (...a) => window.__note.push(a), night: () => true, theme() {}, setReminders() {}, takeOpen: () => "", takeDone: () => "" };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1"); localStorage.setItem("tasmee.askedMadina", "1");
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
const k = () => p.evaluate(() => window.__k.slice());
// 1. the screen
let v = await k();
ok(v.length >= 1 && v.at(-1) === false && !v.includes(true), "the app just opened, nothing recited: the screen is left to the phone's own timeout: " + JSON.stringify(v));
await p.mouse.click(180, 300); await p.waitForTimeout(500);
ok(!(await k()).includes(true), "a touch on the page does not keep the screen on");
await p.mouse.click(180, 300); await p.waitForTimeout(500); // (the bars back)
await p.click("#mic");
await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
ok((await k()).at(-1) === true, "the microphone open: the screen is kept on");
await p.waitForTimeout(600);
await p.click("#mic");
await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.body.classList.contains("live"), null, { timeout: 20000 });
await p.waitForTimeout(600);
ok((await k()).at(-1) === false, "the microphone closed: the screen is let go again");
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
// the reciter's voice playing does not hold the screen
const before = (await k()).length;
await p.click('#dock [data-open="listen"]'); await p.waitForTimeout(500);
await p.click("#ls-go").catch(() => {}); await p.waitForTimeout(1500);
const playing = await p.evaluate(() => window.__note.some((a) => a[3] === true));
ok(playing, "the reciter's voice plays (the notification is told so)");
ok(!(await k()).slice(before).includes(true), "while the reciter's voice plays the screen is not held (the listening goes on with the screen off)");
await p.evaluate(() => window.onPlayerAction?.("stop")); await p.waitForTimeout(400);
// 2. the settings
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
await p.click('[data-open="settings"]'); await p.waitForTimeout(500);
const st = await p.evaluate(() => {
  const vis = (e) => !!e.offsetParent;
  const smalls = [...document.querySelectorAll("#sheet .set small")].filter(vis).map((e) => e.textContent.trim());
  const lines = [...document.querySelectorAll("#sheet .set small")].filter(vis).map((e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)));
  return { smalls, lines, rows: [...document.querySelectorAll("#sheet .set")].filter(vis).length, h: document.getElementById("sheet-body").scrollHeight, heads: [...document.querySelectorAll("#sheet h3")].map((e) => e.textContent), about: !!document.querySelector("#sheet details.more:not([open]) p.note"), mode: !!document.getElementById("mode-open"), ver: document.querySelector("#sheet .ver")?.textContent ?? "" };
});
console.log(JSON.stringify(st));
ok(st.smalls.every((t) => t.length <= 60) && Math.max(0, ...st.lines) <= 2, "every line under an option is short (two lines at most at a phone's width): the longest " + Math.max(0, ...st.smalls.map((t) => t.length)) + " letters");
ok(st.smalls.length <= 7, "few options carry a line under them (those folded away counted): " + st.smalls.length);
ok(st.heads.join("|") === "المصحف|التلاوة والسماع|بياناتك", "three sections: " + st.heads.join("|"));
ok(st.about && /الإصدار/.test(st.ver), "the credits are folded under «عن التطبيق», the version stays in sight");
ok(st.mode, "«وضع القراءة» keeps its row, one line");
ok(st.h <= 1300, "the sheet is shorter than before (1669): " + st.h);
await p.screenshot({ path: "/tmp/v733-settings.png" });
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
await p.click("#pron"); await p.waitForTimeout(450);
const md = await p.evaluate(() => [...document.querySelectorAll("#sheet .set small")].map((e) => [e.textContent.trim().length, Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))]));
ok(md.every(([, l]) => l <= 2), "«وضع القراءة»: each note two lines at most: " + JSON.stringify(md));
await p.screenshot({ path: "/tmp/v733-mode.png" });
ok(!errs.length, "no page errors: " + errs.join(" | "));
console.log(fails ? `FAILED ${fails}` : "ALL PASSED");
await b.close(); process.exit(fails ? 1 : 0);
