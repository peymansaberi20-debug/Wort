/**
 * لایهٔ سراسری چاپ — تنها منطق چاپ برنامه
 *
 *  • runPrint(): همهٔ دکمه‌های پرینتر (PrintPreview مشترک، چاپ جدول خانوادهٔ واژگان و هر تمرین آینده) از همین‌جا چاپ می‌گیرند.
 *    window.print() هم‌زمان با کلیک صدا زده می‌شود (لازمهٔ Safari/iOS)، جهت A4 (عمودی/افقی) پویا تنظیم می‌شود،
 *    پس‌زمینه سفید می‌شود و در وب‌اپِ نصب‌شده روی iOS (که window.print() در آن اغلب کار نمی‌کند)
 *    برگه در یک پنجرهٔ تازه باز می‌شود تا از آنجا چاپ / Share → Print شود.
 *  • ensurePrintCss(): یک بار CSS مشترک پیش‌نمایش و چاپ را تزریق می‌کند. زمینهٔ سفید، رنگ نوشته‌ها حفظ می‌شود، مستقل از تم برنامه.
 *  • installPrintLayer(): رویدادهای before/afterprint را می‌گیرد تا حتی چاپ‌های بی‌واسطه (Ctrl+P) هم سفید شوند.
 *  قوانین سراسری (همیشه، در همهٔ چاپ‌ها): ۱) سرصفحه در همهٔ صفحه‌ها تکرار می‌شود (thead)؛ ۲) فونت سرصفحه حداکثر یکی‌دو شماره بزرگ‌تر از متن؛
 *  ۳) هر مبحث/سطح از صفحهٔ تازه (PrintPreview sections / data-print-section)؛ ۴) آلمانی چپ‌چین LTR و فارسی راست‌چین RTL (applyPrintDirections).\n *  قرارداد برای تمرین/صفحهٔ تازه: ریشهٔ برگه را با <PrintPreview> (trainerUI) بساز؛ یا ریشهٔ سفارشی را
 *  data-print-root بده و نوار بالایش را از <PrintBar/> بگیر. هیچ CSS چاپ جداگانه‌ای لازم نیست.
 */

import { useSyncExternalStore } from 'react';

const GLOBAL_STYLE_ID = 'wpr-global-print-css';
const PAGE_STYLE_ID = 'wpr-page-style';


/* ───────────── اندازهٔ فونت چاپ (سراسری، ماندگار) ─────────────
 * یک ضریب برای همهٔ چاپ‌ها در localStorage ذخیره می‌شود؛ دکمه‌های A− / A+ در PrintBar (همان پیش‌نمایش)
 * آن را عوض می‌کنند و نتیجه همان لحظه در برگه دیده می‌شود. پیش‌فرض کمی درشت‌تر از قبل است. */
export const PRINT_SCALE_DEFAULT = 1.15;
export const PRINT_SCALE_MIN = 0.8;
export const PRINT_SCALE_MAX = 2;
export const PRINT_SCALE_STEP = 0.1;
const PRINT_BASE_ZOOM = 0.88; // zoom پایهٔ برگه (قبلاً ثابت .88)
const SCALE_KEY = 'wpr-font-scale';

const clampScale = (v: number): number => Math.min(PRINT_SCALE_MAX, Math.max(PRINT_SCALE_MIN, Math.round(v * 100) / 100));
const loadScale = (): number => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SCALE_KEY) : null;
    const n = raw ? parseFloat(raw) : NaN;
    return Number.isFinite(n) ? clampScale(n) : PRINT_SCALE_DEFAULT;
  } catch { return PRINT_SCALE_DEFAULT; }
};
let printScale = loadScale();
const scaleListeners = new Set<() => void>();

export const getPrintScale = (): number => printScale;
/** متغیرهای CSS مربوط به اندازهٔ فونت را روی <html> می‌گذارد (برای پیش‌نمایش و چاپ) */
export const applyPrintScaleVars = (el: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null): void => {
  if (!el) return;
  el.style.setProperty('--wpr-fs', String(printScale));
  el.style.setProperty('--wpr-zoom-eff', String(Math.round(PRINT_BASE_ZOOM * printScale * 1000) / 1000));
};
export const setPrintScale = (v: number): void => {
  const nv = clampScale(v);
  if (nv === printScale) return;
  printScale = nv;
  try { localStorage.setItem(SCALE_KEY, String(nv)); } catch { /* ignore */ }
  applyPrintScaleVars();
  scaleListeners.forEach(f => f());
};
export const stepPrintScale = (dir: 1 | -1): void => setPrintScale(printScale + dir * PRINT_SCALE_STEP);
const subscribeScaleView = (cb: () => void): (() => void) => { scaleListeners.add(cb); return () => { scaleListeners.delete(cb); }; };
const subscribePrintScale = (cb: () => void): (() => void) => { scaleListeners.add(cb); return () => { scaleListeners.delete(cb); }; };
/** هوک React: ضریب فعلی فونت چاپ؛ با تغییر آن، کامپوننت دوباره رندر می‌شود */
export const usePrintScale = (): number => useSyncExternalStore(subscribePrintScale, getPrintScale, getPrintScale);

/* ───────────── جهت برگه (عمودی/افقی) و «Adjust to» (جاکردن در صفحه) — سراسری، ماندگار ─────────────
 * جهت: دکمهٔ ▭/▯ در PrintBar؛ در پیش‌نمایش همان لحظه عوض می‌شود و runPrint همان را به @page می‌دهد.
 * جاکردن (مثل Fit to در اکسل): 'width' = اگر محتوا از پهنای برگه بیرون زد کوچک می‌شود؛ 'page' = پهنا و ارتفاع هر برگه/جدول
 * در یک صفحه جا شود؛ 'off' = بدون تغییر. فقط کوچک می‌کند، هرگز بزرگ نمی‌کند. */
export type PrintFitMode = 'width' | 'page' | 'off';
const ORI_KEY = 'wpr-landscape';
const FIT_KEY = 'wpr-fit-mode';
const lsGet = (k: string): string | null => { try { return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null; } catch { return null; } };
const lsSet = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

let printLandscape = lsGet(ORI_KEY) === '1';
let printFit: PrintFitMode = ((v: string | null): PrintFitMode => (v === 'page' || v === 'off' ? v : 'width'))(lsGet(FIT_KEY));
const viewListeners = new Set<() => void>();
const notifyView = (): void => viewListeners.forEach(f => f());
const subscribeView = (cb: () => void): (() => void) => { viewListeners.add(cb); return () => { viewListeners.delete(cb); }; };

export const getPrintLandscape = (): boolean => printLandscape;
export const setPrintLandscape = (v: boolean): void => {
  if (v === printLandscape) return;
  printLandscape = v; lsSet(ORI_KEY, v ? '1' : '0'); notifyView();
};
export const togglePrintLandscape = (): void => setPrintLandscape(!printLandscape);
export const usePrintLandscape = (): boolean => useSyncExternalStore(subscribeView, getPrintLandscape, getPrintLandscape);

export const getPrintFit = (): PrintFitMode => printFit;
export const setPrintFit = (m: PrintFitMode): void => {
  if (m === printFit) return;
  printFit = m; lsSet(FIT_KEY, m); notifyView();
};
export const cyclePrintFit = (): void => setPrintFit(printFit === 'width' ? 'page' : printFit === 'page' ? 'off' : 'width');
export const usePrintFit = (): PrintFitMode => useSyncExternalStore(subscribeView, getPrintFit, getPrintFit);

/** ابعاد محتوای قابل‌چاپ A4 (mm) = کاغذ منهای حاشیه‌های @page */
const PAPER_MM = { portrait: { w: 184, h: 271 }, landscape: { w: 281, h: 191 } };
/** پهنای محتوای قابل‌چاپ به px (۹۶dpi): عمودی ≈ ۶۹۵، افقی ≈ ۱۰۶۲ */
export const PRINT_PAPER_PX = { portrait: Math.round(184 * 96 / 25.4), landscape: Math.round(281 * 96 / 25.4) };

/** ضریب کوچک‌کردن یک برگه/جدول (≤ ۱). نسبت‌محور است، پس به zoom/transform پیش‌نمایش وابسته نیست */
function measureFit(sheet: HTMLElement, mode: PrintFitMode, landscape: boolean): number {
  const sr = sheet.getBoundingClientRect();
  if (sr.width < 20 || sr.height < 1) return 1;
  let left = sr.left, right = sr.right;
  sheet.querySelectorAll<HTMLElement>('*').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.left < left) left = r.left;
    if (r.right > right) right = r.right;
  });
  let f = Math.min(1, sr.width / (right - left));
  if (mode === 'page' && !sheet.querySelector('.wpr-write')) {
    const d = landscape ? PAPER_MM.landscape : PAPER_MM.portrait;
    const target = d.h / d.w;            // نسبت ارتفاع/پهنای ناحیهٔ چاپ
    const actual = sr.height / sr.width; // نسبت فعلی محتوا
    if (actual > target) f = Math.min(f, target / actual);
  }
  if (f >= 0.995) return 1;
  return Math.max(0.3, Math.floor(f * 0.98 * 1000) / 1000); // ۲٪ حاشیهٔ ایمنی
}

/** متغیر --wpr-fit را روی هر برگه (.wpr-sheet) و جدول خانوادهٔ واژگان (.wf-table) می‌گذارد */
export function applyPrintFit(root: HTMLElement, mode: PrintFitMode = printFit, landscape: boolean = printLandscape): void {
  applyPrintFitOnly(root, mode, landscape);
  applyPrintBreaks(root, landscape);
}
function applyPrintFitOnly(root: HTMLElement, mode: PrintFitMode, landscape: boolean): void {
  const sheets = Array.from(root.querySelectorAll<HTMLElement>('.wpr-sheet, .wf-table'));
  sheets.forEach(el => el.style.removeProperty('--wpr-fit'));
  if (mode === 'off') return;
  const fits = sheets.map(el => measureFit(el, mode, landscape)); // اول همه را اندازه بگیر، بعد بنویس
  sheets.forEach((el, i) => { if (fits[i] < 1) el.style.setProperty('--wpr-fit', String(fits[i])); });
}


/** صفحه‌بندی هوشمند مبحث/سطح‌ها: پشت‌سرهم می‌آیند؛ اگر بخش بعدی در باقی‌ماندهٔ صفحهٔ جاری کامل جا نشود (حتی کمی بیرون بزند)
 * کلِ آن بخش از بالای صفحهٔ بعد شروع می‌شود (data-brk). پهنای پیش‌نمایش = پهنای چاپ است، پس ارتفاع‌ها به‌صورت نسبت (ارتفاع/پهنا) به چاپ برگردانده می‌شوند. */
export function applyPrintBreaks(root: HTMLElement, landscape: boolean = printLandscape): void {
  const d = landscape ? PAPER_MM.landscape : PAPER_MM.portrait;
  const wPx = landscape ? PRINT_PAPER_PX.landscape : PRINT_PAPER_PX.portrait;
  const pageH = d.h * 96 / 25.4;
  type U = { el: HTMLElement; sheet: HTMLElement; k: number };
  const units: U[] = [];
  root.querySelectorAll<HTMLElement>('.wpr-page.wpr-sec').forEach(el => { const sh = el.querySelector<HTMLElement>('.wpr-sheet'); if (sh) units.push({ el, sheet: sh, k: 1 }); });
  root.querySelectorAll<HTMLElement>('.wf-group').forEach(el => { const sh = el.querySelector<HTMLElement>('.wf-table'); if (sh) units.push({ el, sheet: sh, k: 0.9 }); }); // چاپ wf با zoom .9
  root.querySelectorAll<HTMLElement>('[data-print-section]').forEach(el => units.push({ el, sheet: el, k: 1 }));
  units.forEach(u => u.el.removeAttribute('data-brk'));
  if (units.length < 2) return;
  const meas = units.map(u => {
    const r = u.sheet.getBoundingClientRect();
    if (r.width < 20) return null;
    const th = u.sheet.querySelector('thead');
    const hh = th ? th.getBoundingClientRect().height / r.width * wPx * u.k : 0;
    return { h: r.height / r.width * wPx * u.k, hh: Math.min(hh, pageH * 0.3) };
  });
  let cursor = 0;
  units.forEach((u, i) => {
    const m = meas[i];
    if (!m) return;
    if (i > 0 && cursor > 1 && cursor + m.h > pageH - 10) { u.el.setAttribute('data-brk', ''); cursor = 0; }
    cursor += m.h;
    let guard = 0;
    while (cursor > pageH && guard++ < 200) cursor = cursor - pageH + m.hh; // هر صفحهٔ ادامه، سرصفحهٔ تکراری دارد
  });
}

/** روی ریشهٔ چاپ نصب می‌شود: با تغییر جهت/حالت جاکردن/فونت/محتوا/اندازهٔ پنجره دوباره محاسبه می‌کند */
export function watchPrintFit(root: HTMLElement): () => void {
  let raf = 0, raf2 = 0;
  const kick = () => {
    if (raf || raf2) return;
    raf = requestAnimationFrame(() => { raf = 0; raf2 = requestAnimationFrame(() => { raf2 = 0; applyPrintFit(root); }); });
  };
  kick();
  const unsub = [subscribeView(kick), subscribeScaleView(kick)];
  window.addEventListener('resize', kick);
  try { (document as any).fonts?.ready?.then(kick); } catch { /* ignore */ }
  let mo: MutationObserver | null = null;
  if (typeof MutationObserver !== 'undefined') {
    mo = new MutationObserver(kick);
    mo.observe(root, { childList: true, subtree: true, characterData: true });
  }
  return () => {
    unsub.forEach(u => u()); window.removeEventListener('resize', kick); mo?.disconnect();
    if (raf) cancelAnimationFrame(raf); if (raf2) cancelAnimationFrame(raf2);
  };
}

/** @page با شمارهٔ صفحهٔ «x از y» در پایین وسط (Chrome/Edge: margin box؛ مرورگری که پشتیبانی نکند آن را نادیده می‌گیرد) */
const pageCss = (landscape: boolean): string =>
  `@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: ${landscape ? '8mm 8mm 11mm' : '13mm'}; ` +
  `@bottom-center { content: "صفحه " counter(page) " از " counter(pages); font: 400 9pt/1 sans-serif; color: #000; direction: ltr; unicode-bidi: plaintext; } }`;

export const PRINT_PREVIEW_CSS = `
/* ───── پیش‌نمایش روی صفحه: سفید و بی‌رنگ ───── */
.wpr-screen { position: fixed; inset: 0; z-index: 1000; background: #fff; color: #000; color-scheme: light; overflow-y: auto; -webkit-overflow-scrolling: touch; }
.wpr-bar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 4px; padding: 6px 12px; padding-top: max(6px, env(safe-area-inset-top)); background: #fff; border-bottom: 1px solid #000; }
.wpr-bar button[data-ico] { color: #000 !important; }
.wpr-bar button[data-ico]:hover { color: #000 !important; opacity: .65; }
.wpr-bar button[data-ico="orient"] { --o: 81; }
.wpr-bar button[data-ico="fit"] { --o: 81.5; }
.wpr-bar button[data-ico="zoomOut"] { --o: 82; }
.wpr-bar button[data-ico="zoomIn"] { --o: 84; }
/* پهنای برگهٔ پیش‌نمایش = پهنای واقعی ناحیهٔ چاپ A4 (۱۸۴mm / افقی ۲۸۱mm + padding و حاشیه)؛ روی صفحهٔ کوچک روان می‌شود */
.wpr-pages { max-width: calc(184mm + 114px); margin: 18px auto 48px; padding: 0 10px; }
.wpr-landscape .wpr-pages { max-width: calc(281mm + 114px); }
.wpr-page { background: #fff; color: #000; padding: 42px 46px; min-height: 1010px; border: 1px solid #000; margin-bottom: 20px; }
.wpr-landscape .wpr-page { min-height: 700px; }
.wpr-head { border-bottom: 1.5px solid #000; padding-bottom: 8px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.wpr-title { font-size: 14px; font-weight: 700; line-height: 1.35; }
.wpr-meta { font-size: 11px; font-weight: 400; }
/* قانون سراسری: سرصفحه هرگز بیش از یکی‌دو شماره از متن بزرگ‌تر نیست (متن برگه ≈ ۱۲–۱۳px) */
.wpr-head { font-size: 13px; }
/* عنوان/متا مخلوط آلمانی-فارسی است: پایهٔ هر خط از اولین نویسهٔ قوی */
.wpr-title, .wpr-meta { unicode-bidi: plaintext; }
/* ───── برگهٔ سراسری: سرصفحه در thead است تا در همهٔ صفحه‌های چاپ تکرار شود ───── */
.wpr-sheet { width: 100%; border-collapse: collapse; table-layout: fixed; zoom: calc(var(--wpr-zoom-eff, .88) * var(--wpr-fit, 1)); }
.wpr-sheet > thead { display: table-header-group; }
.wpr-sheet > thead > tr > td, .wpr-sheet > tbody > tr > td { padding: 0 !important; border: 0 !important; vertical-align: top; text-align: start; }
.wpr-page li { break-inside: avoid; page-break-inside: avoid; }
/* فقط «زمینه» سفید می‌شود: پس‌زمینه/گرادیان/سایه حذف می‌شود (روی کاغذ سفید = زمینهٔ سفید). رنگ نوشته‌ها دست‌نخورده می‌ماند. حاشیه‌ها مشکی. */
.wpr-screen .wpr-page, .wpr-screen .wpr-page * { background-color: transparent !important; background-image: none !important; border-color: #000 !important; box-shadow: none !important; text-shadow: none !important; }
/* رنگ نوشته‌ها از تم/حالت تیره تأثیر نگیرد: توکن‌های رنگ همان پالت «کاغذ و جوهر» روشن (فقط داخل برگهٔ چاپ). رنگ‌های ثابت (der/die/das، حالت‌های A/D/G) هم همان نسخهٔ روشن. */
.wpr-screen { --c-page: #F6F2EA; --c-card: #FFFDF8; --c-sunken: #F0EBDF; --c-ink: #1F2328; --c-muted: #5E594F; --c-subtle: #857E70; --c-line: #E4DCCB; --c-primary: #1F5F5B; --c-primary-solid: #1F5F5B; --c-primary-strong: #174744; --c-primary-soft: #E3EEEA; --c-accent: #C4572F; --c-accent-solid: #C4572F; --c-accent-soft: #F8E6DC; --c-on-accent: #FFFFFF; --c-danger: #B3261E; --c-danger-soft: #FBE9E7; }
html .wpr-screen .vp-case-a { color: #f97316; text-decoration-color: #f97316; }
html .wpr-screen .vp-case-d { color: #15803d; text-decoration-color: #15803d; }
html .wpr-screen .vp-case-g { color: #1fb9e6; text-decoration-color: #1fb9e6; }
/* تنها استثنا: نوشتهٔ سفید که روی زمینهٔ حذف‌شده می‌ماند و روی کاغذ دیده نمی‌شد */
.wpr-screen .wpr-page .text-white, .wpr-screen .wpr-page .text-on-accent { color: #000 !important; }
/* خط‌کشی نوشتن (روی صفحه ارتفاع ثابت؛ در چاپ تا انتهای A4 پر می‌شود، فاصلهٔ ۹ میلی‌متر) */
.wpr-screen .wpr-page .wpr-write { background-image: repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--wpr-gap, 9mm) - 1px), #000 calc(var(--wpr-gap, 9mm) - 1px), #000 var(--wpr-gap, 9mm)) !important; background-origin: content-box; }
.wpr-screen, .wpr-screen * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

/* ───── جهت متن: آلمانی همیشه چپ‌به‌راست و چپ‌چین، فارسی همیشه راست‌به‌چپ و راست‌چین (JS: applyPrintDirections جهت را از اولین حرف قوی می‌گذارد) ───── */
.wpr-screen [dir="ltr"], [data-print-root] [dir="ltr"] { text-align: left; }
.wpr-screen [dir="rtl"], [data-print-root] [dir="rtl"] { text-align: right; }
/* هر مبحث/سطح جدا از صفحهٔ تازه: ریشه‌ای که data-print-section دارد */
/* مبحث/سطح‌ها پشت‌سرهم می‌آیند؛ فقط وقتی بخشی در صفحهٔ جاری جا نشود (applyPrintBreaks) data-brk می‌گیرد و از بالای صفحهٔ بعد شروع می‌شود */
[data-print-section][data-brk], .wpr-page[data-brk], .wf-group[data-brk] { break-before: page; page-break-before: always; }

/* ───── چاپ ───── */
@media print {
  /* پوستهٔ برنامه روی :root/html/body رنگ !important داخل @layer base دارد؛ override باید همان‌جا و هم‌وزن باشد */
  @layer base {
    :root[data-theme="light"], :root[data-theme="dark"], html[data-theme], body[data-theme], html, body {
      background: #fff !important; color: #000 !important; color-scheme: light;
    }
  }
  html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; }
  /* همه چیز جز ریشهٔ فعال چاپ حذف می‌شود (ارتفاع صفر ← صفحهٔ خالی نمی‌سازد) */
  html body > *:not([data-print-root]) { display: none !important; }
  html body > [data-print-root][data-wpr-suppressed] { display: none !important; }
  html body > .wpr-screen { display: block !important; position: static !important; inset: auto !important; height: auto !important; background: #fff !important; overflow: visible !important; }
  .wpr-bar { display: none !important; }
  .wpr-pages { max-width: none; margin: 0; padding: 0; }
  .wpr-page { border: 0 !important; margin: 0 !important; padding: 0 !important; min-height: 0 !important; }
  .wpr-page:not(:last-child) { page-break-after: always; break-after: page; }
  .wpr-page.wpr-sec:has(+ .wpr-page.wpr-sec) { page-break-after: auto; break-after: auto; }
  .wpr-sheet > thead { display: table-header-group !important; }
  .wpr-sheet > tfoot { display: table-footer-group; }
  .wpr-sheet > thead, .wpr-sheet > thead > tr { break-inside: avoid; page-break-inside: avoid; }
  /* صفحه‌ای که <WriteLines/> دارد: ارتفاع دقیق A4 عمودی منهای حاشیه‌ها */
  .wpr-page:has(.wpr-write) { display: flex; flex-direction: column; height: 271mm; overflow: hidden; }
  .wpr-landscape .wpr-page:has(.wpr-write) { height: 191mm; }
  /* برگهٔ نوشتن یک‌صفحه‌ای است: جدول به ستون flex تبدیل می‌شود تا خط‌ها تا پایین صفحه پر شوند */
  .wpr-page:has(.wpr-write) .wpr-sheet, .wpr-page:has(.wpr-write) .wpr-sheet > tbody, .wpr-page:has(.wpr-write) .wpr-sheet > tbody > tr, .wpr-page:has(.wpr-write) .wpr-sheet > tbody > tr > td { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
  .wpr-page:has(.wpr-write) .wpr-sheet > thead { display: block; }
  .wpr-page:has(.wpr-write) .wpr-sheet > thead > tr, .wpr-page:has(.wpr-write) .wpr-sheet > thead > tr > td { display: block; }
  .wpr-page:has(.wpr-write) .wpr-write { height: auto !important; flex: 1 1 auto; min-height: 40mm; }
}
`;


/* ───────────── جهت متن (آلمانی چپ‌چین LTR / فارسی راست‌چین RTL) ───────────── */
const FA_CH = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LAT_CH = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u1E9E]/;
/** اولین حرف قوی تعیین می‌کند: فارسی → rtl، لاتین/آلمانی → ltr؛ ارقام و علائم بی‌طرف‌اند */
export const detectDir = (text: string): 'ltr' | 'rtl' | null => {
  for (const ch of text) {
    if (FA_CH.test(ch)) return 'rtl';
    if (LAT_CH.test(ch)) return 'ltr';
  }
  return null;
};
const DIR_SKIP = new Set(['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'BUTTON', 'svg', 'SVG', 'TH']);
/** جهت و تراز هر عنصرِ دارای متن مستقیم را بر پایهٔ زبان همان متن می‌گذارد (عنصرهای دارای data-print-dir="keep" و نوار بالا دست‌نخورده می‌مانند) */
export function applyPrintDirections(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('*').forEach(el => {
    if (DIR_SKIP.has(el.tagName) || el.closest('.wpr-bar, svg, [data-print-dir="keep"]')) return;
    let own = '';
    el.childNodes.forEach(n => { if (n.nodeType === 3) own += n.nodeValue || ''; });
    const d = detectDir(own);
    if (!d) return;
    if (el.getAttribute('dir') !== d) el.setAttribute('dir', d);
    const al = d === 'ltr' ? 'left' : 'right';
    if (el.style.textAlign !== al) el.style.textAlign = al;
  });
}
/** روی ریشهٔ چاپ نصب می‌شود؛ با تغییر محتوا دوباره اعمال می‌کند. تابع پاک‌سازی برمی‌گرداند */
export function watchPrintDirections(root: HTMLElement): () => void {
  let raf = 0;
  const run = () => { raf = 0; applyPrintDirections(root); };
  run();
  if (typeof MutationObserver === 'undefined') return () => undefined;
  const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(run); });
  mo.observe(root, { childList: true, subtree: true, characterData: true });
  return () => { mo.disconnect(); if (raf) cancelAnimationFrame(raf); };
}

/** CSS مشترک را یک بار در <head> می‌گذارد */
export function ensurePrintCss(): void {
  if (typeof document === 'undefined') return;
  applyPrintScaleVars();
  if (document.getElementById(GLOBAL_STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = GLOBAL_STYLE_ID;
  st.textContent = PRINT_PREVIEW_CSS;
  document.head.appendChild(st);
}

const setPageStyle = (landscape: boolean): void => {
  let st = document.getElementById(PAGE_STYLE_ID) as HTMLStyleElement | null;
  if (!st) { st = document.createElement('style'); st.id = PAGE_STYLE_ID; document.head.appendChild(st); }
  st.textContent = pageCss(landscape);
};
const clearPageStyle = (): void => { document.getElementById(PAGE_STYLE_ID)?.remove(); };

const isIosStandalone = (): boolean => {
  try {
    const ua = navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
    const standalone = (navigator as any).standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
    return ios && standalone;
  } catch { return false; }
};

const escHtml = (s: string): string => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** وب‌اپ iOS: window.print() اغلب بی‌اثر است → برگه در پنجرهٔ تازه باز می‌شود (باید هم‌زمان با کلیک صدا زده شود) */
function printInNewWindow(title: string, landscape: boolean): boolean {
  const roots = Array.from(document.querySelectorAll<HTMLElement>('[data-print-root]:not([data-wpr-suppressed])'));
  const root = roots[roots.length - 1];
  if (!root) return false;
  const w = window.open('', '_blank');
  if (!w) return false;
  const clone = root.cloneNode(true) as HTMLElement;
  clone.classList.toggle('wpr-landscape', landscape);
  clone.querySelectorAll<HTMLElement>('[style*="transform"]').forEach(e => { e.style.transform = 'none'; e.style.width = 'auto'; e.style.height = 'auto'; });
  const heads = Array.from(document.head.querySelectorAll('link[rel="stylesheet"], style')).map(n => n.outerHTML).join('\n');
  // دکمهٔ ✕ داخل خودِ پنجرهٔ تازه عمل کند (حتی وقتی برنامهٔ اصلی در پس‌زمینه متوقف است)
  clone.querySelector('.wpr-bar [data-ico="close"]')?.setAttribute('onclick', 'window.close()');
  const page = pageCss(landscape);
  w.document.open();
  w.document.write(`<!doctype html><html lang="fa" dir="rtl" class="${escHtml(document.documentElement.className)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)}</title>${heads}<style id="${PAGE_STYLE_ID}">${page}</style><style>html,body{background:#fff!important;margin:0}html{--wpr-fs:${printScale};--wpr-zoom-eff:${Math.round(PRINT_BASE_ZOOM * printScale * 1000) / 1000}}</style></head><body>${clone.outerHTML}</body></html>`);
  w.document.close();
  const bar = w.document.querySelector('.wpr-bar');
  bar?.querySelector('[data-ico="print"]')?.addEventListener('click', () => { try { w.print(); } catch { /* ignore */ } });
  bar?.querySelector('[data-ico="close"]')?.addEventListener('click', () => { try { w.close(); } catch { /* ignore */ } });
  // دکمه‌های اندازهٔ فونت داخل پنجرهٔ تازه (React آن‌جا نیست)
  const bump = (dir: 1 | -1) => {
    stepPrintScale(dir);
    applyPrintScaleVars(w.document.documentElement);
  };
  bar?.querySelector('[data-ico="zoomOut"]')?.addEventListener('click', () => bump(-1));
  bar?.querySelector('[data-ico="zoomIn"]')?.addEventListener('click', () => bump(1));
  // جهت برگه و «جاکردن در صفحه» هم داخل پنجرهٔ تازه
  const rootW = w.document.querySelector<HTMLElement>('[data-print-root]');
  const refreshView = () => {
    rootW?.classList.toggle('wpr-landscape', printLandscape);
    const st = w.document.getElementById(PAGE_STYLE_ID);
    if (st) st.textContent = pageCss(printLandscape);
    if (rootW) applyPrintFit(rootW, printFit, printLandscape);
  };
  bar?.querySelector('[data-ico="orient"]')?.addEventListener('click', () => { togglePrintLandscape(); refreshView(); });
  bar?.querySelector('[data-ico="fit"]')?.addEventListener('click', () => { cyclePrintFit(); refreshView(); });
  refreshView();
  return true;
}

export interface RunPrintOpts { landscape?: boolean }

/** تنها نقطهٔ چاپ برنامه — حتماً مستقیم داخل onClick صدا زده شود */
export const runPrint = (docTitle?: string, opts: RunPrintOpts = {}): void => {
  const landscape = opts.landscape ?? printLandscape;
  const html = document.documentElement;
  const body = document.body;
  const savedHtml = html.getAttribute('style') || '';
  const savedBody = body.getAttribute('style') || '';
  const prevTitle = document.title;
  const restore = () => {
    html.setAttribute('style', savedHtml);
    body.setAttribute('style', savedBody);
    body.style.overflow = ''; // قفل اسکرولِ لحظهٔ چاپ دوباره برنگردد
    html.removeAttribute('data-printing');
  };
  try {
    ensurePrintCss();
    document.querySelectorAll<HTMLElement>('[data-print-root]').forEach(r => { applyPrintDirections(r); applyPrintFit(r, printFit, landscape); });
    const clean = (docTitle || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    const fileTitle = clean ? `${clean} — Wortschatz-Trainer` : prevTitle;
    if (clean) document.title = fileTitle;
    // سافاری گاهی ناحیهٔ اسکرول‌شده را با شیفت چاپ می‌کند
    document.querySelectorAll<HTMLElement>('.wpr-screen, [data-print-root]').forEach(el => { el.scrollTop = 0; });
    window.scrollTo(0, 0);
    setPageStyle(landscape);

    if (isIosStandalone() && printInNewWindow(fileTitle, landscape)) {
      if (clean) window.setTimeout(() => { document.title = prevTitle; }, 1200);
      window.setTimeout(clearPageStyle, 1500);
      return;
    }

    html.setAttribute('data-printing', '');
    html.style.setProperty('background', '#fff', 'important');
    body.style.setProperty('background', '#fff', 'important');
    window.addEventListener('afterprint', () => { restore(); clearPageStyle(); if (clean) document.title = prevTitle; }, { once: true });
    window.print();
    // پشتیبان: اگر afterprint نیامد (iOS)، پس از مدتی بازگردانی کن
    window.setTimeout(() => { restore(); if (clean) document.title = prevTitle; }, 4000);
    window.setTimeout(clearPageStyle, 60000);
  } catch {
    restore();
  }
};

let installed = false;
/** یک بار در main.tsx: چاپ‌های بی‌واسطه (Ctrl/⌘+P) هم سفید و تک‌رنگ شوند */
export function installPrintLayer(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  ensurePrintCss();
  applyPrintScaleVars();
  window.addEventListener('beforeprint', () => {
    document.documentElement.setAttribute('data-printing', '');
    if (!document.getElementById(PAGE_STYLE_ID)) setPageStyle(printLandscape);
    document.querySelectorAll<HTMLElement>('[data-print-root]').forEach(r => applyPrintFit(r));
  });
  window.addEventListener('afterprint', () => document.documentElement.removeAttribute('data-printing'));
}
