import React from 'react';
import { Gem, Settings } from 'lucide-react';

/** آیکون و رنگ یکسان «تکمیل کامل» (بنفش/آبی) و «تکمیل نیمه» (نارنجی) در همه‌جای برنامه */
export const CompletionIcon: React.FC<{ depth: 'full' | 'mid'; size?: number; className?: string }> = ({ depth, size = 16, className = '' }) =>
  depth === 'full'
    ? <Gem size={size} className={`flex-shrink-0 text-primary-600 dark:text-primary-400 ${className}`} />
    : <Settings size={size} className={`flex-shrink-0 text-amber-600 dark:text-amber-400 ${className}`} />;

/** ظاهر مشترک دکمه‌های متنی تکمیل */
export const COMPLETION_BTN: Record<'full' | 'mid', string> = {
  full: 'border border-primary-200 dark:border-primary-900 bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300',
  mid: 'border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
};
