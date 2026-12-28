import { useLayoutEffect, useRef } from 'react';

/**
 * افکت جابه‌جایی بین صفحهٔ اصلی و بخش‌ها:
 *  - ورود به بخش: صفحه از راست می‌آید
 *  - برگشت به صفحهٔ اصلی: از چپ می‌آید (هم‌جهت با سوایپ برگشت)
 */
export function usePageTransition(isRoot: boolean) {
  const ref = useRef<HTMLElement>(null);
  const prev = useRef(isRoot);

  useLayoutEffect(() => {
    if (prev.current === isRoot) return; // بار اول یا جابه‌جایی بین دو بخش
    prev.current = isRoot;
    const el = ref.current;
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const from = isRoot ? '-28%' : '28%';
    const anim = el.animate(
      [{ transform: `translateX(${from})`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }],
      { duration: 320, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
    );
    return () => anim.cancel();
  }, [isRoot]);

  return ref;
}
