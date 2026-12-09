// pictures of three proposed changes, for approval (nothing here changes the app)
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await (await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
await p.addInitScript(() => {
  window.Shell = { night: () => true, theme() {}, setReminders() {}, takeOpen: () => "", saveBackup() {}, openBackup() {}, autoBackup() {} };
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = []; for (let x = 553; x <= 604; x++) mem.push(x);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: true, test: { new: true, near: "quiz", far: "tasmee", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: [], farPages: [562, 563, 564, 565, 566, 567, 568, 569, 570, 571], farDone: [562, 563, 564, 565, 566, 567, 568, 569, 570, 571] } }));
  localStorage.setItem("tasmee.page", "3");
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2800);
const shot = (n, clip) => p.screenshot({ path: `/tmp/mock/${n}.png`, ...(clip ? { clip } : {}) });
// A: the dock, before and after
await shot("dock-before", { x: 0, y: 640, width: 360, height: 140 });
await p.addStyleTag({ content: `.dk{display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:4px}.dk span{position:static!important;width:auto!important;height:auto!important;clip:auto!important;overflow:visible!important;font-size:10.5px;line-height:1}` });
await p.waitForTimeout(300); await shot("dock-after", { x: 0, y: 640, width: 360, height: 140 }); await shot("main-after");
// B: ورد الحفظ, now and as proposed
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500); await shot("hifz-before");
await p.evaluate(() => {
  const I = { book: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>', layers: '<path d="M12 4l8 4.5-8 4.5-8-4.5L12 4zM4 13l8 4.5 8-4.5"/>', rep: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>' };
  const ic = (k) => `<svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round">${I[k]}</svg>`;
  const row = (icon, t, s, state, btns, done) => `<div style="background:var(--tile);border:1px solid var(--hair);border-radius:18px;padding:13px 14px;margin-bottom:10px;${done ? "opacity:.62" : ""}">
    <div style="display:flex;align-items:center;gap:12px"><span style="width:40px;height:40px;border-radius:50%;border:1px solid var(--hair);display:grid;place-items:center;color:var(--gilt);flex:none">${ic(icon)}</span>
      <span style="flex:1;min-width:0"><b style="display:block;font-size:16px">${t}</b><small style="color:var(--soft);font-size:12.5px">${s}</small></span>${btns}</div>
    <div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px;padding-top:9px;border-top:1px solid var(--hair);font-size:12.5px;color:var(--soft)"><span>${state}</span><span style="color:var(--gilt)">تعديل يدوي ‹</span></div></div>`;
  const pill = (t, primary) => `<span style="flex:none;padding:8px 15px;border-radius:999px;font-size:13.5px;font-weight:600;${primary ? "background:var(--gilt);color:#17130a" : "border:1px solid var(--gilt);color:var(--gilt)"}">${t}</span>`;
  const tick = `<span style="width:36px;height:36px;border-radius:50%;background:var(--gilt);color:#17130a;display:grid;place-items:center;flex:none">${ic("check")}</span>`;
  const top = document.querySelector("#sheet-body .ring-row").outerHTML;
  document.getElementById("sheet-body").innerHTML = top
    + row("book", "الجديد", "صفحة ٥٥٢", "قرأتها ٢ من ٥ · ثم تسميعها", pill("أتممت") + '<span style="width:6px"></span>' + pill("أكمل", true))
    + row("layers", "الجوار", "ص ٥٥٧–٥٦١", "لم تُقرأ بعد · ثم اختبار ٣ أسئلة", pill("أتممت") + '<span style="width:6px"></span>' + pill("اقرأ", true))
    + row("rep", "المراجعة", "ص ٥٦٢–٥٧١", "قُرئت ✓ · بقي تسميع ١٠ صفحات", pill("سمّع", true))
    + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px"><button class="btn">المحفوظ</button><button class="btn">إعدادات الخطة</button></div>`;
});
await p.waitForTimeout(300); await shot("hifz-after");
// C: the eye, with the two ways of hiding shown and switchable
await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(400);
await p.click("#veil"); await p.waitForTimeout(3600);
const seg = (on) => p.evaluate((on) => { document.getElementById("mk")?.remove(); const d = document.createElement("div"); d.id = "mk"; d.style.cssText = "position:fixed;top:64px;left:0;right:0;display:flex;justify-content:center;z-index:9"; d.innerHTML = `<div class="seg" style="box-shadow:0 6px 18px rgba(0,0,0,.3);border:1px solid var(--hair)"><button class="${on === 0 ? "on" : ""}">إخفاء الآيات</button><button class="${on === 1 ? "on" : ""}">بلا مصحف</button></div>`; document.body.appendChild(d); }, on);
await seg(0); await p.waitForTimeout(300); await shot("eye-hidden");
await p.click("#veil"); await p.waitForTimeout(3600); await seg(1); await p.waitForTimeout(300); await shot("eye-blind");
await b.close();
