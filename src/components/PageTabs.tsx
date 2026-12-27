import { Ico } from './AppIcon';
import React, { useContext, useLayoutEffect, useRef } from 'react';

/** عنوان صفحه — هم‌شکل تب‌های «ویدیو» و «پادکست» */
/** در نمای کاشی: تابع برگشت به صفحهٔ اول (در نمای کلاسیک null) */
export const HomeBackContext = React.createContext<null | (() => void)>(null);

export const PageTitle: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({ children, action }) => {
  const back = useContext(HomeBackContext);
  return (
    <div className="flex items-center gap-2">
      <h1 className="text-2xl font-extrabold text-ink me-auto">{children}</h1>
      {action}
      {back && <button type="button" data-no-ico data-back onClick={back} aria-label="بازگشت" className="w-10 h-10 flex-none rounded-xl border border-line bg-card flex items-center justify-center text-muted"><Ico name="back" className="w-5 h-5" /></button>}
    </div>
  );
};

/** تب‌های متنی با خط زیرین (بدون قاب، سایه و آیکون) */
export function PageTabs<T extends string>({ tabs, active, onSelect, action }: {
  tabs: readonly { id: T; label: string; icon?: string }[];
  active: T | null;
  onSelect: (id: T) => void;
  action?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // تب فعال همیشه وسط ردیف می‌ماند
  useLayoutEffect(() => {
    const c = ref.current;
    const el = c?.querySelector<HTMLElement>('[data-active="true"]');
    if (!c || !el) return;
    const delta = (el.getBoundingClientRect().left + el.offsetWidth / 2) - (c.getBoundingClientRect().left + c.offsetWidth / 2);
    if (Math.abs(delta) > 2) c.scrollLeft += delta;
  }, [active]);
  return (
    <div className="flex items-center gap-3 border-b border-line">
      <div ref={ref} className="flex-1 min-w-0 flex gap-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map(t => {
          const on = active === t.id;
          return (
            <button key={t.id} data-no-ico type="button" data-active={on} aria-current={on ? 'page' : undefined} onClick={() => onSelect(t.id)}
              className={`flex-none min-h-[2.75rem] border-b-[3px] !border-x-0 !border-t-0 !rounded-none !shadow-none !outline-none focus-visible:!outline-2 text-sm whitespace-nowrap ${on ? 'border-primary text-ink font-extrabold' : 'border-transparent text-muted font-bold'}`}>
              {t.label}
              {t.icon === '🔔' && <span className="inline-block w-2 h-2 mr-1.5 rounded-full bg-accent-solid" aria-label="یادآوری" />}
            </button>
          );
        })}
      </div>
      {action}
    </div>
  );
}
