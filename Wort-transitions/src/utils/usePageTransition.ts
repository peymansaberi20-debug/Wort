import { useLayoutEffect, useRef } from 'react';

/** سرعت و منحنی مشترک همهٔ افکت‌ها (عدد بزرگ‌تر = آهسته‌تر) */
const DURATION = 480;
const EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

function slideIn(el: Element, fromLeft: boolean): Animation | undefined {
  if (!(el as HTMLElement).animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  return (el as HTMLElement).animate(
    [{ transform: `translateX(${fromLeft ? '-28%' : '28%'})`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }],
    { duration: DURATION, easing: EASING },
  );
}

/** افکت بین صفحهٔ اصلی و بخش‌ها، و بین خود بخش‌ها. برگشت به صفحهٔ اصلی از چپ می‌آید. */
export function usePageTransition(page: string, rootPage: string) {
  const ref = useRef<HTMLElement>(null);
  const prev = useRef(page);

  useLayoutEffect(() => {
    if (prev.current === page) return;
    prev.current = page;
    const anim = ref.current ? slideIn(ref.current, page === rootPage) : undefined;
    return () => anim?.cancel();
  }, [page, rootPage]);

  return ref;
}

/** محتوای زیر ردیف تب: اولین سطحی که بعد از ردیف چیزی دارد */
function contentAfter(row: Element): Element[] {
  let el: Element | null = row;
  while (el && !el.matches('main, body, [role="dialog"]')) {
    const next: Element[] = [];
    for (let s = el.nextElementSibling; s; s = s.nextElementSibling) {
      if (getComputedStyle(s).position !== 'fixed') next.push(s);
    }
    if (next.length) return next;
    el = el.parentElement;
  }
  return [];
}

const isMarked = (b: Element) =>
  ['aria-selected', 'aria-pressed', 'aria-current', 'data-active'].some(a => {
    const v = b.getAttribute(a);
    return v !== null && v !== 'false';
  });

/**
 * یک بار در main.tsx صدا زده شود.
 * هر ردیف دکمه‌ای که «انتخاب» در آن از یک دکمه به دکمهٔ دیگر برود تب حساب می‌شود؛
 * پس تب‌های فعلی و آینده بدون تغییر کدشان افکت می‌گیرند.
 */
export function installTabTransition() {
  document.addEventListener('click', e => {
    const tab = (e.target as Element | null)?.closest?.('button, [role="tab"]');
    const row = tab?.parentElement;
    if (!tab || !row || row.closest('nav')) return; // ناوبری اصلی را usePageTransition انجام می‌دهد
    const before = Array.from(row.children).map(el => ({ el, cls: el.className, on: isMarked(el) }));
    const me = before.find(x => x.el === tab);
    if (!me || before.length < 2) return;

    requestAnimationFrame(() => {
      if (!tab.isConnected) return;
      const old = before.find(x => x.el !== tab && (
        // نشانهٔ انتخاب جابه‌جا شده
        (x.on && !me.on && isMarked(tab) && !isMarked(x.el)) ||
        // یا ظاهر دو دکمه با هم عوض شده
        (x.cls !== me.cls && tab.className === x.cls && x.el.className === me.cls)
      ));
      if (!old) return;
      const a = tab.getBoundingClientRect(), b = old.el.getBoundingClientRect();
      // هم‌ستون (ردیف دوم شبکه): در چیدمان راست‌به‌چپ، تب بعدی سمت چپ حساب می‌شود
      const fromLeft = Math.abs(a.left - b.left) > 1
        ? a.left < b.left
        : !!(old.el.compareDocumentPosition(tab) & Node.DOCUMENT_POSITION_FOLLOWING);
      contentAfter(row).forEach(el => {
        const parent = el.parentElement!;
        const anim = slideIn(el, fromLeft);
        if (!anim) return;
        const keep = parent.style.overflowX;
        parent.style.overflowX = 'clip';
        anim.finished.catch(() => {}).finally(() => { parent.style.overflowX = keep; });
      });
    });
  }, true);
}
