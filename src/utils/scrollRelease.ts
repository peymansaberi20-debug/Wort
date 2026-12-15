/**
 * آزادسازی اسکرول صفحه بعد از بسته شدن بازی (iframe تمام‌صفحه) یا پنجرهٔ جستجو.
 * در iOS/Safari گاهی پس از حذف iframe / لایهٔ fixed، اسکرول کل صفحه قفل می‌ماند
 * (یا Google CSE / پنجرهٔ بازی روی html و body استایل یا کلاس قفل می‌گذارد).
 */
import { useEffect } from 'react';

const LOCK_CLASS = /^(gsc-|no-scroll|noscroll|modal-open|overflow-hidden|scroll-lock|is-locked)/;

export function releasePageScroll(): void {
  const html = document.documentElement;
  const body = document.body;
  (document.activeElement as HTMLElement | null)?.blur?.();

  for (const el of [html, body]) {
    // کلاس‌های قفل (مثلاً از Google CSE یا پنجره‌های دیگر)
    Array.from(el.classList).filter(c => LOCK_CLASS.test(c)).forEach(c => el.classList.remove(c));
    el.style.overflow = '';
    el.style.overflowY = '';
    el.style.touchAction = '';
    el.style.overscrollBehaviorY = '';
    if (el.style.position === 'fixed') { el.style.position = ''; el.style.top = ''; el.style.width = ''; }
    if (el.style.height === '100%' || el.style.height === '100vh') el.style.height = '';
  }

  // یک بار قفل و باز کردن، سافاری را مجبور به ساخت دوبارهٔ لایهٔ اسکرول می‌کند
  body.style.overflow = 'hidden';
  void body.offsetHeight;
  body.style.overflow = '';
  const y = window.scrollY;
  window.scrollTo(window.scrollX, y + 1);
  window.scrollTo(window.scrollX, y);
}

/** تا وقتی active است کاری نمی‌کند؛ با بسته شدن (یا unmount) اسکرول را آزاد می‌کند */
export function useScrollReleaseAfter(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    return () => {
      // iOS حذف iframe را دیرتر کامل می‌کند → چند بار پشت‌سرهم آزاد کن
      [60, 350, 900].forEach(ms => window.setTimeout(releasePageScroll, ms));
    };
  }, [active]);
}
