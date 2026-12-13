import { Word } from '../types';
import { findDuplicateWord } from './duplicates';
import { isFullDone } from './completion';
import { annotatedHeadword, isVerbHead, hasHeadAnnotation } from '../data/verbPrep';

/**
 * درخواست کاربر (تکمیل سریع): هر مسیر واردات/ادغام باید سرِ واژهٔ فعل را با
 * annotatedHeadword بیرون بکشد تا sich + حرف اضافه + حالت دستوری کنار فعل بنشیند.
 * این تابع idempotent است و غیرفعل‌ها دست‌نخورده می‌مانند.
 */
function applyHeadAnnotation(w: Word): Word {
  const de = String(w?.de || '').trim();
  if (!de) return w;
  // از قبل پسوند دارد → دست نمی‌زنیم
  if (hasHeadAnnotation(de)) return w;
  const pos = String(w.pos || '');
  const opts = { pos, art: w.art, conj: w.conj, notes: w.notes };
  if (!isVerbHead(de, opts)) return w;
  const ann = annotatedHeadword(de, opts);
  return ann && ann !== de ? { ...w, de: ann } : w;
}

/**
 * Safe merging of imported vocabulary into existing records.
 * - The existing record keeps its id, category, learning progress and history.
 * - Incoming non-empty values replace the old ones; empty / placeholder values never erase data.
 */

const CONTENT_FIELDS: (keyof Word)[] = [
  'de', 'art', 'fa', 'syn', 'synFa', 'ant', 'antFa', 'pl', 'pos', 'lvl', 'ex', 'exFa', 'ex2', 'ex2Fa',
  'conj', 'prat', 'perf', 'komparativ', 'superlativ', 'imperativDu', 'imperativIhr', 'imperativSie',
  'sep', 'cloze', 'ans', 'tags', 'notes', 'def', 'en', 'needsFull'
];

export const FIELD_LABELS: Record<string, string> = {
  de: 'کلمهٔ آلمانی', art: 'آرتیکل', fa: 'ترجمهٔ فارسی', syn: 'مترادف', synFa: 'ترجمهٔ مترادف', ant: 'متضاد',
  antFa: 'ترجمهٔ متضاد', pl: 'جمع', pos: 'نوع کلمه', lvl: 'سطح', ex: 'تعریف آلمانی (Bedeutung)', exFa: 'ترجمهٔ تعریف', ex2: 'مثال کاربردی',
  ex2Fa: 'ترجمهٔ مثال کاربردی', conj: 'صرف فعل', prat: 'Präteritum', perf: 'Perfekt', komparativ: 'Komparativ',
  superlativ: 'Superlativ', imperativDu: 'امر (du)', imperativIhr: 'امر (ihr)', imperativSie: 'امر (Sie)',
  sep: 'پیشوند جداشدنی', cloze: 'جملهٔ جای‌خالی', ans: 'پاسخ جای‌خالی', tags: 'برچسب‌ها', notes: 'یادداشت', def: 'تعریف آلمانی', en: 'معادل انگلیسی', cat: 'دسته'
};

const PLACEHOLDERS = new Set(['', '-', '—', '–', '...', '…', 'n/a', 'na', 'null', 'undefined', 'none', 'unknown', '?']);

/** True when the value carries no real information (empty or a placeholder). */
export const isEmptyValue = (v: unknown): boolean => {
  if (v === null || v === undefined) return true;
  if (Array.isArray(v)) return v.length === 0;
  return PLACEHOLDERS.has(String(v).trim().toLowerCase());
};

export interface MergeOptions {
  /** Replace the category by the incoming one (default: keep the existing category). */
  updateCategory?: boolean;
}

export function mergeWordUpdate(old: Word, incoming: Partial<Word>, opts: MergeOptions = {}): Word {
  const out: any = { ...old };
  CONTENT_FIELDS.forEach(f => {
    const v = (incoming as any)[f];
    if (!isEmptyValue(v)) out[f] = typeof v === 'string' ? v.trim() : v;
  });
  // درخواست کاربر: وقتی de جایگزین می‌شود، اگر فعل است پسوند دستوری‌اش را بیفزا
  if (!isEmptyValue(incoming.de)) {
    const ann = applyHeadAnnotation(out as Word);
    if (ann.de !== out.de) out.de = ann.de;
  }
  if (Array.isArray(incoming.acc) && incoming.acc.length) {
    out.acc = Array.from(new Set([...(old.acc || []), ...incoming.acc.filter(a => !isEmptyValue(a))]));
  }
  if (opts.updateCategory && !isEmptyValue(incoming.cat)) out.cat = incoming.cat;
  if (isEmptyValue(old.img) && !isEmptyValue(incoming.img)) out.img = incoming.img;
  // never touched: identity and learning data
  out.id = old.id;
  out.added = old.added;
  out.last = old.last;
  out.due = old.due;
  out.ivl = old.ivl;
  out.ease = old.ease;
  out.stage = old.stage;
  out.ok = old.ok;
  out.bad = old.bad;
  out.res = old.res;
  out.vip = old.vip;
  out.vipDirs = old.vipDirs;
  delete out.suggestedNewCat;
  return out as Word;
}

/**
 * تکمیل درجا (فلش‌کارت): فقط فیلدهای «خالی» واژه پر می‌شوند؛ چیزی که کاربر یا تکمیل قبلی نوشته دست‌نخورده می‌ماند.
 * دسته، آرتیکل/de موجود، عکس و همهٔ دادهٔ یادگیری (id/SRS/آمار) هیچ‌وقت تغییر نمی‌کنند.
 * جملهٔ جای‌خالی و پاسخش (cloze/ans/acc) فقط با هم پر می‌شوند تا با جملهٔ مثال ناهماهنگ نشوند.
 * needsFull فقط با «تکمیل کامل» false می‌شود.
 */
/** تکمیل نیمه فقط خط «ساختار:» می‌سازد: یادداشت قبلی هرگز پاک نمی‌شود؛ اگر خط ساختار ندارد، اضافه می‌شود */
export function withStructureLine(oldNotes?: string, incoming?: string): string {
  const old = String(oldNotes || '').trim();
  const line = String(incoming || '').split(/\r?\n/).map(l => l.trim()).find(l => l.startsWith('ساختار'));
  if (!line) return old;
  if (old.split(/\r?\n/).some(l => l.trim().startsWith('ساختار'))) return old;
  return old ? `${old}\n${line}` : line;
}

export function mergeCompletion(old: Word, incoming: Partial<Word>, depth: 'mid' | 'full'): Word {
  const out: any = { ...old };
  const SKIP = new Set(['de', 'needsFull', 'cloze', 'ans']);
  // بار اول: فقط جاهای خالی؛ دفعه‌های بعدِ «تکمیل کامل»: بازنویسی همه (مقدار خالی چیزی را پاک نمی‌کند)
  const rewrite = depth === 'full' && isFullDone(old);
  CONTENT_FIELDS.forEach(f => {
    if (SKIP.has(String(f))) return;
    const v = (incoming as any)[f];
    if ((rewrite || isEmptyValue((old as any)[f])) && !isEmptyValue(v)) out[f] = typeof v === 'string' ? v.trim() : v;
  });
  if ((rewrite || isEmptyValue(old.cloze)) && !isEmptyValue(incoming.cloze) && !isEmptyValue(incoming.ans)) {
    out.cloze = String(incoming.cloze).trim();
    out.ans = String(incoming.ans).trim();
    if (Array.isArray(incoming.acc) && incoming.acc.length) {
      out.acc = Array.from(new Set([...(old.acc || []), ...incoming.acc.filter(a => !isEmptyValue(a))]));
    }
  }
  if (isEmptyValue(old.cat) && !isEmptyValue(incoming.cat)) out.cat = incoming.cat;
  if (depth === 'full') { out.needsFull = false; out.fullAt = Date.now(); }
  if (depth === 'mid') {
    out.midAt = Date.now();
    const notes = withStructureLine(old.notes, incoming.notes);
    if (notes) out.notes = notes;
  }
  delete out.suggestedNewCat;
  return out as Word;
}

export interface FieldChange {
  field: string;
  label: string;
  from: string;
  to: string;
}

/** Fields that would change if `merged` replaced `old` (for the preview of the confirmation dialog). */
export function diffWords(old: Word, merged: Word): FieldChange[] {
  const out: FieldChange[] = [];
  [...CONTENT_FIELDS, 'cat' as keyof Word].forEach(f => {
    const a = String((old as any)[f] ?? '').trim();
    const b = String((merged as any)[f] ?? '').trim();
    if (a !== b) out.push({ field: String(f), label: FIELD_LABELS[String(f)] || String(f), from: a, to: b });
  });
  return out;
}

export interface Conflict {
  incoming: Word;
  existing: Word;
}

export interface ImportClassification {
  fresh: Word[];
  conflicts: Conflict[];
  invalid: { word: Partial<Word>; reason: string }[];
  /** Entries repeated inside the imported list itself (skipped). */
  repeated: Word[];
}

/** Splits an import into new words, words that already exist, invalid records and in-list repeats. */
export function classifyImport(incoming: Word[], existing: Word[]): ImportClassification {
  const res: ImportClassification = { fresh: [], conflicts: [], invalid: [], repeated: [] };
  const seen: Word[] = [];
  incoming.forEach(w => {
    if (!w || isEmptyValue(w.de)) {
      res.invalid.push({ word: w || {}, reason: 'کلمهٔ آلمانی خالی است' });
      return;
    }
    if (isEmptyValue(w.fa)) {
      res.invalid.push({ word: w, reason: `ترجمهٔ فارسی «${w.de}» خالی است` });
      return;
    }
    if (findDuplicateWord(w.de, w.art, seen, null, w.pos)) {
      res.repeated.push(w);
      return;
    }
    seen.push(w);
    const dup = findDuplicateWord(w.de, w.art, existing, null, w.pos);
    if (dup) res.conflicts.push({ incoming: w, existing: dup });
    else res.fresh.push(w);
  });
  return res;
}

export interface ImportDecision {
  existingId: string;
  incoming: Word;
  action: 'update' | 'keep';
}

export interface ImportResult {
  words: Word[];
  added: number;
  updated: number;
  skipped: number;
}

/**
 * Pure: applies an import plan to the word list. Nothing is changed unless the plan says so.
 * New words never reuse an id that already exists.
 */
export function applyImportPlan(
  existing: Word[],
  fresh: Word[],
  decisions: ImportDecision[],
  opts: MergeOptions = {},
  now: number = Date.now()
): ImportResult {
  const words = [...existing];
  const ids = new Set(words.map(w => w.id));
  let added = 0;
  let updated = 0;
  let skipped = 0;

  fresh.forEach((w, i) => {
    if (isEmptyValue(w?.de)) return;
    // the same rule as everywhere: a word that appeared in the meantime is not added twice
    if (findDuplicateWord(w.de, w.art, words, null, w.pos)) {
      skipped++;
      return;
    }
    let id = w.id;
    if (!id || ids.has(id)) id = `w${now.toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`;
    ids.add(id);
    // درخواست کاربر: سرِ واژهٔ فعل پسونددار شود (sich + prep + +A/+D/+G)
    const ann = applyHeadAnnotation({ ...w, id } as Word);
    words.push({ ...w, id, de: ann.de, added: w.added || now });
    added++;
  });

  decisions.forEach(d => {
    if (d.action !== 'update') {
      skipped++;
      return;
    }
    const idx = words.findIndex(x => x.id === d.existingId);
    if (idx < 0) {
      skipped++;
      return;
    }
    words[idx] = mergeWordUpdate(words[idx], d.incoming, opts);
    updated++;
  });

  return { words, added, updated, skipped };
}
