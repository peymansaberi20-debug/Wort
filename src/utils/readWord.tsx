/** دنبال‌کردن واژهٔ در حال خواندن: یک رنگ و یک رفتار در پادکست، شدوئینگ، ویدیو و YouGlish */
import React from 'react';
import { useWordMap, wordAt } from './podWords';
import { splitByParts } from './podAlign';
import { get } from './podStudy';

/** خردلی؛ تنها جای تعیین این رنگ */
export const READ_HL = '!bg-amber-300 !text-slate-900 [text-shadow:none]';
/** همان گزینهٔ «هایلایت هم‌زمان واژه و ترجمه» در پادکست */
export const readOn = (): boolean => get('wb_pod_karaoke_v1', true);
/** شمارهٔ واژهٔ در حال خواندن؛ بیرون از بازهٔ جمله = ۱- */
export const readIndex = (de: string, time: number, start: number, end: number): number =>
  !readOn() || time < start || time > end + 0.05 ? -1 : wordAt(de, (time - start) / Math.max(0.5, end - start));
/** برای wordClass در PeekWords (فاصله‌ها در اندیس‌های فرد) */
export const readClass = (now: number) => (_t: string, _i: number, k: number) => (k === now * 2 ? READ_HL : '');

/** ترجمهٔ فارسی با هایلایت معادلِ واژهٔ در حال خواندن */
export const FaRead: React.FC<{ de: string; fa: string; index: number }> = ({ de, fa, index }) => {
  const part = useWordMap(index < 0 ? '' : de, fa, index);
  if (!part) return <>{fa}</>;
  return <>{splitByParts(fa, [part]).map((p, i) => (p.hit ? <mark key={i} className={`rounded ${READ_HL}`}>{p.text}</mark> : p.text))}</>;
};
