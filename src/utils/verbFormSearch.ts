/** جستجوی شکل‌های فعل: مصدر ↔ Präteritum ↔ Perfekt/Partizip II (و شکل‌های صرف‌شده) */
import { Word } from '../types';
import { IRR_VERBS } from '../data/irregularVerbs';
import { splitConj, stripHeadAnnotation } from './conjugation';

const PREPS = /\s+(an|auf|aus|bei|für|gegen|in|mit|nach|über|um|von|vor|zu|unter|an\/auf)$/;
const AUX = /^(ist|hat|sind|haben|sein|war|hatte|bin|bist|habe|hast)\s+/;
const PRON = /^(ich|du|er\/sie\/es|er\/sie|er|es|wir|ihr|sie)\s+/;

const clean = (s: string): string =>
  String(s || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(PRON, '')
    .replace(AUX, '')
    .replace(/(^|\s)(sich|mich|dich|uns|euch)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const headKey = (de: string): string => clean(stripHeadAnnotation(de || '')).replace(PREPS, '');

/** «stand auf» → هم «stand auf» و هم «aufstand» */
const variants = (form: string): string[] =>
  String(form || '')
    .split(/[\/,;|]/)
    .map(clean)
    .filter(Boolean)
    .flatMap(f => {
      const p = f.split(' ');
      return p.length === 2 ? [f, p[1] + p[0]] : [f];
    });

/** شکل‌های منظم — فقط وقتی خود واژه Präteritum/Perfekt ثبت‌شده ندارد */
const regularForms = (inf: string, sep: string): string[] => {
  if (!/^[a-zäöüß]{2,}n$/.test(inf)) return [];
  const pre = sep && inf.startsWith(sep) ? sep : '';
  const base = inf.slice(pre.length);
  let stem = base.replace(/en$|n$/, '');
  if (/[td]$/.test(stem)) stem += 'e';
  const noGe = /^(be|ge|er|ver|zer|ent|emp|miss)/.test(base) || /ieren$/.test(base);
  const pp = pre + (noGe ? '' : 'ge') + stem + 't';
  return [pre ? `${stem}te ${pre}` : `${stem}te`, ...(pre ? [pre + stem + 'te'] : []), pp];
};

const BANK = new Map<string, string[]>(
  IRR_VERBS.map(v => [clean(v.inf), [...variants(v.prt), ...variants(v.pp)]])
);

const isNoun = (w: Word) => !!w.art;

function formsOf(w: Word): Set<string> {
  const head = headKey(w.de);
  const out = new Set<string>(head ? [head] : []);
  if (isNoun(w)) return out;
  const own = [w.prat, w.perf, ...splitConj(w.conj)].filter(Boolean);
  own.forEach(f => variants(f).forEach(v => out.add(v)));
  (BANK.get(head) || []).forEach(v => out.add(v));
  if (!w.prat && !w.perf && /verb/i.test(w.pos || '')) regularForms(head, w.sep || '').forEach(v => out.add(v));
  return out;
}

export interface FormMatch { word: Word; hint: string }

export function findByVerbForm(query: string, words: Word[], limit = 8): FormMatch[] {
  const raw = clean(query);
  const q = raw;
  const bare = raw.replace(PREPS, ''); // «warten auf» هم باید «warten» را پیدا کند (ولی «stand auf» دست‌نخورده می‌ماند)
  if (q.length < 3) return [];
  const all = words.map(w => ({ w, head: headKey(w.de), forms: formsOf(w) }));
  // همهٔ شکل‌های «هم‌خانوادهٔ» عبارت تایپ‌شده (از بانک بی‌قاعده و از واژگان خود کاربر)
  const keys = new Set<string>([q, ...(headKey(query) && /^sich\s|\+/.test(query) ? [bare] : [])]);
  BANK.forEach((forms, inf) => {
    if (inf === q || forms.includes(q)) [inf, ...forms].forEach(k => keys.add(k));
  });
  all.forEach(x => {
    if (!isNoun(x.w) && x.forms.has(q)) x.forms.forEach(k => keys.add(k));
  });
  const typed = query.trim().toLowerCase();
  return all
    // واژه‌ای که خودِ فعل پایه‌اش همان چیزی است که تایپ شده (مثلاً «beruhen» برای «beruhen auf + Dat.») در لیست هست؛ پیشنهاد «شاید منظورت…» نشود
    .filter(x => !isNoun(x.w) && x.w.de.trim().toLowerCase() !== typed && x.head !== q && x.head !== bare && [...x.forms].some(f => keys.has(f)))
    .slice(0, limit)
    .map(x => ({
      word: x.w,
      hint: [x.w.prat, x.w.perf].filter(Boolean).join(' · ')
    }));
}
