/** واژهٔ زیرنویس → مدخلِ کتابخانه (مصدر، صرف، جمع، …) برای باز کردن پروفایل */
import type { Word } from '../types';
import { stripHeadAnnotation } from '../data/verbPrep';
import { normToken } from './shadowScore';
import { isBasic, stem } from './videoSmart';

const set = (s: string) => new Set(s.split(' ').map(normToken));
/** به ترتیب حذف می‌شوند و هیچ‌وقت آخرین توکن را نمی‌برند */
const FILLERS = [
  set('der die das sich mich dich uns euch mir dir ich du er sie es wir ihr am'),
  set('ist sind hat haben bin bist habe hast wird werden'),
  set('ab an auf aus bei ein mit nach vor zu um von für über unter durch gegen her hin los weg zurück'),
];

/** تنها واژهٔ اصلی یک فرم؛ برای عبارت‌های چندواژه‌ای خالی */
function core(form: string): string {
  let t = form.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').split(/[^\p{L}-]+/u).filter(x => x && !x.startsWith('-')).map(normToken).filter(Boolean);
  for (const f of FILLERS) {
    const rest = t.filter(x => !f.has(x));
    if (rest.length) t = rest;
  }
  return t.length === 1 && t[0].length >= 2 ? t[0] : '';
}

/** split = فرمِ جداشده («rief an»): «rief» تنها، می‌تواند rufen هم باشد، پس حدسی است */
interface Index { lemma: Map<string, Word[]>; form: Map<string, Word[]>; split: Map<string, Word[]>; stems: Map<string, Word[]> }
const cache = new WeakMap<Word[], Index>();

function build(words: Word[]): Index {
  const ix: Index = { lemma: new Map(), form: new Map(), split: new Map(), stems: new Map() };
  const add = (m: Map<string, Word[]>, k: string, w: Word) => { if (k) m.set(k, [...(m.get(k) || []), w]); };
  for (const w of words) {
    const lemma = core(stripHeadAnnotation(w.de || ''));
    add(ix.lemma, lemma, w);
    if (lemma) add(ix.stems, stem(lemma), w);
    for (const value of [w.pl, w.prat, w.perf, w.conj, w.komparativ, w.superlativ, w.imperativDu, w.imperativIhr, w.imperativSie]) {
      for (const part of String(value || '').split(/[|,/;]/)) {
        const k = core(part);
        if (!k) continue;
        const detached = part.split(/[^\p{L}-]+/u).map(normToken).some(t => t.length >= 2 && t !== k && k !== lemma && lemma.startsWith(t));
        add(detached ? ix.split : ix.form, k, w);
        add(ix.stems, stem(k), w);
      }
    }
  }
  return ix;
}

const indexOf = (words: Word[]) => {
  let ix = cache.get(words);
  if (!ix) cache.set(words, (ix = build(words)));
  return ix;
};

const isNoun = (w: Word) => !!w.art || /^\p{Lu}/u.test(stripHeadAnnotation(w.de || '').replace(/^sich\s+/i, '').trim());

export interface VocabMatch { sure: Word[]; guess: Word[] }

/** همهٔ مدخل‌های هم‌شکل برای نمایش معنی.
 *  sure = خود واژه یا صرفِ ثبت‌شده؛ guess = فقط ریشه یا فرمِ جداشده (فقط وقتی sure خالی است).
 *  atStart = اول جمله، که حرف بزرگ نشان‌دهندهٔ اسم‌بودن نیست. */
export function matchVocab(token: string, words: Word[], atStart = false): VocabMatch {
  const key = normToken(token);
  if (key.length < 2) return { sure: [], guess: [] };
  const ix = indexOf(words);
  const noun = /^\p{Lu}/u.test(token);
  const fits = (w: Word) => isNoun(w) === noun;
  let sure = [...new Set([...(ix.lemma.get(key) || []), ...(ix.form.get(key) || [])])];
  if (!atStart && sure.some(fits)) sure = sure.filter(fits);
  sure.sort((a, b) => Number(fits(b)) - Number(fits(a)));
  if (sure.length) return { sure, guess: [] };
  const near = [...(ix.split.get(key) || []), ...(isBasic(key) ? [] : ix.stems.get(stem(key)) || [])];
  return { sure, guess: [...new Set(near)].filter(w => atStart || fits(w)) };
}

export function findVocabWord(token: string, words: Word[]): Word | null {
  const key = normToken(token);
  if (key.length < 2) return null;
  const ix = indexOf(words);
  const list = ix.lemma.get(key) || ix.form.get(key) || ix.split.get(key) || (isBasic(key) ? undefined : ix.stems.get(stem(key)));
  if (!list) return null;
  // حرف بزرگ → اسم (das Essen)، حرف کوچک → غیراسم (essen)
  const noun = /^\p{Lu}/u.test(token);
  return list.find(w => !!w.art === noun) || list[0];
}
