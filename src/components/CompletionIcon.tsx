import React from 'react';
import { Gem, Settings, Zap } from 'lucide-react';

/** آیکون و رنگ یکسان تکمیل «سبک» (سبز)، «نیمه» (نارنجی) و «کامل» (بنفش) در همه‌جا — زمینه رنگی، نوشته سفید */
export const CompletionIcon: React.FC<{ depth: 'light' | 'mid' | 'full'; size?: number; className?: string }> = ({ depth, size = 16, className = '' }) => {
  const Icon = depth === 'full' ? Gem : depth === 'mid' ? Settings : Zap;
  return <Icon size={size} className={`flex-shrink-0 text-white ${className}`} />;
};

/** ظاهر مشترک دکمه‌های تکمیل */
export const COMPLETION_BTN: Record<'light' | 'mid' | 'full', string> = {
  light: 'border border-transparent bg-emerald-700 text-white',
  mid: 'border border-transparent bg-amber-700 text-white',
  full: 'border border-transparent bg-violet-700 text-white'
};
