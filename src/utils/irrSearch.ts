/**
 * irrSearch.ts — جستجوی هوشمند فعل‌های بی‌قاعده (جدول مرور)
 *
 * - هر شکل فعل (مصدر، Präteritum، Partizip II، «hat/ist + Partizip»، شکل‌های جایگزین) و معنی فارسی جستجو می‌شود
 * - بخشی از واژه کافی است: «storb» → sterben (از gestorben)
 * - اگر چیزی دقیق پیدا نشود، نزدیک‌ترین‌ها (با غلط املایی) پیشنهاد می‌شوند
 */
import type { IrrVerb } from '../data/irregularVerbs';
import { norm } from './text';

/** کمترین فاصلهٔ ویرایشی الگو تا «هر زیررشته‌ای» از متن (Sellers) */
export const approxSubstringDist = (pat: string, text: string): number => {
  const m = pat.length, n = text.length;
  if (!m) return 0;
  if (!n) return m;
  let prev = new Array<number>(n + 1).fill(0); // سطر صفر: شروع از هر جای متن رایگان است
  for (let i = 1; i <= m; i++) {
    const cur = new Array<number>(n + 1);
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (pat[i - 1] === text[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  let best = m;
  for (let j = 0; j <= n; j++) if (prev[j] < best) best = prev[j];
  return best;
};

/** حداکثر غلط مجاز بر اساس طول عبارت */
const maxErr = (len: number): number => (len <= 3 ? 0 : len <= 5 ? 1 : len <= 8 ? 2 : 3);

const fieldsOf = (v: IrrVerb): string[] => {
  const prts = [v.prt, ...(v.altPrt || [])];
  const pps = [v.pp, ...(v.altPp || [])];
  const aux = v.aux === 'sein' ? 'ist' : 'hat';
  return [
    v.inf, ...prts, ...pps,
    ...pps.map(p => `${aux} ${p}`),
    ...(v.sep ? [`${v.sep}`] : []),
    v.fa,
  ].map(norm).filter(Boolean);
};

export interface IrrSearchResult { list: IrrVerb[]; fuzzy: boolean }

export const searchIrrVerbs = (verbs: IrrVerb[], query: string): IrrSearchResult => {
  const tokens = norm(query).split(' ').filter(Boolean);
  if (!tokens.length) return { list: verbs, fuzzy: false };

  const rows = verbs.map(v => ({ v, f: fieldsOf(v) }));

  // ۱) تطبیق دقیق (زیررشته): هر بخشِ عبارت باید در یکی از شکل‌ها یا معنی باشد
  const exact = rows
    .map(({ v, f }) => {
      let rank = 0;
      for (const t of tokens) {
        const hit = f.findIndex(x => x.includes(t));
        if (hit < 0) return null;
        const starts = f.some(x => x.startsWith(t));
        rank += (f[0].startsWith(t) ? 0 : starts ? 1 : 2); // مصدر اول، بعد شروع یکی از شکل‌ها، بعد وسط واژه
      }
      return { v, rank };
    })
    .filter((x): x is { v: IrrVerb; rank: number } => !!x);
  if (exact.length) {
    exact.sort((a, b) => a.rank - b.rank); // sort پایدار است؛ ترتیب الفبایی/مرتب‌سازی قبلی حفظ می‌شود
    return { list: exact.map(x => x.v), fuzzy: false };
  }

  // ۲) نزدیک‌ترین‌ها (غلط املایی)
  const near = rows
    .map(({ v, f }) => {
      let total = 0;
      for (const t of tokens) {
        const lim = maxErr(t.length);
        const d = Math.min(...f.map(x => approxSubstringDist(t, x)));
        if (d > lim) return null;
        total += d;
      }
      // مساوی بودن فاصله: فعلی که مصدرش به عبارت نزدیک‌تر است جلوتر
      return { v, total: total + Math.min(...tokens.map(t => approxSubstringDist(t, f[0]))) / 100 };
    })
    .filter((x): x is { v: IrrVerb; total: number } => !!x);
  near.sort((a, b) => a.total - b.total);
  return { list: near.slice(0, 12).map(x => x.v), fuzzy: true };
};
