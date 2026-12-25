import React from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';

/** میان‌بر کوچک به تب شدوئینگ، روبه‌روی عنوان صفحه */
export const ShadowLink: React.FC<{ onClick?: () => void }> = ({ onClick }) => onClick ? (
  <button data-no-ico type="button" onClick={onClick} className="shrink-0 min-h-9 px-3 rounded-full bg-primary-soft text-primary text-xs font-bold active:scale-95">🎙️ شدوئینگ</button>
) : null;

/** ذره‌بین شناور؛ همان ظاهر و جای ذره‌بین تب‌های پادکست و ویدیو */
export const SearchFab: React.FC<{ open: boolean; onToggle: () => void }> = ({ open, onToggle }) => createPortal(
  <button data-no-ico data-pod-fab type="button" aria-label={open ? 'بستن جستجو' : 'جستجو'} aria-expanded={open} onClick={onToggle}
    className="wb-glass wb-glass-accent fixed z-[39] right-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:right-[calc(var(--wb-nav-w,270px)+2.75rem)] md:bottom-4 w-12 h-12 rounded-full flex items-center justify-center active:scale-95">
    {open ? <X size={20} /> : <Search size={20} />}
  </button>,
  document.body,
);
