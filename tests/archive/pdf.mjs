import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage();
await p.goto("file:///home/claude/guide/github.html"); await p.waitForTimeout(1500);
await p.pdf({ path: "/home/claude/guide/github-guide.pdf", format: "A4", printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: '<div style="width:100%;text-align:center;font-size:8pt;color:#8a948f"><span class="pageNumber"></span></div>' });
await b.close();
