import type { Word } from '../types';
import { isPluralWord } from './pluralWord';

/**
 * رنگ‌های آرتیکل — منبع واحد برای پروفایل واژه (WordDetailModal) و پاپ‌آپ ترجمهٔ سریع.
 * der = آبی · die = صورتی · das = سبز · اسم جمع = خاکستری
 */
export const ARTICLE_COLORS: Record<string, string> = {
  der: 'bg-[#dbe9ff] text-[#0b3d91] dark:bg-[#1c3258] dark:text-[#a9ccff]',
  die: 'bg-[#ffe0e3] text-[#a1122b] dark:bg-[#4a1f28] dark:text-[#ffb3bf]',
  das: 'bg-[#dff5e3] text-[#0b6b2c] dark:bg-[#17402a] dark:text-[#a6efc0]',
};

export const ARTICLE_PLURAL_COLOR = 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300';

/** کلاس‌های رنگ برای یک آرتیکل؛ اگر واژه جمع‌محض باشد خاکستری برمی‌گردد */
export const articleColorClass = (art: string, word?: Pick<Word, 'de' | 'art' | 'pl'> | null): string => {
  if (word && isPluralWord(word as Word)) return ARTICLE_PLURAL_COLOR;
  return ARTICLE_COLORS[(art || '').toLowerCase()] || '';
};
