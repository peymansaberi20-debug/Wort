/** سرویس مشترک ترجمهٔ متن به فارسی (هورن، Shadowing، Lesen، پادکست) */
import { generateText, hasApiKey, unwrapChatText } from './aiProvider';
import { faKey, trapHint } from './genderHomonyms';

export type TrEngine = 'auto' | 'google' | 'ai';
export const GOOGLE_FAIL = 'ترجمهٔ گوگل ناموفق بود. اینترنت را بررسی کن و دوباره امتحان کن، یا موتور ترجمه را در تنظیمات عوض کن.';

let engine: TrEngine = 'auto';
export const setTrEngine = (e?: TrEngine) => { engine = e === 'google' || e === 'ai' ? e : 'auto'; };
export const getTrEngine = () => engine;

export type AiLines = (lines: string[]) => Promise<Map<string, string>>;

async function gtx(q: string): Promise<string> {
  // AbortSignal.timeout در Safari قدیمی وجود ندارد
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  let data: any;
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=de&tl=fa&dt=t&q=${encodeURIComponent(q)}`, { signal: ctl.signal });
    if (!res.ok) throw new Error(GOOGLE_FAIL);
    data = await res.json();
  } finally { clearTimeout(timer); }
  return (data?.[0] || []).map((x: any) => x?.[0] || '').join('');
}

/** جواب خالی، یا بدون حتی یک حرف فارسی برای متنی که حرف دارد = ترجمه نشده */
const ok = (de: string, fa?: string) => !!fa?.trim() && (/[\u0600-\u06FF]/.test(fa) || !/\p{Ll}{2}/u.test(de));

/** هر چه گوگل ترجمه کند برمی‌گردد؛ خطا بقیه را از کار نمی‌اندازد */
export async function googleLines(lines: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const put = (de: string, fa?: string) => { if (ok(de, fa)) out.set(de, fa!.trim()); };
  const one = (s: string) => s.replace(/\s+/g, ' ');
  // جمله‌های «das Steuer» و مانند آن: گوگل اشتباه می‌کند. اگر کلید نبود یا AI جواب نداد، همان گوگل
  const traps = engine !== 'google' && hasApiKey() ? lines.filter(l => trapHint(l)) : [];
  for (const de of traps) {
    try {
      const raw = await generateText(`Translate this German subtitle line into natural, idiomatic Persian. Note: ${trapHint(de)}. Reply only with the translation.\n${one(de)}`, { json: false, timeoutMs: 15000, retries: 0, lean: true });
      put(de, unwrapChatText(raw));
    } catch { /* پایین با گوگل */ }
  }
  lines = lines.filter(l => !out.has(l));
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

const CACHE = 'wb_fa_line:';
export const cacheGet = (de: string) => { try { return localStorage.getItem(CACHE + faKey(de)); } catch { return null; } };
const cacheSet = (de: string, fa: string) => { try { localStorage.setItem(CACHE + faKey(de), fa); } catch { /* حافظه پر است */ } };

/**
 * ترجمهٔ تدریجی با گوگل: دسته‌های کوچک، و هر دسته فوراً به onPart داده می‌شود.
 * ترجمه‌های قبلی از حافظه می‌آیند (ادامه از همان‌جا). با false از onPart متوقف می‌شود.
 * خطا پرتاب نمی‌کند؛ خروجی = تعداد جمله‌های باقی‌مانده.
 */
export async function googleStream(lines: string[], onPart: (m: Map<string, string>) => boolean | void, pause = 1500): Promise<number> {
  const list = [...new Set(lines.filter(l => l.trim()))];
  const cached = new Map<string, string>();
  for (const de of list) { const fa = cacheGet(de); if (fa) cached.set(de, fa); }
  if (cached.size && onPart(cached) === false) return list.length - cached.size;
  const todo = list.filter(l => !cached.has(l));
  let done = cached.size;
  for (let i = 0; i < todo.length;) {
    const part = [todo[i++]];
    while (i < todo.length && part.length < 5 && part.join(' ').length + todo[i].length < 600) part.push(todo[i++]);
    let got = new Map<string, string>();
    for (let attempt = 0; attempt < 2 && got.size < part.length; attempt++) {
      if (attempt) await new Promise(r => setTimeout(r, pause));
      (await googleLines(part.filter(l => !got.has(l)))).forEach((fa, de) => got.set(de, fa));
    }
    got.forEach((fa, de) => cacheSet(de, fa));
    done += got.size;
    if (got.size && onPart(got) === false) break;
    if (!got.size) break; // گوگل در دسترس نیست
  }
  return list.length - done;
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
