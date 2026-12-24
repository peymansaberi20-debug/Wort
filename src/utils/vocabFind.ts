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

interface Index { lemma: Map<string, Word[]>; form: Map<string, Word[]>; stems: Map<string, Word[]> }
const cache = new WeakMap<Word[], Index>();

function build(words: Word[]): Index {
  const ix: Index = { lemma: new Map(), form: new Map(), stems: new Map() };
  const add = (m: Map<string, Word[]>, k: string, w: Word) => { if (k) m.set(k, [...(m.get(k) || []), w]); };
  for (const w of words) {
    const lemma = core(stripHeadAnnotation(w.de || ''));
    add(ix.lemma, lemma, w);
    if (lemma) add(ix.stems, stem(lemma), w);
    for (const value of [w.pl, w.prat, w.perf, w.conj, w.komparativ, w.superlativ, w.imperativDu, w.imperativIhr, w.imperativSie]) {
      for (const part of String(value || '').split(/[|,/;]/)) {
        const k = core(part);
        if (!k) continue;
        add(ix.form, k, w);
        add(ix.stems, stem(k), w);
      }
    }
  }
  return ix;
}

export function findVocabWord(token: string, words: Word[]): Word | null {
  const key = normToken(token);
  if (key.length < 2) return null;
  let ix = cache.get(words);
  if (!ix) cache.set(words, (ix = build(words)));
  const list = ix.lemma.get(key) || ix.form.get(key) || (isBasic(key) ? undefined : ix.stems.get(stem(key)));
  if (!list) return null;
  // حرف بزرگ → اسم (das Essen)، حرف کوچک → غیراسم (essen)
  const noun = /^\p{Lu}/u.test(token);
  return list.find(w => !!w.art === noun) || list[0];
}
