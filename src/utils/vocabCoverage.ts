/**
 * vocabCoverage.ts — ردیاب پوشش واژگان: مقایسهٔ کتابخانهٔ کاربر با یک فهرست مرجع (مثلاً «wichtige B2»).
 * تطبیق بر پایهٔ «کلید نرمال‌شدهٔ واژه»: بدون آرتیکل، بدون «sich»، بدون «+A/+D/+G»، بدون علامت جداشدنی «/»،
 * حروف کوچک و umlaut/ß یکسان. فعل+حرف‌اضافه (verlassen auf) با خودِ فعل (verlassen) هم تطبیق می‌خورد.
 */
export interface RefLike { de: string; art: string; pos: string }
export interface WordLike { de: string; art?: string }

const PREPS = new Set(['auf', 'an', 'in', 'mit', 'zu', 'von', 'über', 'für', 'gegen', 'vor', 'nach', 'bei', 'aus', 'um', 'zwischen', 'unter']);

export function baseKey(de: string): string {
  let s = String(de || '').toLowerCase();
  s = s.replace(/\s*\+\s*(akk|akkusativ|dat|dativ|gen|genitiv|a|d|g)\b\.?/g, '');
  s = s.replace(/\(.*?\)/g, ' ').replace(/\//g, '').replace(/^(der|die|das)\s+/, '').replace(/^sich\s+/, '');
  s = s.replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[^a-z0-9 -]+/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}
/** کلید بدون حرف اضافهٔ پایانی («verlassen auf» → «verlassen»)؛ اگر نبود همان baseKey */
export function altKey(key: string): string {
  const t = key.split(' ');
  return t.length >= 2 && PREPS.has(t[t.length - 1]) ? t.slice(0, -1).join(' ') : key;
}

export interface KeyIndex { base: Set<string>; alt: Set<string> }
export function indexWords(words: WordLike[]): KeyIndex {
  const base = new Set<string>(), alt = new Set<string>();
  words.forEach(w => { const k = baseKey(w.de); if (k) { base.add(k); alt.add(altKey(k)); } });
  return { base, alt };
}
export function isCovered(ref: RefLike, idx: KeyIndex): boolean {
  const k = baseKey(ref.de);
  if (!k) return true;
  if (idx.base.has(k)) return true;
  const a = altKey(k);
  return a !== k && (idx.base.has(a) || idx.alt.has(a));
}

export interface SectionCov { sec: number; total: number; covered: number; pct: number; missing: number[] }
export interface Coverage { total: number; covered: number; pct: number; sections: SectionCov[] }

/** rows: فهرست مرجع؛ secOf(i): شمارهٔ بخشِ ردیف i */
export function computeCoverage(words: WordLike[], rows: RefLike[], secOf: (i: number) => number, secCount: number): Coverage {
  const idx = indexWords(words);
  const sections: SectionCov[] = Array.from({ length: secCount }, (_, sec) => ({ sec, total: 0, covered: 0, pct: 0, missing: [] }));
  let covered = 0;
  rows.forEach((r, i) => {
    const s = sections[secOf(i)];
    s.total++;
    if (isCovered(r, idx)) { s.covered++; covered++; } else s.missing.push(i);
  });
  sections.forEach(s => { s.pct = s.total ? Math.round((s.covered / s.total) * 100) : 100; });
  return { total: rows.length, covered, pct: rows.length ? Math.round((covered / rows.length) * 100) : 0, sections };
}
