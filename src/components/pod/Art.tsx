import React, { useState } from 'react';
import { Mic, Tv } from 'lucide-react';

/** کاور؛ اگر تصویر نبود یا باز نشد، جای‌نگهدار (پادکست: میکروفون، tv: تلویزیون) */
export const Art: React.FC<{ src?: string; className?: string; tv?: boolean }> = ({ src, className = '', tv }) => {
  const Icon = tv ? Tv : Mic;
  const [bad, setBad] = useState('');
  return src && bad !== src
    ? <img src={src} alt="" loading="lazy" onError={() => setBad(src)} className={`object-cover bg-sunken ${className}`} />
    : <span className={`flex items-center justify-center bg-primary-soft text-primary ${className}`}><Icon aria-hidden className="w-2/5 h-2/5" /></span>;
};
export const clock = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
