/** وقتی ناشر متنی ندارد: متن‌سازی بازه با Whisper (worker-whisper/) */
import type { Episode, Range } from './podcasts';
import { askConfirm } from './feedback';
import { mergeWhisper, type Tx } from './podTx';
import { requestSpan, splitSpan, type Span } from './podWhisper';

export const DECLINED = 'متن‌سازی لغو شد';

const WORKER = 'https://wort-whisper.peymansaberi20.workers.dev';

/** خالی = ۵ دقیقهٔ اول؛ حداکثر ۱۰ دقیقه */
export const aiRange = (r: Range): Range => ({ from: r.from, to: r.to ? Math.min(r.to, r.from + 10) : r.from + 5 });
const label = (min: number) => { const s = Math.round(min * 60); return s % 60 ? `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}` : `${s / 60}`; };
export const aiName = (ep: Episode, r: Range) => { const x = aiRange(r); return `${ep.title} (Whisper ${label(x.from)}–${label(x.to)} min)`; };

const cacheKey = (ep: Episode, r: Range) => `${WORKER}/?url=${encodeURIComponent(ep.url)}&from=${Math.round(r.from * 60)}&dur=${Math.round((r.to - r.from) * 60)}`;
const openCache = () => caches.open('wb-whisper-v1').catch(() => null);

/** پاسخ از کش، وگرنه از Worker (که از سهمیه کم می‌کند) */
const load = async (key: string, cache: Cache | null | undefined, signal?: AbortSignal) => {
  const res = await fetch(key, { signal }).catch(() => { throw new Error('اتصال به سرویس متن‌سازی برقرار نشد'); });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'متن‌سازی ناموفق بود');
  await cache?.put(key, res.clone()).catch(() => { /* حافظه پر */ });
  return res;
};

/** صدا و SRT هر دو از همان بایت‌ها؛ زمان‌ها از صفرِ همین صدا */
export async function transcribe(ep: Episode, range: Range, signal?: AbortSignal): Promise<{ srt: string; audio: Blob }> {
  const r = aiRange(range);
  const key = cacheKey(ep, r);
  const cache = await openCache();
  let res = await cache?.match(key);
  if (!res) {
    // متن‌سازی تازه (که از سهمیه کم می‌کند) فقط با تأیید کاربر
    const ok = await askConfirm('ساخت متن با Whisper', `دقیقهٔ ${r.from} تا ${r.to} این قسمت با هوش مصنوعی متن شود؟ از سهمیهٔ متن‌سازی امروز کم می‌شود.`, 'بله، بساز', 'primary');
    if (!ok || signal?.aborted) throw new Error(DECLINED);
    res = await load(key, cache, signal);
  }
  const form = await res.formData();
  const srt = String(form.get('srt'));
  mergeWhisper(ep, srt, r); // هر جا ساخته شود (پادکست، Shadowing، Hören) قسمت «متن‌دار» می‌شود
  return { srt, audio: form.get('audio') as Blob };
}

/**
 * متن‌سازی دقیقاً برای بازهٔ انتخابی کاربر (ثانیه)؛ تأیید را پنجرهٔ بازه گرفته است.
 * بازهٔ بلندتر از ۱۰ دقیقه تکه‌تکه می‌شود و هر تکه بلافاصله ذخیره می‌شود.
 */
export async function transcribeSpan(ep: Episode, span: Span, dur: number, signal: AbortSignal, onPart: (i: number, n: number) => void, onDone: (tx: Tx) => void) {
  const parts = splitSpan(span), cache = await openCache();
  let merged = 0;
  for (const [i, part] of parts.entries()) {
    if (signal.aborted) return;
    onPart(i + 1, parts.length);
    const q = requestSpan(part, dur), r: Range = { from: q.from / 60, to: q.to / 60 };
    const key = cacheKey(ep, r);
    const res = (await cache?.match(key)) || (await load(key, cache, signal));
    const srt = String((await res.formData()).get('srt'));
    if (signal.aborted) return;
    const tx = mergeWhisper(ep, srt, r, part);
    if (tx) { merged++; onDone(tx); }
  }
  if (!merged) throw new Error('متنِ این بازه با صدا جور نشد؛ متن قبلی دست نخورده است.');
}

/** دقیقهٔ باقی‌ماندهٔ امروز از سقف خود Worker؛ null یعنی در دسترس نیست */
export const getQuota = (): Promise<{ left: number; max: number } | null> =>
  fetch(`${WORKER}/?quota=1`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
