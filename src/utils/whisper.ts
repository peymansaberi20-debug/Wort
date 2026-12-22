/** وقتی ناشر متنی ندارد: متن‌سازی بازه با Whisper (worker-whisper/) */
import type { Episode, Range } from './podcasts';

const WORKER = 'https://wort-whisper.peymansaberi20.workers.dev';

/** خالی = ۵ دقیقهٔ اول؛ حداکثر ۱۰ دقیقه */
export const aiRange = (r: Range): Range => ({ from: r.from, to: r.to ? Math.min(r.to, r.from + 10) : r.from + 5 });
export const aiName = (ep: Episode, r: Range) => { const x = aiRange(r); return `${ep.title} (Whisper ${x.from}–${x.to} min)`; };

/** صدا و SRT هر دو از همان بایت‌ها؛ زمان‌ها از صفرِ همین صدا */
export async function transcribe(ep: Episode, range: Range): Promise<{ srt: string; audio: Blob }> {
  const r = aiRange(range);
  const key = `${WORKER}/?url=${encodeURIComponent(ep.url)}&from=${r.from * 60}&dur=${(r.to - r.from) * 60}`;
  const cache = await caches.open('wb-whisper-v1').catch(() => null);
  let res = await cache?.match(key);
  if (!res) {
    res = await fetch(key).catch(() => { throw new Error('اتصال به سرویس متن‌سازی برقرار نشد'); });
    if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'متن‌سازی ناموفق بود');
    await cache?.put(key, res.clone()).catch(() => { /* حافظه پر */ });
  }
  const form = await res.formData();
  return { srt: String(form.get('srt')), audio: form.get('audio') as Blob };
}
