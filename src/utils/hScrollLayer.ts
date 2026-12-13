/**
 * لایهٔ سراسری اسکرول افقی (ویندوز/دسکتاپ)
 *
 * نوارهای تب (واژگان، تمرینات، زیرتب‌های گرامر و …) اسکرول‌بار ندارند و با ماوس ویندوز نه چرخ عمودی
 * آن‌ها را حرکت می‌داد و نه کشیدن. این لایه برای هر عنصرِ دارای اسکرول افقی:
 *   ۱) چرخ ماوس (عمودی) را به اسکرول افقی تبدیل می‌کند (اگر عنصر خودش اسکرول عمودی ندارد)
 *   ۲) با ماوس، کشیدن (drag) را پشتیبانی می‌کند — کلیک ساده همچنان کار می‌کند
 * در موبایل/تاچ هیچ تغییری نمی‌دهد. تمرین‌ها و تب‌های جدید خودکار پوشش داده می‌شوند.
 */
function hScroller(start: EventTarget | null): HTMLElement | null {
  let el = start instanceof Element ? (start as HTMLElement) : null;
  while (el && el !== document.body) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const cs = getComputedStyle(el);
      if (cs.overflowX === 'auto' || cs.overflowX === 'scroll') return el;
    }
    el = el.parentElement;
  }
  return null;
}

function canScrollY(el: HTMLElement): boolean {
  const oy = getComputedStyle(el).overflowY;
  return (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 2;
}

let installed = false;
export function installHScrollLayer(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  // ۱) چرخ ماوس ← اسکرول افقی
  document.addEventListener('wheel', e => {
    if (e.ctrlKey || e.deltaX !== 0 || e.deltaY === 0) return;
    const el = hScroller(e.target);
    if (!el || canScrollY(el)) return;
    const before = el.scrollLeft;
    // در RTL جهت scrollLeft برعکس است؛ scrollBy با علامت درست کار می‌کند
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollBy({ left: rtl ? -e.deltaY : e.deltaY });
    if (el.scrollLeft !== before) e.preventDefault();
  }, { passive: false, capture: true });

  // ۲) کشیدن با ماوس
  let drag: { el: HTMLElement; x: number; left: number; moved: boolean } | null = null;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select')) return;
    const el = hScroller(e.target);
    if (!el || canScrollY(el)) return;
    drag = { el, x: e.clientX, left: el.scrollLeft, moved: false };
  }, true);
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 5) return;
    drag.moved = true;
    drag.el.scrollLeft = drag.left - dx;
    e.preventDefault();
  }, { passive: false, capture: true });
  const end = () => {
    if (drag?.moved) {
      // کلیکِ پایان کشیدن نباید تب را فعال کند
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, true), 0);
    }
    drag = null;
  };
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', () => { drag = null; }, true);
}
