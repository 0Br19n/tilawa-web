/** an iPhone or an iPad (which says it is a Mac: a «Mac» with a touch screen is one) */
export const isApple = () => { const n = navigator; return /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1); };
