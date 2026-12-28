import React from 'react';
import { ChevronLeft } from 'lucide-react';

/** آیکن جعبهٔ لایتنر، هم‌سبک آیکن‌های خطی چهار کاشی صفحهٔ اول */
const BoxIcon = () => (
  <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {/* بدنهٔ جعبه */}
    <path d="M3 12h18l-1.1 7.3a2 2 0 0 1-2 1.7H6.1a2 2 0 0 1-2-1.7z" />
    <path d="M10 16.5h4" />
    {/* کارت‌ها */}
    <path d="M8 12V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V12" />
    <path d="M5 12V8a1 1 0 0 1 1-1h2M16 7h2a1 1 0 0 1 1 1v4" />
    <path d="M10.5 6.5h3M10.5 9h1.5" />
  </svg>
);

/** جعبهٔ لایتنر صفحهٔ اول؛ با زدن آن صفحهٔ فلش‌کارت باز می‌شود */
export const LeitnerBox: React.FC<{ onOpen: () => void }> = ({ onOpen }) => (
  <button type="button" data-no-ico onClick={onOpen}
    className="flex-none w-full h-[5.25rem] rounded-3xl border border-line bg-card shadow-sm px-4 flex items-center gap-4 text-right active:scale-[.98] transition-transform">
    <span className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl border border-current text-primary"><BoxIcon /></span>
    <span className="min-w-0 flex-1">
      <b className="block text-lg">جعبه لایتنر</b>
      <span className="block text-xs text-muted truncate">فلش‌کارت و مرور واژه‌ها</span>
    </span>
    <ChevronLeft size={22} className="flex-none text-muted" aria-hidden="true" />
  </button>
);
