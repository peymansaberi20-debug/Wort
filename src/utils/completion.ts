import { Word } from '../types';

/** وضعیت تکمیل واژه — مرجع مشترک همهٔ دکمه‌های «تکمیل کامل / نیمه» */
const has = (v: unknown): boolean => !['', '-', '—', '–', '...', '…'].includes(String(v ?? '').trim());

/** اطلاعات تکمیل نیمه پر است؟ (متضاد اختیاری است، چون خیلی واژه‌ها متضاد ندارند) */
export function isMidFilled(w: Partial<Word>): boolean {
  if (w.midAt || w.fullAt) return true;
  if (![w.fa, w.en, w.pos, w.lvl, w.syn].every(has)) return false;
  const pos = String(w.pos || '');
  if (/Nomen|اسم/.test(pos)) return has(w.art) && has(w.pl);
  if (/Verb|فعل|Adjektiv|صفت/.test(pos)) return /(^|\n)\s*ساختار/.test(String(w.notes || ''));
  return true;
}

/** قبلاً کامل تکمیل شده؟ اگر بله، «تکمیل کامل» بعدی همه‌چیز را بازنویسی می‌کند */
export function isFullDone(w: Partial<Word>): boolean {
  if (w.fullAt) return true;
  return !w.needsFull && [w.fa, w.en, w.pos, w.lvl, w.ex, w.exFa, w.ex2, w.ex2Fa, w.cloze, w.ans].every(has);
}
