// from the published 7.64 with the tajweed mushaf chosen and its service worker in charge, to the new build
import { chromium } from "playwright-core"; import fs from "fs"; import { spawn, execSync } from "child_process";
const D = "/tmp/up5/app", OLD = process.env.OLD ?? "/home/claude/pub/app"; execSync(`rm -rf /tmp/up5 && mkdir -p /tmp/up5 && cp -r ${OLD} ${D}`);
const srv = spawn("python3", ["coi_server.py", "/tmp/up5", "8792"], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 900));
const ctx = await chromium.launchPersistentContext(fs.mkdtempSync("/tmp/upp-"), { executablePath: process.env.CH, viewport: { width: 420, height: 900 } }); const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => { if (!localStorage.getItem("tasmee.settings")) for (const [k, v] of Object.entries({ "tasmee.page": 562, "tasmee.settings": { showSummary: false, mushaf: "tajweed", theme: "dark" }, "tasmee.v4": true, "tasmee.tour": 1, "tasmee.tjKey": 1 })) localStorage.setItem(k, JSON.stringify(v)); });
const st = () => p.evaluate(() => ({ two: document.querySelectorAll(".two .tj").length, words: document.querySelectorAll(".page.ready .qlines .w").length, sw: !!navigator.serviceWorker.controller, page: localStorage.getItem("tasmee.page") }));
await p.goto("http://localhost:8792/app/"); await p.waitForTimeout(9000); await p.reload(); await p.waitForTimeout(6000); console.log("7.65", await st());
execSync(`rm -rf ${D} && cp -r /tmp/site767/app ${D}`); for (let i = 0; i < 3; i++) { await p.reload(); await p.waitForTimeout(8000); console.log("new", i, await st()); }
await ctx.setOffline(true); srv.kill(); await p.reload().catch((e) => console.log("offline reload", e.message)); await p.waitForTimeout(6000); const z = await st(); console.log("offline", z, errs); await ctx.close(); process.exit(z.two > 0 && !errs.length ? 0 : 1);
