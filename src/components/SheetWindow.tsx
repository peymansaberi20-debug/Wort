import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface SheetWindowProps {
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  /** آیکون‌های اضافهٔ هدر (مثلاً راهنما) — کنار ضربدر، سمت چپ */
  actions?: React.ReactNode;
  /** عرض بیشینه روی دسکتاپ */
  size?: 'md' | 'lg';
  children: React.ReactNode;
}

/**
 * پنجرهٔ نیم‌صفحهٔ استاندارد برنامه (Bottom-Sheet روی موبایل، پنجرهٔ وسط‌صفحه روی دسکتاپ).
 * همهٔ پنجره‌های تنظیمات (ابر، پشتیبان، بازیابی، ورود واژگان، درباره، بخش‌های تنظیمات) از همین یک قالب می‌آیند:
 *  - هدر یکسان: عنوان سمت راست، ضربدر قرمز سمت چپ (لایهٔ ایکون)، بدون نوشتهٔ فارسی کنار آیکن‌ها
 *  - بستن با ضربدر، کلید Escape یا لمس پس‌زمینه
 *  - بدنه جداگانه اسکرول می‌شود و هدر ثابت می‌ماند
 */
export const SheetWindow: React.FC<SheetWindowProps> = ({ title, icon, onClose, actions, size = 'md', children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[1100] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-3"
      role="presentation"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bg-card w-full ${size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md'} rounded-t-2xl sm:rounded-2xl border border-line shadow-lg max-h-[88dvh] flex flex-col`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-line flex-shrink-0">
          <span className="flex-shrink-0 text-lg leading-none" aria-hidden="true">{icon}</span>
          <h2 className="text-sm font-extrabold flex-1 min-w-0 truncate text-ink">{title}</h2>
          <div dir="ltr" className="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" data-ico="close" onClick={onClose} aria-label="close"><X /></button>
            {actions}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 md:p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default SheetWindow;
