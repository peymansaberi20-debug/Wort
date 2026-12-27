import { useEffect } from 'react';

/** قفل کامل اسکرول صفحهٔ اول (روی iOS هم)؛ پنجره‌هایی که خودشان اسکرول دارند آزاد می‌مانند. */
export const HomeLock = () => {
  useEffect(() => {
    const root = document.documentElement;
    const stop = (e: TouchEvent) => {
      if (e.touches.length > 1) return; // بزرگ‌نمایی دوانگشتی آزاد است
      for (let el = e.target as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
        if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
        if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return;
      }
      if (e.cancelable) e.preventDefault();
    };
    window.scrollTo(0, 0);
    root.classList.add('wb-lock');
    document.addEventListener('touchmove', stop, { passive: false });
    return () => {
      root.classList.remove('wb-lock');
      document.removeEventListener('touchmove', stop);
    };
  }, []);
  return null;
};
