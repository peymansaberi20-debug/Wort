/** امکانات هوشمند ویدیوی زیرنویس‌دار: برآورد سختی، واژه‌های تازه، کوییز */
import { useSyncExternalStore } from 'react';
import type { Word } from '../types';
import { normToken } from './shadowScore';
import { generateText, hasApiKey } from './aiProvider';
import { parseAI } from './ai';
import { translateOne, getFa } from './podFa';
import { wiktEntry } from './wiktionary';

export const VIDEO_CAT = 'ویدیو';

/** واژه‌های دستوری پایه؛ «بلد» حساب می‌شوند و در فهرست تازه‌ها نمی‌آیند */
const BASIC = new Set(`der die das den dem des ein eine einen einem einer eines kein keine keinen keinem keiner ich du er sie es wir ihr mich dich ihn uns euch mir dir ihm ihnen mein meine meinen meinem meiner dein deine sein seine seinen seinem seiner ihre ihren ihrem ihrer unser unsere unseren man sich wer was wie wo wann warum und oder aber denn weil dass wenn als ob doch sondern nicht auch nur noch schon so sehr ja nein mal dann da hier dort jetzt immer nie in im an am auf aus bei beim mit nach von vom zu zum zur für über unter vor hinter neben zwischen durch um ohne gegen bis seit ist bin bist sind seid war warst waren wart gewesen habe hab hast hat haben habt hatte hatten gehabt werde wirst wird werden werdet wurde wurden worden geworden kann kannst können könnt konnte muss musst müssen müsst musste will willst wollen wollt wollte soll sollst sollen sollte darf darfst dürfen mag mögen möchte möchten würde würden wäre wären hätte hätten dieser diese dieses diesen diesem jeder jede jedes alle alles viel viele mehr ganz gut eins zwei drei`.split(' ').map(normToken));

export const isBasic = (key: string) => BASIC.has(key);
export const stem = (t: string) => { const s = t.replace(/(sten|ten|test|tet|en|er|es|em|st|te|e|n|s|t)$/, ''); return s.length >= 3 ? s : t; };

export const sentencesWords = (text: string): string[] => text.match(/\p{L}+(?:-\p{L}+)*/gu) || [];

export interface NewWord { key: string; word: string; count: number; example: string }
/** unique = تعداد واژه‌های یکتای ویدیو؛ pct = (unique − fresh) / unique */
export interface Analysis { total: number; known: number; unique: number; pct: number; fresh: NewWord[] }

export const coverage = (unique: number, fresh: number) => (unique ? Math.round(((unique - fresh) / unique) * 100) : 0);

/** کلید نرمال‌شده → آیا واژه در کتابخانه نیست؟ (منطق مشترک فهرست Neue Wörter و زیرنویس تمام‌صفحه) */
export function newWordTest(known: Set<string>): (key: string) => boolean {
  // متن بلند پادکست صدها خط دارد؛ ریشه‌ها یک بار برای هر کتابخانه ساخته می‌شوند
  let stems = stemCache.get(known);
  if (!stems) stemCache.set(known, (stems = new Set([...known].map(stem))));
  const s = stems;
  return key => key.length >= 2 && !BASIC.has(key) && !known.has(key) && !s.has(stem(key));
}
const stemCache = new WeakMap<Set<string>, Set<string>>();

/** افزوده‌شده‌ها تا بستن برنامه دوباره «تازه» حساب نمی‌شوند (فرم صرف‌شده شاید در کتابخانه نباشد) */
let added: ReadonlySet<string> = new Set<string>();
const addedSubs = new Set<() => void>();
export const markVideoAdded = (keys: string[]) => { added = new Set([...added, ...keys]); addedSubs.forEach(f => f()); };
export const useVideoAdded = () => useSyncExternalStore(f => { addedSubs.add(f); return () => { addedSubs.delete(f); }; }, () => added);

/** known = فرم‌های نرمال‌شدهٔ کتابخانه (utils/knownWords) */
export function analyzeSubs(sentences: string[], known: Set<string>): Analysis {
  const isNew = newWordTest(known);
  const fresh = new Map<string, NewWord>();
  const unique = new Set<string>();
  let total = 0, ok = 0;
  for (const s of sentences) for (const w of sentencesWords(s)) {
    const key = normToken(w);
    if (key.length < 2) continue;
    total++;
    unique.add(key);
    if (!isNew(key)) { ok++; continue; }
    const old = fresh.get(key);
    if (old) { old.count++; if (w[0] !== old.word[0] && w[0] === w[0].toLowerCase()) old.word = w; }
    else fresh.set(key, { key, word: w, count: 1, example: s });
  }
  return { total, known: ok, unique: unique.size, pct: coverage(unique.size, fresh.size), fresh: [...fresh.values()].sort((a, b) => b.count - a.count) };
}

export interface Question { q: string; options: string[]; answer: string }

const shuffle = <T,>(a: T[], rnd: () => number) => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
};

/** جای‌خالی بدون هوش مصنوعی: واژهٔ تازهٔ هر جمله، با سه گزینه از همین ویدیو */
export function gapQuiz(a: Analysis, n = 5, rnd: () => number = Math.random): Question[] {
  const pool = a.fresh.filter(f => f.key.length >= 4);
  const used = new Set<string>(), out: Question[] = [];
  for (const f of shuffle(pool, rnd)) {
    if (out.length >= n) break;
    if (used.has(f.example) || sentencesWords(f.example).length < 4) continue;
    const others = shuffle(pool.filter(o => o.key !== f.key && !sentencesWords(f.example).some(w => normToken(w) === o.key)), rnd).slice(0, 3);
    if (others.length < 3) continue;
    used.add(f.example);
    const q = f.example.replace(new RegExp(`(?<!\\p{L})${f.word}(?!\\p{L})`, 'giu'), '_____');
    out.push({ q, answer: f.word, options: shuffle([f.word, ...others.map(o => o.word)], rnd) });
  }
  return out;
}

export async function aiQuiz(sentences: string[]): Promise<Question[]> {
  const text = sentences.join(' ').slice(0, 6000);
  const raw = await generateText(`Write 5 comprehension questions in simple German about this video transcript. Return ONLY a JSON array: [{"q":"...","options":["...","...","..."],"answer":"exact text of the correct option"}]\n\n${text}`, { json: true, timeoutMs: 40000, retries: 1 });
  const out = (parseAI(raw) as Question[])
    .filter(x => x?.q && Array.isArray(x.options) && x.options.length > 1 && x.options.includes(x.answer))
    .map(x => ({ q: String(x.q), answer: x.answer, options: shuffle(x.options, Math.random) }));
  if (!out.length) throw new Error('کوییز قابل استفاده‌ای برنگشت.');
  return out;
}

/** معنی، مصدر/مفرد و آرتیکل واژه‌های انتخابی؛ بدون کلید: ترجمهٔ ساده */
export async function describeWords(list: NewWord[], onFound?: (key: string) => void): Promise<Partial<Word>[]> {
  const got = new Map<string, any>();
  if (hasApiKey()) {
    try {
      for (let i = 0; i < list.length; i += 15) {
        const raw = await generateText(`German words with context. For each give the dictionary form (infinitive / nominative singular), article for nouns, and a short Persian meaning in this context. Return ONLY a JSON array [{"w":"input word","de":"...","art":"der|die|das|","pos":"اسم|فعل|صفت|قید","fa":"..."}]\n${list.slice(i, i + 15).map(x => `${x.word} — ${x.example}`).join('\n')}`, { json: true, timeoutMs: 40000, retries: 1 });
        for (const r of parseAI(raw)) if (r?.w && r.de && r.fa) got.set(normToken(String(r.w)), r);
      }
    } catch { /* مسیر ساده */ }
  }
  const out: Partial<Word>[] = [];
  for (const x of list) {
    await translateOne(x.example).catch(() => undefined);
    let r = got.get(x.key);
    if (!r) {
      await translateOne(x.word).catch(() => undefined);
      if (!getFa(x.word)) continue; // کارت بی‌معنی ساخته نمی‌شود
      const wk = await wiktEntry(x.word).catch(() => null);
      r = { de: x.word, fa: getFa(x.word), art: wk?.kind === 'noun' ? wk.art : '', pos: ({ noun: 'اسم', verb: 'فعل', adj: 'صفت' } as Record<string, string>)[wk?.kind || ''] || '' };
    }
    out.push({ de: String(r.de), fa: String(r.fa), art: String(r.art || ''), pos: String(r.pos || ''), ex: x.example, exFa: getFa(x.example), cat: VIDEO_CAT });
    onFound?.(x.key);
  }
  return out;
}
