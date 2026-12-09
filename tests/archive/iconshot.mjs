import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args:["--allow-file-access-from-files"] });
const p = await b.newPage({ viewport: { width: 1044, height: 760 } });
await p.goto("file:///home/claude/icons/" + (process.argv[2]||"opts.html")); await p.waitForTimeout(800);
await p.screenshot({ path: process.argv[3]||"opts.png", fullPage: true }); await b.close();
