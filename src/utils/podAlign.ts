/** پیدا کردن معادلِ یک واژهٔ آلمانی داخل ترجمهٔ فارسیِ همان جمله (یک پرسش کوچک؛ نتیجه کش می‌شود) */
import { generateText, unwrapChatText } from './aiProvider';
import { getExplain, saveExplain } from './aiCache';

/** یکسان‌سازی یک‌به‌یکِ نویسه‌ها (طول متن عوض نمی‌شود، پس جای حرف‌ها حفظ می‌ماند) */
const norm = (s: string) => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ');
const LETTER = /[\p{L}\p{M}]/u;

/** جای یک تکه در متن؛ اول به‌صورت واژهٔ کامل، اگر نبود هر جا */
const find = (text: string, part: string): number => {
  let any = -1;
  for (let i = text.indexOf(part); i >= 0; i = text.indexOf(part, i + 1)) {
    if (any < 0) any = i;
    if (!LETTER.test(text[i - 1] || ' ') && !LETTER.test(text[i + part.length] || ' ')) return i;
  }
  return any;
};

/** متن ترجمه را به تکه‌های عادی و هایلایت‌شده می‌شکند */
export function splitByParts(fa: string, parts: string[]): { text: string; hit: boolean }[] {
  const hay = norm(fa);
  const spans = parts.map(p => { const n = norm(p), i = find(hay, n); return [i, i + n.length]; })
    .filter(([a]) => a >= 0).sort((a, b) => a[0] - b[0]);
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [a, b] of spans) {
    if (b <= at) continue;
    const from = Math.max(a, at);
    if (from > at) out.push({ text: fa.slice(at, from), hit: false });
    out.push({ text: fa.slice(from, b), hit: true });
    at = b;
  }
  if (at < fa.length) out.push({ text: fa.slice(at), hit: false });
  return out;
}

/** پاسخ مدل → فقط تکه‌هایی که واقعاً داخل ترجمه هستند */
export const parseParts = (raw: string, fa: string): string[] =>
  raw.split(/[|｜\n]/).map(x => x.replace(/^[\s"«»“”'-]+|[\s"«»“”'.،؛-]+$/g, ''))
    .filter(x => x && norm(fa).includes(norm(x)));

const mem = new Map<string, string[]>();

export async function alignFa(de: string, fa: string, word: string): Promise<string[]> {
  const id = [de, fa, word];
  const key = id.join('\u0001');
  const hit = mem.get(key) || (await getExplain<string[]>('pal1', id).catch(() => null));
  if (hit) { mem.set(key, hit); return hit; }
  const prompt = `German sentence: "${de}"\nIts Persian translation: "${fa}"\nWhich part of the Persian translation expresses the German "${word}"?\nReply with ONLY that exact substring, copied character for character from the Persian translation. If it is split in several places, separate the pieces with "|". If nothing expresses it, reply "-".`;
  const out = parseParts(unwrapChatText(await generateText(prompt, { json: false, timeoutMs: 20000, retries: 1, lean: true })), fa);
  if (out.length) { mem.set(key, out); saveExplain('pal1', id, out); }
  return out;
}
