/**
 * synAntWikt.ts — ساخت یک سطر «مترادف و متضاد» از de.wiktionary (رایگان، بدون توکن هوش مصنوعی).
 * ویکی‌واژه برای هر مدخل بخش جدا دارد: {{Synonyme}} و {{Gegenwörter}} (= متضاد).
 * ترتیب کار برای واژه‌ای که در جدول نیست: اول ویکی‌واژه، اگر چیزی نداشت (یا آفلاین بود) هوش مصنوعی.
 * ویکی‌واژه ترجمهٔ فارسی و سطح ندارد: ترجمه از «واژه‌های من» (اگر همان واژه آنجا هست) پر می‌شود، وگرنه خالی می‌ماند.
 */
import { wiktEntries, wiktTitle, type WiktEntry } from './wiktionary';
import { stripArt, type LibWord, type Pos, type UserEntry } from './synAnt';
import { normAns } from './phrases';

export type SynAntDraft = Omit<UserEntry, 'id' | 't'>;

const posOf = (k: WiktEntry['kind']): Pos => (k === 'noun' ? 'n' : k === 'verb' ? 'v' : k === 'adj' ? 'a' : 'x');
const isPersian = (s: string): boolean => /[\u0600-\u06FF]/.test(s);
const uniq = (a: string[], self: string): string[] => {
  const seen = new Set<string>([normAns(stripArt(self))]);
  return a.filter(x => { const k = normAns(stripArt(x)); if (!k || seen.has(k)) return false; seen.add(k); return true; });
};

/** آرتیکل اسم‌های فهرست (ویکی‌واژه در فهرست مترادف آرتیکل ندارد)؛ خطا/آفلاین = بدون آرتیکل */
async function withArticle(word: string): Promise<{ word: string; noun: boolean }> {
  try {
    const es = await wiktEntries(word);
    const n = es?.find(e => e.kind === 'noun' && e.art && e.title.toLowerCase() === wiktTitle(word).toLowerCase());
    const hasOther = !!es?.some(e => e.kind !== 'noun' && e.title.toLowerCase() === wiktTitle(word).toLowerCase());
    // اگر هم‌شکل اسم و فعل/صفت است (مثل «Essen»/«essen») آرتیکل نمی‌چسبانیم، تا اشتباه نشود
    if (n && !hasOther) return { word: `${n.art} ${n.title}`, noun: true };
  } catch { /* ignore */ }
  return { word, noun: false };
}

/** مدخل مناسب برای واژه‌ای که کاربر جستجو کرده: همان عنوان، دارای مترادف/متضاد؛ اسم‌ها بر فعل‌ها مقدم‌اند اگر با حرف بزرگ تایپ شده */
function pickEntry(list: WiktEntry[], typed: string): WiktEntry | null {
  const has = list.filter(e => (e.syn && e.syn.length) || (e.ant && e.ant.length));
  if (!has.length) return null;
  const capital = /^[A-ZÄÖÜ]/.test(typed.trim());
  return has.find(e => e.title === wiktTitle(typed) && (e.kind === 'noun') === capital) || has.find(e => e.title === wiktTitle(typed)) || has[0];
}

/** null = ویکی‌واژه مترادف/متضادی نداشت یا در دسترس نبود (→ هوش مصنوعی) */
export async function synAntFromWikt(query: string, words: LibWord[] = []): Promise<SynAntDraft | null> {
  const q = String(query || '').trim();
  if (!q || isPersian(q)) return null; // ویکی‌واژهٔ آلمانی؛ ورودی فارسی را هوش مصنوعی به آلمانی برمی‌گرداند
  const list = await wiktEntries(q);
  if (!list || !list.length) return null;
  const e = pickEntry(list, q);
  if (!e) return null;

  const pos = posOf(e.kind);
  const head = e.kind === 'noun' && e.art ? `${e.art} ${e.title}` : e.title;
  const synRaw = uniq(e.syn || [], head).slice(0, 5), antRaw = uniq(e.ant || [], head).slice(0, 4);
  // آرتیکلِ اسم‌ها فقط وقتی معنی دارد که خودِ سرواژه اسم است (هم‌نوعی مترادف‌ها)
  const fix = async (arr: string[]): Promise<string[]> => (pos === 'n' ? (await Promise.all(arr.map(withArticle))).map(x => x.word) : arr);
  const [syn, ant] = await Promise.all([fix(synRaw), fix(antRaw)]);
  if (!syn.length && !ant.length) return null;

  const key = normAns(stripArt(head));
  const mine = words.find(w => normAns(stripArt(`${w.art || ''} ${w.de}`)) === key && (w.fa || '').trim());
  return { word: head, pos, lvl: '', fa: (mine?.fa || '').trim(), syn, ant, from: 'wikt' };
}
