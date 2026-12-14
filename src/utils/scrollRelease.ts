/**
 * آزادسازی اسکرول صفحه بعد از بسته شدن بازی (iframe تمام‌صفحه).
 * در iOS/Safari گاهی پس از حذف iframe، اسکرول کل صفحه قفل می‌ماند.
 */
import { useEffect } from 'react';

export function releasePageScroll(): void {
  const html = document.documentElement;
  const body = document.body;
  (document.activeElement as HTMLElement | null)?.blur?.();
  html.style.overflow = '';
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
    return () => { window.setTimeout(releasePageScroll, 60); };
  }, [active]);
}
