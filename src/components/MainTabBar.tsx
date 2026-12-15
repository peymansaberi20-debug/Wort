import React, { useLayoutEffect, useRef } from 'react';

/**
 * نوار تب اصلی مشترک — «واژگان» و «تمرینات» هر دو از همین کامپوننت استفاده می‌کنند
 * تا هنگام جابه‌جایی بین تب‌های اصلی هیچ تغییری در اندازه حس نشود (درخواست کاربر: نرم‌افزار یکپارچه).
 *
 * قبلاً دو نسخهٔ جدا بود و اندازه‌ها فرق می‌کرد:
 *   - عرض: flex-grow باعث می‌شد با ۹ تب (تمرینات) و ۱۰ تب (واژگان) عرض هر دکمه فرق کند → حالا عرض ثابت.
 *   - ارتفاع: برچسب فارسیِ دوخطی ارتفاع نوار واژگان را بیشتر از برچسب‌های تک‌خطیِ آلمانیِ تمرینات می‌کرد
 *     → حالا برچسب همیشه جای دو خط را دارد و وسط‌چین است.
 */
export interface MainTabItem<T extends string = string> { id: T; icon: string; label: string }

export function MainTabBar<T extends string>({ tabs, active, onSelect }: {
  tabs: readonly MainTabItem<T>[];
  active: T;
  onSelect: (id: T) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // تب فعال همیشه وسط نوار می‌آید تا با برگشت از تمرین، جای خود را گم نکنی
  useLayoutEffect(() => {
    const c = ref.current;
    const el = c?.querySelector<HTMLElement>('[data-active="true"]');
    if (!c || !el) return;
    const delta = (el.getBoundingClientRect().left + el.offsetWidth / 2) - (c.getBoundingClientRect().left + c.offsetWidth / 2);
    if (Math.abs(delta) > 2) c.scrollLeft += delta;
  }, [active]);
  return (
    <div ref={ref} className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden p-1.5 bg-slate-100 dark:bg-sunken rounded-2xl border border-line text-xs sm:text-sm font-bold shadow-sm">
      {tabs.map(t => (
        <button
          key={t.id}
          type="button"
          onClick={() => onSelect(t.id)}
          data-active={active === t.id}
          aria-current={active === t.id ? 'page' : undefined}
          className={`flex-none w-[6em] h-[4.75em] py-2 px-1 rounded-xl transition-all duration-200 flex flex-col items-center justify-start gap-1 active:scale-95 ${active === t.id ? 'bg-primary-solid text-white shadow-md -translate-y-px' : 'text-slate-700 dark:text-slate-300 hover:bg-card'}`}
        >
          <span key={active === t.id ? 'on' : 'off'} className={`text-base leading-none ${active === t.id ? 'ex-pop' : ''}`} aria-hidden="true">{t.icon}</span>
          <span className="text-2xs leading-snug text-center whitespace-normal flex-1 flex items-center justify-center">{t.label}</span>
        </button>
      ))}
    </div>
  );
}

export default MainTabBar;
