import { Word } from '../types';
import { stripHeadAnnotation } from '../data/verbPrep';

/**
 * The single duplicate rule of the application (manual entry, JSON import, bulk import, image
 * extraction, merge screen): Unicode NFC, whitespace cleanup, case folding; an article only has to
 * match when both entries have one.
 *
 * درخواست کاربر: اسم و فعل هم‌ریشه (das Essen ↔ essen) دو واژهٔ جدا هستند، نه تکراری — همین قانون
 * اینجا (گیت نهایی ذخیره) هم اعمال می‌شود، نه فقط در فرم. سرِ پسونددار فعل («warten auf +A») هم
 * با شکل ساده‌اش («warten») مقایسه می‌شود.
 */
const ARTS = ['der', 'die', 'das'];
const key = (s: string) => (s || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de');

export function parseEntry(input: string, selectedArt = ''): { de: string; art: string } {
  const t = key(input);
  const m = /^(der|die|das)\s+(.+)$/.exec(t);
  if (m) return { art: m[1], de: m[2] };
  const a = key(selectedArt);
  return { art: ARTS.includes(a) ? a : '', de: t };
}

export type EntryKind = 'noun' | 'verb' | null;

const VERB_POS_RE = /(^|[\s(/،,])(فعل|verb|verbum)([\s)/،,]|$)/i;
const NOUN_POS_RE = /(^|[\s(/،,])(اسم|nomen|substantiv|noun)([\s)/،,]|$)/i;
const INF_RE = /^[\p{L}]{2,}(?:en|ln|rn)$/u;

/**
 * نوع واژه برای تشخیص جفت اسم/فعل: برچسب pos، آرتیکل، سرِ پسونددار/sich، و در نبود همه
 * شکل ظاهری (مصدرِ حرف‌بزرگ = اسم، حرف‌کوچک = فعل). نامشخص/نوع دیگر (صفت…) → null.
 */
export function entryKind(input: string, art = '', pos = ''): EntryKind {
  const p = (pos || '').trim();
  if (p) {
    if (VERB_POS_RE.test(p)) return 'verb';
    if (NOUN_POS_RE.test(p)) return 'noun';
  }
  const raw = (input || '').normalize('NFC').trim();
  if (/^(der|die|das)\s+/i.test(raw) || ARTS.includes(key(art))) return 'noun';
  if (p) return null; // صفت، قید، حرف اضافه … — جفت اسم/فعل نیست
  if (/^sich\s/i.test(raw) || raw.includes('+')) return 'verb';
  const lemma = stripHeadAnnotation(raw).replace(/^sich\s+/i, '').trim();
  if (!INF_RE.test(lemma)) return null;
  return /^[A-ZÄÖÜ]/.test(lemma) ? 'noun' : 'verb';
}

/** شکل‌های قابل مقایسهٔ یک واژهٔ موجود: کامل، بدون حالت («warten auf»)، و برهنه («warten») */
const CASE_TAIL = /\s*\+\s*(?:akk|akkusativ|acc|accusative|dat|dativ|dative|gen|genitiv|genitive|a\/d|a|d|g)\b\.?\s*$/i;
const variantsOf = (de: string): { full: string; noCase: string; bare: string } => {
  const full = parseEntry(de).de;
  const noCase = key(String(de || '').replace(CASE_TAIL, ''));
  const bare = key(stripHeadAnnotation(String(de || '')));
  return { full, noCase, bare };
};

export function findDuplicateWord(
  input: string,
  selectedArt: string,
  words: Word[],
  excludeId?: string | null,
  pos = ''
): Word | null {
  const { de, art } = parseEntry(input, selectedArt);
  if (!de) return null;
  const tKind = entryKind(input, selectedArt, pos);
  return (
    words.find(w => {
      if (excludeId && w.id === excludeId) return false;
      const e = parseEntry(w.de, w.art);
      const v = variantsOf(w.de);
      // تطبیق واژه: برابرِ کامل، یا برابرِ بدون حالت، یا شکل ساده‌ای که کاربر نوشته = فعلِ پسونددار کتابخانه
      if (e.de !== de && v.noCase !== de && v.bare !== de) return false;
      // essen (فعل) و das Essen (اسم) دو واژهٔ جدا هستند، نه تکراری
      const eKind = entryKind(w.de, w.art, w.pos);
      if (tKind && eKind && tKind !== eKind) return false;
      return !art || !e.art || e.art === art;
    }) || null
  );
}

export const isDuplicateEntry = (candidate: Partial<Word>, words: Word[], excludeId?: string | null): boolean =>
  !!findDuplicateWord(candidate.de || '', candidate.art || '', words, excludeId, candidate.pos || '');
