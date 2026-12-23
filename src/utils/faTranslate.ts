/** سرویس مشترک ترجمهٔ متن به فارسی (هورن، Shadowing، Lesen، پادکست) */
import { generateText, unwrapChatText } from './aiProvider';

export type TrEngine = 'auto' | 'google' | 'ai';
export const GOOGLE_FAIL = 'ترجمهٔ گوگل ناموفق بود. اینترنت را بررسی کن و دوباره امتحان کن، یا موتور ترجمه را در تنظیمات عوض کن.';

let engine: TrEngine = 'auto';
export const setTrEngine = (e?: TrEngine) => { engine = e === 'google' || e === 'ai' ? e : 'auto'; };
export const getTrEngine = () => engine;

export type AiLines = (lines: string[]) => Promise<Map<string, string>>;

async function gtx(q: string): Promise<string> {
  const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=fa&dt=t&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(GOOGLE_FAIL);
  const data = await res.json();
  return (data?.[0] || []).map((x: any) => x?.[0] || '').join('');
}

/** جواب خالی، یا بدون حتی یک حرف فارسی برای متنی که حرف دارد = ترجمه نشده */
const ok = (de: string, fa?: string) => !!fa?.trim() && (/[\u0600-\u06FF]/.test(fa) || !/\p{Ll}{2}/u.test(de));

/** هر چه گوگل ترجمه کند برمی‌گردد؛ خطا بقیه را از کار نمی‌اندازد */
export async function googleLines(lines: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const put = (de: string, fa?: string) => { if (ok(de, fa)) out.set(de, fa!.trim()); };
  const one = (s: string) => s.replace(/\s+/g, ' ');
  for (let i = 0; i < lines.length;) {
    const part = [lines[i++]];
    let size = part[0].length;
    while (i < lines.length && size + lines[i].length < 1200) { size += lines[i].length; part.push(lines[i++]); }
    try {
      const fa = (await gtx(part.map(one).join('\n'))).split('\n');
      if (fa.length === part.length) part.forEach((de, k) => put(de, fa[k]));
      // اگر تعداد خط‌ها نخواند، تک‌تک ترجمه می‌شود تا جابه‌جا نشوند
      else for (const de of part) { try { put(de, await gtx(one(de))); } catch { /* همین خط ناموفق */ } }
    } catch { break; /* گوگل در دسترس نیست؛ معطلِ دسته‌های بعدی نمی‌مانیم */ }
  }
  return out;
}

export const aiLines: AiLines = async lines => {
  const out = new Map<string, string>();
  for (let i = 0; i < lines.length; i += 40) {
    const part = lines.slice(i, i + 40);
    const prompt = `Translate each numbered German line into natural Persian. Reply only with the same numbered lines as "number| translation".\n${part.map((s, n) => `${n + 1}| ${s.replace(/\s+/g, ' ')}`).join('\n')}`;
    try {
      const raw = await generateText(prompt, { json: false, timeoutMs: 45000, retries: 1, lean: true });
      for (const line of unwrapChatText(raw).split('\n')) {
        const m = line.match(/^\s*(\d+)\s*[|｜]\s*(.+)$/);
        if (m && part[+m[1] - 1]) out.set(part[+m[1] - 1], m[2].trim());
      }
    } catch (e) { if (!out.size) throw e; break; }
  }
  return out;
};

/**
 * ترجمه طبق انتخاب کاربر. نتیجه ممکن است ناقص باشد (جمله‌های ترجمه‌نشده در Map نیستند)؛
 * اگر هیچ‌چیز ترجمه نشود خطا می‌دهد. ai: ترجمه‌گر هوش مصنوعیِ ویژهٔ هر بخش.
 */
export async function translateLines(lines: string[], ai: AiLines = aiLines): Promise<Map<string, string>> {
  const list = [...new Set(lines.filter(l => l.trim()))];
  const out = engine === 'ai' ? new Map<string, string>() : await googleLines(list);
  const rest = list.filter(l => !out.has(l));
  if (!rest.length) return out;
  if (engine === 'google') { if (!out.size) throw new Error(GOOGLE_FAIL); return out; }
  try { (await ai(rest)).forEach((fa, de) => out.set(de, fa)); }
  catch (e) { if (!out.size) throw e; }
  if (!out.size) throw new Error('ترجمه‌ای برنگشت؛ دوباره امتحان کن.');
  return out;
}
