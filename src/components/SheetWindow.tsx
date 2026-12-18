import React from 'react';
import { X } from 'lucide-react';
import { ModalBackdrop } from './ModalBackdrop';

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
 * پنجرهٔ تمام‌قدِ استاندارد برنامه (از بالا تا پایین صفحه، همیشه هم‌اندازه).
 * همهٔ پنجره‌های تنظیمات (ابر، پشتیبان، بازیابی، ورود واژگان، درباره، بخش‌های تنظیمات) از همین یک قالب می‌آیند:
 *  - هدر یکسان: عنوان سمت راست، ضربدر قرمز سمت چپ (لایهٔ ایکون)، بدون نوشتهٔ فارسی کنار آیکن‌ها
 *  - بستن با ضربدر، کلید Escape یا لمس پس‌زمینه
 *  - بدنه جداگانه اسکرول می‌شود و هدر ثابت می‌ماند
 * رفتار مشترک (z-index پشته‌ای، Escape، قفل اسکرول، کلیک بیرون) از ModalBackdrop می‌آید.
 */
export const SheetWindow: React.FC<SheetWindowProps> = ({ title, icon, onClose, actions, children }) => (
  <ModalBackdrop
    onClose={onClose}
    role="presentation"
    className="bg-black/50 flex items-stretch justify-center"
  >
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`bg-card w-full max-w-2xl h-[100dvh] sm:border-x border-line shadow-lg flex flex-col`}
    >
      <div className="flex items-center gap-2 px-3 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] border-b border-line flex-shrink-0">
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
  </ModalBackdrop>
);

export default SheetWindow;
