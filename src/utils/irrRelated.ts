/**
 * irrRelated.ts — فعل‌های بی‌قاعدهٔ هم‌آهنگ (هم‌الگوی تغییر واکه: ablaut)
 *   trinken – trank – getrunken  ↔  finden – fand – gefunden ↔ singen – sang – gesungen   (i – a – u)
 * الگو = واکهٔ هستهٔ آخرِ ریشهٔ مصدر، Präteritum و Partizip II.
 */
import { IRR_VERBS, type IrrVerb } from '../data/irregularVerbs';
import { isIrregularPp, isIrregularPrt, normDe } from './irrDiff';

const VOWELS = /[aeiouäöüy]+/g;

/** واکهٔ هستهٔ آخر یک شکل (پس از حذف پایانه) */
const nucleus = (form: string): string => {
  const m = normDe(form).replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü');
  const all = m.match(VOWELS);
  return all ? all[all.length - 1] : '';
};

const cleanStem = (inf: string): string => {
  const s = inf.trim().toLowerCase().replace(/^sich\s+/, '');
  return s.endsWith('en') ? s.slice(0, -2) : s.endsWith('n') ? s.slice(0, -1) : s;
};
const cleanPrt = (prt: string): string =>
  prt.trim().toLowerCase().replace(/^(er|sie|es|ich)\s+/, '').split(/\s+/)[0] || '';
/** Partizip II کامل (بدون فعل کمکی) */
const fullPp = (pp: string): string =>
  pp.trim().toLowerCase().replace(/^(hat|ist|habe|bin)\s+/, '').split(/\s*[\/,;]\s*/)[0].split(/\s+/).pop() || '';
const cleanPp = (pp: string): string => {
  const f = fullPp(pp);
  return f.endsWith('en') ? f.slice(0, -2) : f.endsWith('t') ? f.slice(0, -1) : f;
};

/** کلید الگو، مثلاً «i|a|u»؛ اگر فعل بی‌قاعده نباشد یا الگو ناقص باشد → '' */
export function ablautKey(inf: string, prt: string, pp: string): string {
  const a = nucleus(cleanStem(inf)), b = nucleus(cleanPrt(prt).replace(/(e)?te$/, '')), c = nucleus(cleanPp(pp));
  return a && b && c ? `${a}|${b}|${c}` : '';
}

const irregular = (inf: string, prt: string, pp: string): boolean =>
  isIrregularPrt(inf, cleanPrt(prt)) || isIrregularPp(inf, fullPp(pp));

const groupByKey = (verbs: IrrVerb[]): Map<string, IrrVerb[]> => {
  const map = new Map<string, IrrVerb[]>();
  verbs.forEach(v => {
    if (!irregular(v.inf, v.prt, v.pp)) return;
    const k = ablautKey(v.inf, v.prt, v.pp);
    if (k) map.set(k, [...(map.get(k) || []), v]);
  });
  return map;
};

/**
 * فعل‌های بی‌قاعدهٔ هم‌آهنگ با فعل داده‌شده (خودش حذف می‌شود).
 * اگر Präteritum و Perfekt هیچ‌کدام بی‌قاعده نباشند، فهرست خالی است.
 */
export function relatedIrregular(inf: string, prt: string, pp: string, extra: IrrVerb[] = []): IrrVerb[] {
  if (!prt && !pp) return [];
  if (!irregular(inf, prt, pp)) return [];
  const k = ablautKey(inf, prt, pp);
  if (!k) return [];
  const self = inf.trim().toLowerCase().replace(/^sich\s+/, '');
  // بانک آماده + فعل‌های بی‌قاعدهٔ خودِ کاربر در واژگان (بدون تکرار)
  const seen = new Set(IRR_VERBS.map(v => v.inf.toLowerCase()));
  const all = [...IRR_VERBS, ...extra.filter(v => !seen.has(v.inf.toLowerCase()))];
  return (groupByKey(all).get(k) || [])
    .filter(v => v.inf.toLowerCase() !== self)
    .sort((x, y) => x.lvl.localeCompare(y.lvl) || x.inf.localeCompare(y.inf, 'de'));
}
