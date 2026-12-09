import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await (await b.newContext({ viewport: { width: 700, height: 420 }, deviceScaleFactor: 2 })).newPage();
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1500);
await p.evaluate(() => { document.body.innerHTML = `<div dir="rtl" style="background:#141C1A;color:#ECE5D3;padding:18px;font:22px/2 Quran">
<div>ختمت القرآن، تقبّل الله منك</div><div>اجتزت اختبار الجوار ✓</div><div>نسخة جديدة متاحة (٧٫٠١)</div>
<div>في قلوبهم شكٌّ وفساد، فزادهم الله شكًّا؛ ولهم عقوبة موجعة: «بسبب كذبهم».</div>
<div style="font-family:Plex">في قلوبهم شكٌّ وفساد، فزادهم الله شكًّا؛ ولهم عقوبة موجعة: «بسبب كذبهم». (Plex)</div></div>`; });
await p.waitForTimeout(600); await p.screenshot({ path: "/tmp/fontchk.png" }); await b.close();
