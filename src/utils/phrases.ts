/** phrases.ts — منطق خالص تمرین عبارت‌ها: جای‌خالی، تطبیق پاسخ، شباهت و جعبه‌های لایتنر */
export interface Cloze { before: string; answer: string; after: string; hint: string }

/** متن بدون نشانگرها: *ستاره* و ... حذف می‌شود و (+A) نگه داشته می‌شود */
export const plain = (de: string): string => de.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
/** متن برای تطبیق «کامل‌نویسی»: بدون ... و بدون پرانتز حالت */
export const expectedFull = (de: string): string => plain(de).replace(/\.\.\./g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

export function makeCloze(de: string): Cloze {
  const m = /\*([^*]+)\*/.exec(de);
  let answer: string; let start: number;
  if (m) { answer = m[1]; start = m.index; }
  else {
    const tokens = [...de.matchAll(/[A-Za-zÄÖÜäöüß]+/g)].filter(t => t[0].length >= 5);
    const best = tokens.sort((a, b) => b[0].length - a[0].length)[0];
    answer = best ? best[0] : de; start = best ? best.index! : 0;
  }
  const rawBefore = de.slice(0, start).replace(/\*/g, '');
  const rest = de.slice(start + (m ? m[0].length : answer.length)).replace(/\*/g, '');
  return { before: rawBefore, answer, after: rest, hint: `${answer[0]}${'·'.repeat(Math.max(0, answer.length - 1))} (${answer.length})` };
}

export const normAns = (s: string): string =>
  s.toLowerCase().trim().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/[.,;:!?"“”„'’()]/g, '').replace(/\s+/g, ' ');

export function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
export const similarity = (a: string, b: string): number => {
  const x = normAns(a), y = normAns(b);
  const L = Math.max(x.length, y.length);
  return L === 0 ? 1 : 1 - levenshtein(x, y) / L;
};

export type Verdict = 'ok' | 'close' | 'bad';
/** جای‌خالی: دقیق (بدون حساسیت به حروف/umlaut) یا تایپ کل عبارت */
export function judgeCloze(input: string, c: Cloze, de: string): Verdict {
  const v = normAns(input);
  if (!v) return 'bad';
  if (v === normAns(c.answer) || v === normAns(expectedFull(de))) return 'ok';
  return similarity(input, c.answer) >= 0.8 && c.answer.length >= 5 ? 'close' : 'bad';
}
export function judgeFull(input: string, de: string): Verdict {
  const s = similarity(input, expectedFull(de));
  return s >= 0.97 ? 'ok' : s >= 0.85 ? 'close' : 'bad';
}

/** لایتنر: فاصلهٔ جعبه‌ها به روز */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30];
export interface PhraseRec { id: string; box: number; due: number; ok: number; bad: number; last: number }
export function grade(rec: PhraseRec | undefined, id: string, correct: boolean, now = Date.now()): PhraseRec {
  const r: PhraseRec = rec ? { ...rec } : { id, box: 0, due: 0, ok: 0, bad: 0, last: 0 };
  if (correct) { r.box = Math.min(BOX_DAYS.length - 1, r.box + 1); r.ok++; } else { r.box = 0; r.bad++; }
  r.last = now;
  r.due = correct ? now + BOX_DAYS[r.box] * 86400000 : now;
  return r;
}
export const isLearned = (r?: PhraseRec): boolean => !!r && r.box >= 3;
export const isDue = (r: PhraseRec | undefined, now = Date.now()): boolean => !!r && r.due <= now;

/** صف تمرین: اول سررسیدها (قدیمی‌ترین)، بعد دیده‌نشده‌ها به ترتیب کتاب */
export function buildQueue<T extends { id: string }>(items: T[], recs: Record<string, PhraseRec>, size = 10, now = Date.now()): T[] {
  const due = items.filter(i => isDue(recs[i.id], now)).sort((a, b) => recs[a.id].due - recs[b.id].due);
  const fresh = items.filter(i => !recs[i.id]);
  return [...due, ...fresh].slice(0, size);
}
