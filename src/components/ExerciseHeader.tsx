import React from 'react';
import { X, HelpCircle } from 'lucide-react';
import { IconBtn } from './IconBtn';

/**
 * سربرگ یکسان همهٔ تمرین‌ها: عنوان سمت راست | ابزارها سمت چپ (✕ قرمز همیشه چپ‌ترین).
 * فقط همین یک سربرگ در هر تمرین باید باشد؛ کامپوننت‌های داخلی عنوان/ضربدر جدا نمی‌گذارند.
 *  - tools: آیکن‌های بین ✕ و راهنما   - trailing: آیکن‌های بعد از راهنما (تایمر، …)
 *  - extra: همان tools (سازگاری با کدهای قبلی)
 */
export const EXERCISE_HEADER_CLS = 'mt-2 mb-3';
export const ExerciseHeader: React.FC<{
  title: React.ReactNode; onClose?: () => void; onHelp?: () => void;
  tools?: React.ReactNode; extra?: React.ReactNode; trailing?: React.ReactNode; className?: string;
}> = ({ title, onClose, onHelp, tools, extra, trailing, className }) => (
  <div className={`flex items-center justify-between gap-2 ${className ?? EXERCISE_HEADER_CLS}`} dir="rtl" data-ex-header="">
    <h3 className="font-extrabold text-base min-w-0 break-words">{title}</h3>
    <div className="flex items-center gap-2 flex-shrink-0" dir="ltr">
      {onClose && <IconBtn onClick={onClose} title="خروج از تمرین"><X size={18} className="text-red-500" /></IconBtn>}
      {tools}
      {extra}
      {onHelp && <IconBtn onClick={onHelp} title="راهنمای این تمرین"><HelpCircle size={18} className="text-primary" /></IconBtn>}
      {trailing}
    </div>
  </div>
);
