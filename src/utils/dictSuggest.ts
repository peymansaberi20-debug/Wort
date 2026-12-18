/**
 * dictSuggest.ts — پیشنهاد واژه‌های دیکشنری هنگام جستجو (شبیه دیواژه)
 *
 * ۱) سرواژه‌های آلمانی با همان پیشوند از de.wiktionary (رایگان، بدون کلید)
 * ۲) ترجمهٔ فارسی (فقط یک معادل) با «یک» درخواست دسته‌ای به هوش مصنوعی، فقط برای واژه‌های کش‌نشده
 * ۳) کش: getExplain/saveExplain → دستگاه + بانک مشترک ابری؛ بار بعد و برای همهٔ کاربران بدون هوش مصنوعی
 */
import { Word } from '../types';
import { generateWithGemini, parseAI } from './ai';
import { getExplain, saveExplain } from './aiCache';

export interface DictHit { de: string; art: string; fa: string; pos: string }

const KIND = 'dict1';
const stripArt = (s: string) => s.toLowerCase().replace(/^(der|die|das)\s+/i, '').trim();

const WIKT = 'https://de.wiktionary.org/w/api.php';
const okTitle = (t: string) => !!t && !/[:/()\d]/.test(t) && t.length <= 30;

/** سرواژه‌هایی که q «هرجای» آن‌ها باشد؛ اول آن‌هایی که با q شروع می‌شوند، بعد بقیه (کوتاه‌تر جلوتر) */
async function fetchHeadwords(q: string, signal: AbortSignal): Promise<string[]> {
  const ql = q.toLowerCase();
  const cap = q.charAt(0).toUpperCase() + q.slice(1);
  const variants = Array.from(new Set([q, cap]));
  const get = async (url: string): Promise<any> => {
    try { return await (await fetch(url, { signal })).json(); } catch { return null; }
  };
  const jobs: Promise<string[]>[] = [];
  // ۱) پیشوندی (opensearch) — سریع و دقیق برای واژه‌هایی که با q شروع می‌شوند
  for (const v of variants) {
    jobs.push(get(`${WIKT}?action=opensearch&search=${encodeURIComponent(v)}&limit=20&namespace=0&format=json&origin=*`)
      .then(j => (Array.isArray(j?.[1]) ? (j[1] as string[]) : [])));
  }
  // ۲) «شامل» بودن در عنوان: جستجوی ویکی‌واژه با ستاره (مثلاً *arbeit* → Zusammenarbeit، Arbeitsplatz …)
  for (const srsearch of [`intitle:*${ql}*`, `*${ql}*`]) {
    jobs.push(get(`${WIKT}?action=query&list=search&srsearch=${encodeURIComponent(srsearch)}&srnamespace=0&srwhat=title&srlimit=50&format=json&origin=*`)
      .then(j => (Array.isArray(j?.query?.search) ? (j.query.search as { title: string }[]).map(x => x.title) : [])));
  }
  const lists = await Promise.all(jobs);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of lists.flat()) {
    const k = t.toLowerCase();
    // فقط عنوان‌هایی که واقعاً q را در خود دارند
    if (!okTitle(t) || !k.includes(ql) || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  const rank = (t: string) => (t.toLowerCase().startsWith(ql) ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b) || a.length - b.length || a.localeCompare(b, 'de'));
}

/** ترجمهٔ دسته‌ای؛ واژه‌های کش‌شده از هوش مصنوعی عبور می‌کنند */
async function translateBatch(list: string[]): Promise<DictHit[]> {
  const res = new Map<string, DictHit>();
  const missing: string[] = [];
  await Promise.all(list.map(async w => {
    const c = await getExplain<DictHit>(KIND, [w]);
    if (c) res.set(w, c); else missing.push(w);
  }));
  if (missing.length) {
    const prompt = `You are a German-Persian dictionary. Words: ${JSON.stringify(missing)}
Return ONLY a valid JSON array, one object per word, no Markdown:
[{"d":"<word exactly as given>","f":"<ONE main Persian equivalent, most common meaning, no explanation>","p":"Nomen|Verb|Adjektiv|Adverb|Präposition|Konjunktion|Pronomen|Redewendung","a":"der|die|das|"}]
Rules: "a" only for nouns, else "". If an entry is only an inflected form, a name or not a real standalone German word, set "f":"".`;
    try {
      const text = await generateWithGemini(prompt, { timeoutMs: 30000, retries: 1 });
      for (const r of parseAI(text) as any[]) {
        const s = (v: any) => (typeof v === 'string' ? v.trim() : '');
        const d = missing.find(m => m.toLowerCase() === s(r?.d).toLowerCase());
        if (!d) continue;
        const hit: DictHit = { de: d, art: s(r.a).toLowerCase(), fa: s(r.f), pos: s(r.p) };
        res.set(d, hit);
        saveExplain(KIND, [d], hit); // فقط ثبت موفق؛ پاسخ خالی هم ذخیره می‌شود تا دوباره پرسیده نشود
      }
    } catch { /* بدون هوش مصنوعی: فقط واژه‌های کش‌شده نمایش داده می‌شوند */ }
  }
  return list.map(w => res.get(w)).filter((h): h is DictHit => !!h && !!h.fa);
}

/** همهٔ سرواژه‌های کاندید برای عبارت q (واژه‌های موجود در کتابخانه حذف می‌شوند)؛ ترجمه جداگانه و صفحه‌به‌صفحه انجام می‌شود */
export async function dictCandidates(q: string, words: Word[], signal: AbortSignal): Promise<string[]> {
  const query = q.trim();
  if (query.length < 2 || /[\u0600-\u06FF]/.test(query)) return [];
  const own = new Set(words.map(w => stripArt(w.de)));
  return (await fetchHeadwords(stripArt(query), signal)).filter(t => !own.has(stripArt(t)));
}

/** ترجمهٔ یک صفحه از کاندیدها (واژه‌های بدون معنی/غیرواژه حذف می‌شوند) */
export const dictTranslate = (titles: string[]): Promise<DictHit[]> => translateBatch(titles);

/** سازگاری با کد قبلی: هشت پیشنهاد اول */
export async function dictSuggest(q: string, words: Word[], signal: AbortSignal): Promise<DictHit[]> {
  const heads = (await dictCandidates(q, words, signal)).slice(0, 8);
  if (!heads.length || signal.aborted) return [];
  return translateBatch(heads);
}
