/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * tatoebaPack.ts — بارگذاری و انتخاب از «بستهٔ جمله‌های واقعی» (Tatoeba، CC BY 2.0 FR)
 *
 * بسته با اسکریپت scripts/build-tatoeba-pack.mjs (workflow «Build Tatoeba pack») ساخته و در
 * public/data/tatoeba-de.json قرار می‌گیرد؛ این‌جا فقط یک‌بار خوانده و در حافظه نگه داشته می‌شود.
 * اگر فایل هنوز ساخته نشده باشد، loadTatoebaPack() مقدار null می‌دهد و UI پیام راهنما نشان می‌دهد.
 */
import type { Word } from '../types';
import { stripHeadAnnotation } from '../data/verbPrep';

export type TatLevel = 'A1' | 'A2' | 'B1' | 'B2';
export interface TatSentence { id: number; text: string; level: TatLevel }
export interface TatPack {
  sentences: TatSentence[];
  built: string;
  /** واژهٔ کوچک‌شده → اندیس جمله‌ها (برای پیدا کردن جمله‌های واژه‌های کاربر) */
  byToken: Map<string, number[]>;
}

const LEVELS: TatLevel[] = ['A1', 'A2', 'B1', 'B2'];

export const tokensOf = (t: string): string[] => (t.toLowerCase().match(/[a-zäöüß]+/g) || []);

const baseUrl = (): string => {
  try { return String((import.meta as any).env?.BASE_URL || '/'); } catch { return '/'; }
};

let cache: Promise<TatPack | null> | null = null;

/** یک‌بار بارگذاری؛ در خطا null (و دفعهٔ بعد دوباره تلاش می‌شود) */
export const loadTatoebaPack = (): Promise<TatPack | null> => {
  if (!cache) {
    cache = (async () => {
      const r = await fetch(`${baseUrl()}data/tatoeba-de.json`);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const rows: any[] = Array.isArray(j?.s) ? j.s : [];
      const sentences: TatSentence[] = rows
        .filter(x => Array.isArray(x) && typeof x[1] === 'string' && LEVELS.includes(x[2]))
        .map(x => ({ id: Number(x[0]), text: String(x[1]), level: x[2] as TatLevel }));
      const byToken = new Map<string, number[]>();
      sentences.forEach((s, i) => {
        for (const tk of new Set(tokensOf(s.text))) {
          const a = byToken.get(tk);
          if (a) a.push(i); else byToken.set(tk, [i]);
        }
      });
      return { sentences, built: String(j?.built || ''), byToken } as TatPack;
    })().catch(() => { cache = null; return null; });
  }
  return cache;
};

/** سطح انتخابی → سطوح بسته به ترتیب نزدیکی (C1 → B2) */
const levelOrder = (level: string): TatLevel[] => {
  const base: TatLevel = (LEVELS as string[]).includes(level) ? (level as TatLevel) : level === 'C1' ? 'B2' : 'A2';
  const i = LEVELS.indexOf(base);
  return [...LEVELS].sort((a, b) => Math.abs(LEVELS.indexOf(a) - i) - Math.abs(LEVELS.indexOf(b) - i) || LEVELS.indexOf(a) - LEVELS.indexOf(b));
};

const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** شکل‌های صرفی محتمل یک واژهٔ کتابخانه (برای پیدا کردنش در جمله‌های واقعی) */
export const wordForms = (w: Word): string[] => {
  let de = '';
  try { de = stripHeadAnnotation(String(w.de || '')) || String(w.de || ''); } catch { de = String(w.de || ''); }
  de = de.replace(/\s*[（(][^)）]*[)）]\s*/g, ' ').replace(/^(der|die|das|sich)\s+/i, '').trim().toLowerCase();
  const first = (de.match(/[a-zäöüß]+/) || [''])[0];
  if (first.length < 3) return [];
  const forms = new Set<string>([first]);
  const pos = String(w.pos || '').trim();
  const isVerb = /فعل|verb/i.test(pos) || (!w.art && /(en|ern|eln)$/.test(first) && !/اسم|صفت|noun|adj/i.test(pos));
  if (isVerb && /en$/.test(first)) {
    const st = first.replace(/(e)?n$/, '');
    if (st.length >= 3) [st + 'e', st + 'st', st + 't', st + 'te', st + 'ten', st + 'en', 'ge' + st + 't', 'ge' + st + 'en'].forEach(f => forms.add(f));
  } else if (w.art || /اسم|noun/i.test(pos)) {
    [first + 's', first + 'n', first + 'en', first + 'e', first + 'es'].forEach(f => forms.add(f));
    const pl = (String((w as any).pl || '').toLowerCase().match(/[a-zäöüß]+/g) || []).filter(x => !['die', 'der', 'das'].includes(x));
    pl.forEach(f => forms.add(f));
  } else {
    [first + 'e', first + 'en', first + 'er', first + 'em', first + 'es'].forEach(f => forms.add(f));
  }
  return Array.from(forms);
};

export interface PickOpts {
  level: string;
  n: number;
  minWords?: number;
  maxWords?: number;
  /** واژه‌های کتابخانه؛ جمله‌هایی که این واژه‌ها را دارند اولویت می‌گیرند */
  prefer?: Word[];
  /** حداکثر تعداد واژهٔ کاربری که برای جست‌وجو بررسی می‌شود */
  preferLimit?: number;
}

const wordCount = (t: string): number => t.split(/\s+/).length;

/** n جملهٔ هم‌سطح؛ اول جمله‌های دارای واژه‌های کاربر، بعد تصادفی از همان سطح (و سطوح نزدیک) */
export const pickTatoeba = (pack: TatPack, o: PickOpts): TatSentence[] => {
  const minW = o.minWords ?? 3;
  const maxW = o.maxWords ?? 16;
  const ok = (s: TatSentence) => { const n = wordCount(s.text); return n >= minW && n <= maxW; };
  const order = levelOrder(o.level);
  const rank = (s: TatSentence) => order.indexOf(s.level);
  const out: TatSentence[] = [];
  const used = new Set<number>();
  const take = (s: TatSentence, idx: number) => { if (!used.has(idx) && ok(s)) { used.add(idx); out.push(s); } };

  // ۱) جمله‌های دارای واژه‌های کاربر — فقط از سطح انتخابی و نزدیک‌ترین سطح بعدی
  if (o.prefer && o.prefer.length) {
    const forms = new Set<string>();
    shuffle(o.prefer).slice(0, o.preferLimit ?? 400).forEach(w => wordForms(w).forEach(f => forms.add(f)));
    const hit = new Set<number>();
    forms.forEach(f => (pack.byToken.get(f) || []).forEach(i => hit.add(i)));
    const cand = shuffle(Array.from(hit)).filter(i => rank(pack.sentences[i]) <= 1 && ok(pack.sentences[i]));
    cand.sort((a, b) => rank(pack.sentences[a]) - rank(pack.sentences[b]));
    for (const i of cand) { if (out.length >= o.n) break; take(pack.sentences[i], i); }
  }
  // ۲) تکمیل تصادفی از سطح انتخابی، بعد سطوح نزدیک
  if (out.length < o.n) {
    for (const lvl of order) {
      const idxs = shuffle(pack.sentences.map((s, i) => (s.level === lvl ? i : -1)).filter(i => i >= 0));
      for (const i of idxs) { if (out.length >= o.n) break; take(pack.sentences[i], i); }
      if (out.length >= o.n) break;
    }
  }
  return shuffle(out).slice(0, o.n);
};

/* ───────────── جای خالی (Lücke) ───────────── */

export interface LueckeItem {
  id: number;
  /** جملهٔ کامل */
  text: string;
  /** بخش‌های جمله: [قبل از جای خالی, بعد از آن] */
  before: string;
  after: string;
  /** کلمه‌ای که حذف شده (همان شکل در جمله) */
  answer: string;
  /** اگر جای خالی از واژه‌های کتابخانه آمده */
  word?: Word;
}

/** کلمه‌های بسیار رایج که برای جای خالی خوب نیستند */
const STOP = new Set(['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer', 'und', 'oder', 'aber', 'ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'mich', 'dich', 'sich', 'mir', 'dir', 'ihm', 'ihn', 'uns', 'euch', 'ist', 'sind', 'war', 'waren', 'bin', 'bist', 'hat', 'habe', 'haben', 'hatte', 'wird', 'werden', 'wurde', 'nicht', 'kein', 'keine', 'mit', 'für', 'von', 'bei', 'nach', 'aus', 'auf', 'über', 'unter', 'zum', 'zur', 'vom', 'beim', 'ins', 'dass', 'weil', 'wenn', 'ob', 'als', 'wie', 'was', 'wer', 'wo', 'mein', 'dein', 'sein', 'ihre', 'noch', 'sehr', 'auch', 'nur', 'schon', 'dann', 'doch', 'immer', 'heute', 'gestern', 'morgen', 'hier', 'dort', 'jetzt', 'etwas', 'viel', 'viele', 'alle', 'alles', 'dieser', 'diese', 'dieses', 'wegen', 'wieder', 'bitte']);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** جای کلمه (اولین رخداد، با مرز کلمه) را در متن اصلی پیدا می‌کند — حروف اصلی حفظ می‌شود */
const locate = (text: string, token: string): { before: string; answer: string; after: string } | null => {
  const m = new RegExp(`(^|[^A-Za-zÄÖÜäöüß])(${escapeRe(token)})(?![A-Za-zÄÖÜäöüß])`, 'i').exec(text);
  if (!m) return null;
  const start = m.index + m[1].length;
  return { before: text.slice(0, start), answer: m[2], after: text.slice(start + m[2].length) };
};

/**
 * از جمله‌ها آیتم جای‌خالی می‌سازد.
 *  mine=true : کلمهٔ حذف‌شده از واژه‌های کتابخانهٔ کاربر است (با ترجمهٔ فارسی‌اش به‌عنوان راهنما)
 *  mine=false: بلندترین کلمهٔ محتوایی جمله (≥ ۵ حرف، غیر از کلمه‌های رایج)
 */
export const buildLueckeItems = (sentences: TatSentence[], words: Word[], mine: boolean): LueckeItem[] => {
  const formToWord = new Map<string, Word>();
  if (mine) {
    for (const w of words) for (const f of wordForms(w)) if (!formToWord.has(f)) formToWord.set(f, w);
  }
  const items: LueckeItem[] = [];
  for (const s of sentences) {
    const toks = tokensOf(s.text);
    let pick: { token: string; word?: Word } | null = null;
    if (mine) {
      const hit = toks.find(t => formToWord.has(t) && t.length >= 3 && !STOP.has(t));
      if (hit) pick = { token: hit, word: formToWord.get(hit) };
    } else {
      const cands = toks.filter(t => t.length >= 5 && !STOP.has(t));
      if (cands.length) pick = { token: cands.sort((a, b) => b.length - a.length)[0] };
    }
    if (!pick) continue;
    const loc = locate(s.text, pick.token);
    if (!loc) continue;
    items.push({ id: s.id, text: s.text, before: loc.before, after: loc.after, answer: loc.answer, word: pick.word });
  }
  return items;
};

/** مقایسهٔ پاسخ: حروف بزرگ/کوچک و ß↔ss مهم نیست */
export const sameAnswer = (typed: string, answer: string): boolean => {
  const n = (x: string) => x.trim().toLowerCase().replace(/ß/g, 'ss').replace(/[.,!?;:]+$/g, '');
  return !!typed.trim() && n(typed) === n(answer);
};
