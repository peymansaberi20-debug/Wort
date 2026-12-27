import React from 'react';

/** ایکون یکتای «بازگشت» کل برنامه: شِورون رو به راست (جهت برگشت در چیدمان راست‌به‌چپ). شکل ماسکِ icons.css هم همین مسیر است. */
export const BackIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M8.75 5.5 15.25 12l-6.5 6.5" />
  </svg>
);

/** دکمهٔ گرد بازگشت (ظاهر در icons.css ← .wb-back) */
export const BackButton: React.FC<{ onClick: () => void; label?: string; className?: string }> = ({ onClick, label = 'بازگشت', className }) => (
  <button type="button" data-no-ico data-back onClick={onClick} aria-label={label} title={label} className={`wb-back${className ? ` ${className}` : ''}`}>
    <BackIcon />
  </button>
);
