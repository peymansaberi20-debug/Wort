import React from 'react';
import { Gem, Settings, Zap } from 'lucide-react';

/** آیکون و رنگ یکسان تکمیل «سبک» (سبز)، «نیمه» (نارنجی) و «کامل» (بنفش) در همه‌جا — بدون زمینه؛ ایکون، نوشته و خط دور هم‌رنگ */
export const CompletionIcon: React.FC<{ depth: 'light' | 'mid' | 'full'; size?: number; className?: string }> = ({ depth, size = 16, className = '' }) => {
  const Icon = depth === 'full' ? Gem : depth === 'mid' ? Settings : Zap;
  return <Icon size={size} className={`flex-shrink-0 ${className}`} />;
};

/** ظاهر مشترک دکمه‌های تکمیل */
export const COMPLETION_BTN: Record<'light' | 'mid' | 'full', string> = {
  light: 'border border-current bg-transparent text-emerald-700 dark:text-emerald-400',
  mid: 'border border-current bg-transparent text-amber-700 dark:text-amber-400',
  full: 'border border-current bg-transparent text-violet-700 dark:text-violet-400'
};
