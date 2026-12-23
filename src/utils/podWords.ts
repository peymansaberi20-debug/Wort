/** هایلایت هم‌زمان: واژهٔ در حال پخش (تخمین از طول واژه‌ها) و معادلش در ترجمه */
import { useEffect, useState } from 'react';
import { generateText, unwrapChatText } from './aiProvider';
import { getExplain, saveExplain } from './aiCache';
import { getTrEngine } from './faTranslate';

/** ناشر فقط زمان جمله را می‌دهد؛ زمان هر واژه به نسبت طولش حساب می‌شود */
export const wordAt = (de: string, frac: number): number => {
  const words = de.trim().split(/\s+/);
  const total = words.reduce((n, w) => n + w.length + 2, 0);
  let at = 0;
  for (let i = 0; i < words.length; i++) {
    at += words[i].length + 2;
    if (frac * total < at) return i;
  }
  return words.length - 1;
};

const mem = new Map<string, string[]>();
const jobs = new Set<string>();

/** برای هر جمله فقط یک پرسش؛ نتیجه کش می‌شود */
const align = async (de: string, fa: string): Promise<string[]> => {
  const id = [de, fa];
  const saved = await getExplain<string[]>('pwm1', id).catch(() => null);
  if (saved) return saved;
  const words = de.trim().split(/\s+/);
  const raw = unwrapChatText(await generateText(`German sentence words:\n${words.map((w, i) => `${i + 1}| ${w}`).join('\n')}\nPersian translation: "${fa}"\nFor every number reply one line "number| exact substring of the Persian translation that expresses that word" or "number| -". Copy the Persian characters exactly.`, { json: false, timeoutMs: 20000, retries: 1, lean: true }));
  const out = words.map(() => '');
  for (const line of raw.split('\n')) {
    const m = line.match(/^\D*(\d+)\s*[|｜](.*)$/);
    const part = m?.[2].trim() || '';
    if (m && part !== '-' && fa.includes(part) && +m[1] <= words.length) out[+m[1] - 1] = part;
  }
  if (out.some(Boolean)) saveExplain('pwm1', id, out);
  return out;
};

export function useWordMap(de: string, fa: string, index: number): string {
  const [, bump] = useState(0);
  const key = `${de}\u0001${fa}`;
  useEffect(() => {
    if (!de || !fa || mem.has(key) || jobs.has(key) || getTrEngine() === 'google') return;
    jobs.add(key);
    align(de, fa).then(l => { mem.set(key, l); bump(x => x + 1); }).catch(() => { /* بعداً دوباره */ }).finally(() => jobs.delete(key));
  }, [key]);
  if (!fa || index < 0) return '';
  const exact = mem.get(key)?.[index];
  if (exact) return exact;
  if (mem.has(key) || getTrEngine() === 'google') {
    // بدون هوش مصنوعی: واژهٔ هم‌جایگاه در ترجمه (تقریبی)
    const f = fa.split(/\s+/);
    return f[Math.min(f.length - 1, Math.floor(index * f.length / de.trim().split(/\s+/).length))];
  }
  return '';
}
