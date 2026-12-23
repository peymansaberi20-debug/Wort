import React, { useLayoutEffect, useRef } from 'react';

const MIN_PX = 14;

/**
 * واژهٔ بزرگ فلش‌کارت: اندازهٔ عادی دست‌نخورده می‌ماند؛ فقط اگر بلندترین تکهٔ نشکستنی
 * از عرض کارت بیرون بزند، فونت به همان اندازه کوچک می‌شود. واژه هیچ‌وقت از وسط نمی‌شکند.
 * فرزند باید یک المان باشد که فرزندانش تکه‌های نشکستنی‌اند (کلمه‌ها یا بخش‌های VerbPhrase).
 * اندازه‌گیری با offsetWidth است تا چرخش سه‌بعدی کارت روی آن اثر نگذارد.
 */
export const FitWord: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    const el = box?.firstElementChild as HTMLElement | null;
    const face = box?.closest('.fc-face') as HTMLElement | null;
    if (!el || !face) return;
    let alive = true;
    const fit = () => {
      if (!alive) return;
      el.style.fontSize = '';
      const cs = getComputedStyle(face);
      const avail = face.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (avail <= 0) return; // لایهٔ پنهان
      const widest = () => Math.max(0, ...Array.from(el.children, c => (c as HTMLElement).offsetWidth));
      let size = parseFloat(getComputedStyle(el).fontSize);
      let w = widest();
      if (w <= avail) return;
      size = Math.max(MIN_PX, Math.floor(size * avail / w));
      el.style.fontSize = `${size}px`;
      while (size > MIN_PX && widest() > avail) el.style.fontSize = `${--size}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(face);
    return () => { alive = false; ro.disconnect(); };
  });

  return <div ref={ref} className="flex justify-center max-w-full">{children}</div>;
};
