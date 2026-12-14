import React from 'react';
import { X, HelpCircle } from 'lucide-react';

/** سربرگ یکسان همهٔ تمرین‌ها (سبک تب «آرتیکل»): عنوان | راهنما و بستن */
export const ExerciseHeader: React.FC<{ title: string; onClose?: () => void; onHelp?: () => void; extra?: React.ReactNode }> = ({ title, onClose, onHelp, extra }) => (
  <div className="flex items-center justify-between gap-2 mb-3" dir="rtl">
    <h3 className="font-extrabold text-base min-w-0 break-words">{title}</h3>
    <div className="flex items-center flex-shrink-0">
      {extra}
      {onHelp && <button type="button" onClick={onHelp} aria-label="راهنمای این تمرین" className="p-2 text-primary"><HelpCircle size={18} /></button>}
      {onClose && <button type="button" onClick={onClose} aria-label="بستن" className="p-2 text-red-500"><X size={18} /></button>}
    </div>
  </div>
);
