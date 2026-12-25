/** پیدا کردن جمله‌های دارای یک واژه؛ هر نتیجه = [خط شروع جمله، خط پایان جمله] */
import { normToken } from './shadowScore';
import type { Line } from './videoSubs';

export interface WordPlay { key: string; at: number; total: number }

export const digitsEn = (s: string) => s.replace(/[۰-۹٠-٩]/g, d => String((d.charCodeAt(0) - (d >= '۰' ? 1776 : 1632))));

/** exact = همان واژه؛ وگرنه شروع واژه یا بخشی از عبارت */
export function wordHits(lines: Line[], query: string, exact = false): [number, number][] {
  const words = (s: string) => (s.match(/\p{L}+(?:-\p{L}+)*/gu) || []).map(normToken);
  const q = exact ? [query] : words(query);
  if (!q.length || !q[0]) return [];
  const out: [number, number][] = [];
  let from = 0, all: string[] = [];
  lines.forEach((l, i) => {
    all = all.concat(words(l.de));
    if (!l.eos && i < lines.length - 1) return;
    const found = all.some((_, k) => q.every((w, j) => (exact ? all[k + j] === w : all[k + j]?.startsWith(w))));
    if (found) out.push([from, i]);
    from = i + 1; all = [];
  });
  return out;
}
