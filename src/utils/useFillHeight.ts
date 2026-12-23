/** کادر اسکرول‌دار را تا پایینِ صفحهٔ دیده‌شده قد می‌دهد (بالای منوی پایین و پخش‌کنندهٔ کوچک) */
import { useCallback, useEffect, useRef, useState } from 'react';

const MIN = 240; // روی صفحهٔ خیلی کوتاه، فهرست از این کوچک‌تر نمی‌شود

export function useFillHeight(on: boolean) {
  const node = useRef<HTMLDivElement | null>(null);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const ref = useCallback((n: HTMLDivElement | null) => { node.current = n; setEl(n); }, []);
  useEffect(() => {
    if (!on || !el) return;
    let raf = 0;
    const fit = () => {
      const view = window.innerHeight;
      let bottom = view;
      document.querySelectorAll('nav[aria-label="ناوبری اصلی"], [data-pod-dock]').forEach(x => {
        const r = x.getBoundingClientRect();
        // پخش‌کنندهٔ کوچک در دسکتاپ گوشهٔ صفحه است؛ فقط اگر روی ستونِ فهرست باشد حساب می‌شود
        const me = el.getBoundingClientRect();
        if (r.height && r.left < me.right && r.right > me.left) bottom = Math.min(bottom, r.top);
      });
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.maxHeight = `${Math.max(MIN, Math.floor(bottom - top - 8))}px`;
    };
    const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
    later();
    window.addEventListener('resize', later);
    // تغییر ارتفاع بخش‌های بالایی یا باز شدن پخش‌کنندهٔ کوچک
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later);
    ro?.observe(document.body);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', later); ro?.disconnect(); el.style.maxHeight = ''; };
  }, [on, el]);
  return { ref, node };
}
