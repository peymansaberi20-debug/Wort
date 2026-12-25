import React from 'react';

/**
 * قالب یکدست هر بخش تنظیمات: کارت سفید ← هدر (آیکن + عنوان + توضیح کوتاه) ← خط جداکننده ← محتوا.
 * همهٔ تب‌های تنظیمات از همین ظاهر (فونت، اندازه، فاصله) استفاده می‌کنند.
 */
export const SETTINGS_CARD_CLS = 'bg-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5 transition-all';

export const SettingsSectionCard: React.FC<{
  icon: string;
  title: string;
  desc?: string;
  /** آیکن‌های کنار هدر (مثلاً راهنما) — سمت چپ */
  actions?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ icon, title, desc, actions, children }) => (
  <div className={SETTINGS_CARD_CLS}>
    <div className="wb-dup-head flex items-center gap-3.5 border-b border-slate-100 dark:border-slate-800 pb-4">
      <div className="w-10 h-10 rounded-2xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xl shadow-inner flex-shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <h3 className="font-extrabold text-base md:text-lg text-slate-900 dark:text-slate-100">{title}</h3>
        {desc && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{desc}</p>}
      </div>
      {actions && <div data-head-actions dir="ltr" className="flex items-center gap-1.5 flex-shrink-0">{actions}</div>}
    </div>
    {children}
  </div>
);

export default SettingsSectionCard;
