/**
 * synAntAi.ts — ساخت یک سطر جدول «مترادف و متضاد» با هوش مصنوعی برای واژه‌ای که در جدول نیست.
 * خروجی مستقیم به بانک کاربر (synAnt.ts → addUserEntry) اضافه می‌شود تا هم در جدول و هم در تمرین بیاید.
 */
import { generateText } from './aiProvider';
import { stripArt, type LibWord, type Pos, type UserEntry } from './synAnt';
import { synAntFromWikt } from './synAntWikt';

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const buildSynAntPrompt = (query: string): string => `You are a careful German lexicographer helping a Persian-speaking learner.
The learner searched a synonym/antonym table for: "${query.replace(/"/g, "'")}"
It is a German word, or a Persian word (then use its most common German equivalent). If the German word is misspelled, silently correct it.

Return ONLY one JSON object, no markdown, with exactly these keys:
{"de": string, "pos": "n"|"v"|"a"|"x", "lvl": "A1"|"A2"|"B1"|"B2"|"C1"|"C2", "fa": string, "syn": string[], "ant": string[]}

Rules:
- "de": dictionary form. Nouns WITH article ("der Erfolg", "die Freude"); verbs in the infinitive; adjectives in the base form.
- "pos": n = noun, v = verb, a = adjective/adverb, x = other.
- "lvl": the CEFR level at which this word is normally learned.
- "fa": 1 to 3 Persian equivalents in Persian script, separated by " / ".
- "syn": up to 5 genuine, commonly used German synonyms (same part of speech, same dictionary-form rules, nouns with article). Never include the headword itself.
- "ant": up to 4 genuine, commonly used German antonyms (same rules). 
- Use [] when there is no real synonym or antonym. Never invent or pad with weak or loosely related words.`;

const asList = (v: unknown): string[] => (Array.isArray(v) ? v : []).map(x => String(x ?? '').trim()).filter(Boolean);

export function parseSynAntJson(raw: string): Omit<UserEntry, 'id' | 't'> {
  let t = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.');
  t = t.slice(a, b + 1);
  let o: any;
  try { o = JSON.parse(t); } catch { throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.'); }
  const word = String(o.de ?? '').trim();
  if (!word) throw new Error('هوش مصنوعی واژه‌ای برنگرداند.');
  const syn = asList(o.syn).slice(0, 6), ant = asList(o.ant).slice(0, 5);
  if (!syn.length && !ant.length) throw new Error(`برای «${word}» مترادف یا متضاد معتبری پیدا نشد.`);
  const pos = (['n', 'v', 'a', 'x'].includes(o.pos) ? o.pos : /^(der|die|das)\s/i.test(word) ? 'n' : 'x') as Pos;
  const lvl = LEVELS.includes(String(o.lvl)) ? String(o.lvl) : '';
  return { word: pos === 'n' || /^(der|die|das)\s/i.test(word) ? word : stripArt(word), fa: String(o.fa ?? '').trim(), syn, ant, lvl, pos, from: 'ai' };
}

export async function generateSynAntEntry(query: string): Promise<Omit<UserEntry, 'id' | 't'>> {
  const raw = await generateText(buildSynAntPrompt(query.trim()), { json: true, lean: true, retries: 1, timeoutMs: 45000 });
  return parseSynAntJson(raw);
}

/**
 * واژه‌ای که در جدول نیست: اول de.wiktionary (رایگان، بخش‌های Synonyme و Gegenwörter)، اگر چیزی نداشت یا آفلاین بود هوش مصنوعی.
 * wikt = بدون نیاز به کلید API؛ بعد از ویکی‌واژه، هوش مصنوعی فقط وقتی صدا زده می‌شود که ویکی‌واژه دست‌خالی بود.
 */
export async function buildSynAntEntry(query: string, words: LibWord[] = [], opts: { aiAllowed: boolean }): Promise<Omit<UserEntry, 'id' | 't'>> {
  try {
    const w = await synAntFromWikt(query, words);
    if (w) return w;
  } catch { /* ویکی‌واژه خطا داد → هوش مصنوعی */ }
  if (!opts.aiAllowed) throw new Error('در ویکی‌واژه مترادف یا متضادی برای این واژه پیدا نشد؛ برای ساخت با هوش مصنوعی، کلید API را در تنظیمات وارد کن.');
  return generateSynAntEntry(query);
}
