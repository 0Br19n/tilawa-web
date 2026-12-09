// Screens opened rarely: their code is read the first time one is opened, so the app starts with less to read.
// Each name here stands for the screen's own function (same arguments); it opens the screen once its code is in.
import { errLog, toast } from "./common";

const later = <A extends unknown[]>(name: string, load: () => Promise<(...a: A) => unknown>) => (...a: A): void => {
  load().then((f) => f(...a), (e: unknown) => {
    errLog(`load ${name}: ${(e as Error)?.message ?? e}`);
    toast("تعذّر فتح الصفحة، أعد المحاولة", "err", 3000);
  });
};
/** إعداد ورد الحفظ */
export const hifzSetup = later<Parameters<typeof import("./setup").hifzSetup>>("setup", () => import("./setup").then((m) => m.hifzSetup));
/** خريطة المحفوظ */
export const mapView = later<Parameters<typeof import("./memmap").mapView>>("memmap", () => import("./memmap").then((m) => m.mapView));
/** السجل */
export const historyView = later<Parameters<typeof import("./history").historyView>>("history", () => import("./history").then((m) => m.historyView));
/** أخطائي */
export const reviewView = later<Parameters<typeof import("./history").reviewView>>("history", () => import("./history").then((m) => m.reviewView));
/** التحميلات */
export const downloadsView = later<Parameters<typeof import("./downloads").downloadsView>>("downloads", () => import("./downloads").then((m) => m.downloadsView));
export const reciterDownloads = later<Parameters<typeof import("./downloads").reciterDownloads>>("downloads", () => import("./downloads").then((m) => m.reciterDownloads));
export const drawMushafList = later<Parameters<typeof import("./downloads").drawMushafList>>("downloads", () => import("./downloads").then((m) => m.drawMushafList));
/** التعليمات */
export const tourSheet = later<Parameters<typeof import("./tour").tourSheet>>("tour", () => import("./tour").then((m) => m.tourSheet));
/** what this part does at start: once the app has opened and is idle, the rare screens' code is read ahead, so the
 *  start stays light and opening one later is as quick as before */
export function init() {
  const idle = (f: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 0));
  setTimeout(() => idle(() => { for (const m of [() => import("./setup"), () => import("./memmap"), () => import("./history"), () => import("./downloads"), () => import("./tour")]) m().catch(() => {}); }), 6000);
}
