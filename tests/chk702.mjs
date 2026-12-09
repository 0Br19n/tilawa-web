import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const errs = [];
async function open(scheme, extra) {
  const p = await (await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1.5, colorScheme: scheme, hasTouch: true })).newPage(); p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([dark, extra]) => {
    window.__k = []; window.Shell = { night: () => dark, theme() {}, setReminders() {}, takeOpen: () => "", takeDone: () => "", keepOn: (v) => window.__k.push(v), autoBackup: () => "" };
    if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.tour", "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const mem = []; for (let x = 553; x <= 604; x++) mem.push(x);
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: true, test: { new: true, near: "quiz", far: "tasmee", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: [], farPages: [562, 563, 564], farDone: [] } }));
    localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 3, reps: 3, test: true, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 3, rounds: 1, day: { key, pages: [582, 583, 584], reps: { 582: 3, 583: 1 } } }));
    localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, days: 30, pos: 128, dayKey: key, dayStart: 121, done: 2, startedAt: Date.now() - 6 * 86400000 }));
    localStorage.setItem("tasmee.reminders", JSON.stringify([{ on: true, h: 5, m: 30, days: [0, 1, 2, 3, 4, 5, 6], kind: "hifz" }]));
    localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify(extra));
  }, [scheme === "dark", extra]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2600); return p;
}
let n = 0; const snap = async (p, name) => { await p.waitForTimeout(450); await p.screenshot({ path: `/tmp/ui/x-${String(++n).padStart(2, "0")}-${name}.png` }); };
const hub = async (p, f) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(350); if (f) { await p.click(`[data-f="${f}"]`); await p.waitForTimeout(450); } };
const step = async (l, f) => { try { await f(); } catch (e) { console.log("SKIP", l, String(e.message).split("\n")[0].slice(0, 120)); } };
let p = await open("dark", {});
await snap(p, "main");
await step("veil", async () => { await p.click("#veil"); await p.waitForTimeout(2800); await snap(p, "veil"); await p.click('#veil-seg [data-v="blind"]'); await p.waitForTimeout(3200); await snap(p, "blind"); await p.click("#veil"); await p.waitForTimeout(400); console.log("veil off:", await p.evaluate(() => [document.body.classList.contains("veiled"), document.body.classList.contains("blind")])); });
await step("bm", async () => { await p.click("#bm-list"); await snap(p, "bookmarks"); });
await step("hub", async () => { await hub(p); await snap(p, "hub"); });
await step("thabit", async () => { await hub(p, "thabit"); await snap(p, "thabit"); });
await step("khatm", async () => { await hub(p, "khatm"); await snap(p, "khatm"); await p.click("#kh-mark"); await p.waitForTimeout(300); await p.click("#kh-back"); await p.waitForTimeout(300); await p.click("#kh-edit"); await p.waitForTimeout(400); await snap(p, "khatmset"); console.log("khatm input:", await p.evaluate(() => { const i = document.querySelector("#sheet-body input"); return i ? [i.type, Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").get.call(i), i.value] : null; })); });
await step("rem", async () => { await hub(p, "rem"); await snap(p, "rem"); await p.click('[data-f="t"]'); await snap(p, "timepick"); await p.click('[data-h="7"]'); await p.click('[data-m="15"]'); await p.click('[data-ap="1"]'); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(300); console.log("reminder:", await p.evaluate(() => [JSON.parse(localStorage.getItem("tasmee.reminders"))[0].h, JSON.parse(localStorage.getItem("tasmee.reminders"))[0].m, document.querySelector('[data-f="t"]').textContent])); });
await step("settings", async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="settings"]'); await snap(p, "settings"); await p.evaluate(() => { document.querySelectorAll("#sheet-body details").forEach((d) => (d.open = true)); document.getElementById("sheet-body").scrollTop = 620; }); await snap(p, "settings2"); });
await step("plan", async () => { await hub(p, "hifz"); await p.click("#hz-edit"); await p.waitForTimeout(400); await p.evaluate(() => (document.getElementById("sheet-body").scrollTop = 520)); await snap(p, "plan2"); await p.evaluate(() => (document.getElementById("sheet-body").scrollTop = 1500)); await snap(p, "plan4"); });
await step("ayah", async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.mouse.move(180, 300); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(900); await p.evaluate(() => (document.getElementById("sheet-body").scrollTop = 260)); await snap(p, "tafsir"); });
console.log("keepOn calls:", await p.evaluate(() => window.__k));
await p.context().close();
p = await open("light", { theme: "light", digits: "en" });
await snap(p, "light-latin"); await step("hubL", async () => { await hub(p); await snap(p, "hub-light-latin"); await hub(p, "khatm"); await snap(p, "khatm-latin"); });
await p.context().close(); await b.close();
console.log(errs.length ? "PAGE ERRORS:\n" + [...new Set(errs)].join("\n") : "no page errors", "· shots", n);
