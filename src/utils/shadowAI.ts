/**
 * shadowAI.ts — گرفتن متن زمان‌دار آلمانی با Gemini (اختیاری؛ با کلید خودِ کاربر در تنظیمات)
 *
 *  • لینک یوتیوب: Gemini خودش ویدیوی عمومی را می‌خواند (fileData) — بدون دانلود.
 *  • فایل کوچک (تا ~۱۵ مگابایت): به‌صورت inlineData فرستاده می‌شود.
 * خروجی: متن «m:ss جمله» در هر خط، که پارسر زیرنویس مستقیم می‌فهمد و در کادر متن پر می‌شود تا قبل از ساخت
 * بازبینی/ویرایش شود. زمان‌ها تقریبی‌اند (چند ثانیه خطا ممکن است)؛ صفحهٔ ویرایش برای اصلاحشان است.
 */
import { getApiKey, getModel } from './aiProvider';
import { parseTime } from './shadowSubtitles';

export const MAX_INLINE_BYTES = 15 * 1024 * 1024;

export class ShadowAiError extends Error {}

const stamp = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
};

/** JSON پاسخ مدل ([{t,text}]) → «m:ss متن» در هر خط. ورودی خراب → خطا. */
export function linesFromAiJson(raw: string): string {
  const clean = (raw || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  let arr: unknown;
  try { arr = JSON.parse(clean); } catch { throw new ShadowAiError('پاسخ هوش مصنوعی قابل خواندن نبود؛ دوباره امتحان کن.'); }
  const list = Array.isArray(arr) ? arr : (arr as any)?.segments;
  if (!Array.isArray(list)) throw new ShadowAiError('پاسخ هوش مصنوعی قالب درست نداشت؛ دوباره امتحان کن.');
  const lines: string[] = [];
  let lastT = -1;
  for (const it of list) {
    const text = String((it as any)?.text ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const rawT = (it as any)?.t ?? (it as any)?.start;
    const t = typeof rawT === 'number' ? rawT : parseTime(String(rawT ?? '')) ?? (Number.isFinite(Number(rawT)) ? Number(rawT) : null);
    if (t == null || t < lastT) continue;
    lastT = t;
    lines.push(`${stamp(t)} ${text}`);
  }
  if (lines.length < 1) throw new ShadowAiError('هوش مصنوعی گفتاری پیدا نکرد.');
  return lines.join('\n');
}

const PROMPT = [
  'Transcribe the German speech of this media into natural sentences.',
  'Return ONLY a JSON array, no markdown: [{"t":"m:ss","text":"..."}].',
  '"t" is the time in the media (minutes:seconds) where that sentence STARTS; "text" is the exact German sentence with punctuation.',
  'One item per sentence (not per subtitle fragment). Do not translate. Do not add speaker names or sound descriptions. Times must be non-decreasing.',
].join(' ');

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(',')[1] || '');
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(blob);
  });

export async function transcribeWithGemini(src: { youtubeUrl: string; from?: number; to?: number } | { blob: Blob }): Promise<string> {
  const key = getApiKey('gemini');
  if (!key) throw new ShadowAiError('کلید Gemini در تنظیمات ← «اتصال به هوش مصنوعی» وارد نشده است (کلید رایگان: aistudio.google.com/apikey).');
  let mediaPart: Record<string, unknown>;
  if ('youtubeUrl' in src) {
    mediaPart = { fileData: { fileUri: src.youtubeUrl, mimeType: 'video/*' } };
    if (src.to != null) mediaPart.videoMetadata = { startOffset: `${Math.floor(src.from || 0)}s`, endOffset: `${Math.ceil(src.to)}s` };
  } else {
    if (src.blob.size > MAX_INLINE_BYTES) throw new ShadowAiError('فایل برای ارسال به هوش مصنوعی بزرگ است (حداکثر حدود ۱۵ مگابایت). متن را از زیرنویس بچسبان.');
    mediaPart = { inlineData: { mimeType: src.blob.type || 'audio/mpeg', data: await toBase64(src.blob) } };
  }
  const stampOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const prompt = 'youtubeUrl' in src && src.to != null
    ? `${PROMPT} Transcribe ONLY the part from ${stampOf(src.from || 0)} to ${stampOf(src.to)} of the full video, and give "t" as the time in the full video.`
    : PROMPT;
  const model = getModel('gemini') || 'gemini-2.5-flash';
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 240000);
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [mediaPart, { text: prompt }] }],
        generationConfig: {
          temperature: 0.1, maxOutputTokens: 32768, responseMimeType: 'application/json',
          ...(/^gemini-2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
    });
  } catch (e: any) {
    throw new ShadowAiError(e?.name === 'AbortError' ? 'هوش مصنوعی دیر جواب داد؛ ویدیوی کوتاه‌تر امتحان کن.' : 'اتصال به هوش مصنوعی برقرار نشد؛ اینترنت را چک کن.');
  } finally { clearTimeout(timer); }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new ShadowAiError('کلید Gemini نامعتبر است یا اجازهٔ دسترسی ندارد.');
    if (res.status === 429) throw new ShadowAiError('سقف درخواست Gemini پر شده؛ کمی بعد دوباره امتحان کن.');
    if (res.status === 400 && 'youtubeUrl' in src) throw new ShadowAiError('Gemini این ویدیو را نخواند (احتمالاً خصوصی/محدود است یا مدل از لینک یوتیوب پشتیبانی نمی‌کند). متن را از «Show transcript» بچسبان.');
    throw new ShadowAiError(`خطای Gemini (کد ${res.status}).`);
  }
  const data = await res.json();
  const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p?.text || '').join('');
  if (!text) throw new ShadowAiError('پاسخ خالی از هوش مصنوعی؛ دوباره امتحان کن.');
  return linesFromAiJson(text);
}
