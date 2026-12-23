/** وقتی ناشر متنی ندارد: متن‌سازی بازه با Whisper (worker-whisper/) */
import type { Episode, Range } from './podcasts';
import { askConfirm } from './feedback';
import { mergeWhisper } from './podTx';

export const DECLINED = 'متن‌سازی لغو شد';

const WORKER = 'https://wort-whisper.peymansaberi20.workers.dev';

/** خالی = ۵ دقیقهٔ اول؛ حداکثر ۱۰ دقیقه */
export const aiRange = (r: Range): Range => ({ from: r.from, to: r.to ? Math.min(r.to, r.from + 10) : r.from + 5 });
export const aiName = (ep: Episode, r: Range) => { const x = aiRange(r); return `${ep.title} (Whisper ${x.from}–${x.to} min)`; };

/** صدا و SRT هر دو از همان بایت‌ها؛ زمان‌ها از صفرِ همین صدا */
export async function transcribe(ep: Episode, range: Range, signal?: AbortSignal): Promise<{ srt: string; audio: Blob }> {
  const r = aiRange(range);
  const key = `${WORKER}/?url=${encodeURIComponent(ep.url)}&from=${r.from * 60}&dur=${(r.to - r.from) * 60}`;
  const cache = await caches.open('wb-whisper-v1').catch(() => null);
  let res = await cache?.match(key);
  if (!res) {
    // متن‌سازی تازه (که از سهمیه کم می‌کند) فقط با تأیید کاربر
    const ok = await askConfirm('ساخت متن با Whisper', `دقیقهٔ ${r.from} تا ${r.to} این قسمت با هوش مصنوعی متن شود؟ از سهمیهٔ متن‌سازی امروز کم می‌شود.`, 'بله، بساز', 'primary');
    if (!ok || signal?.aborted) throw new Error(DECLINED);
    res = await fetch(key, { signal }).catch(() => { throw new Error('اتصال به سرویس متن‌سازی برقرار نشد'); });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'متن‌سازی ناموفق بود');
    await cache?.put(key, res.clone()).catch(() => { /* حافظه پر */ });
  }
  const form = await res.formData();
  const srt = String(form.get('srt'));
  mergeWhisper(ep, srt, r); // هر جا ساخته شود (پادکست، Shadowing، Hören) قسمت «متن‌دار» می‌شود
  return { srt, audio: form.get('audio') as Blob };
}

/** دقیقهٔ باقی‌ماندهٔ امروز از سقف خود Worker؛ null یعنی در دسترس نیست */
export const getQuota = (): Promise<{ left: number; max: number } | null> =>
  fetch(`${WORKER}/?quota=1`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
