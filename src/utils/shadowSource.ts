/**
 * shadowSource.ts — منبع کلیپ از لینک (یوتیوب یا فایل صوتی/ویدیویی مستقیم) + کمک‌های ویرایش جمله‌ها
 *
 * ‼ محدودیت‌های واقعی (مرورگر، بدون سرور):
 *   • یوتیوب را نمی‌شود دانلود کرد؛ فقط با پخش‌کنندهٔ رسمی (iframe API) پخش می‌شود. پس نمودار موج و
 *     جمله‌بندی از روی مکث‌ها برایش ممکن نیست و جمله‌ها باید از زیرنویس/متن زمان‌دار (یا هوش مصنوعی) بیایند.
 *   • لینک مستقیم فایل فقط وقتی دانلود می‌شود که سرور مبدأ CORS را باز گذاشته باشد؛ وگرنه «پخش مستقیم»
 *     (بدون نمودار موج) استفاده می‌شود.
 */
import type { Seg } from './shadowSubtitles';

/** شناسهٔ ویدیوی یوتیوب از انواع لینک (watch / youtu.be / shorts / embed / live / m.youtube) — یا null */
export function parseYouTubeId(input: string): string | null {
  const s = (input || '').trim();
  if (!s) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '');
  const ok = (id: string | null | undefined) => (id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null);
  if (host === 'youtu.be') return ok(u.pathname.split('/')[1]);
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') return ok(u.searchParams.get('v'));
    const m = /^\/(?:shorts|embed|live|v)\/([^/?#]+)/.exec(u.pathname);
    if (m) return ok(m[1]);
  }
  return null;
}

export const isHttpUrl = (s: string): boolean => /^https?:\/\/\S+$/i.test((s || '').trim());

const VIDEO_EXT = /\.(mp4|m4v|mov|webm|mkv)(\?|#|$)/i;
export const kindFromUrlOrType = (url: string, type?: string): 'audio' | 'video' =>
  (type && type.startsWith('video/')) || VIDEO_EXT.test(url) ? 'video' : 'audio';

export const fileNameFromUrl = (url: string): string => {
  try { const p = new URL(url).pathname.split('/').filter(Boolean).pop() || ''; return decodeURIComponent(p); } catch { return ''; }
};

export const MAX_URL_BYTES = 200 * 1024 * 1024;

export type FetchMediaResult =
  | { ok: true; blob: Blob; type: string }
  | { ok: false; reason: 'cors' | 'http' | 'type' | 'size'; status?: number };

/** دانلود فایل از لینک با گزارش پیشرفت. اگر CORS اجازه ندهد reason='cors' برمی‌گردد (پخش مستقیم جایگزین است). */
export async function fetchMediaBlob(url: string, onProgress?: (pct: number | null) => void): Promise<FetchMediaResult> {
  let res: Response;
  try { res = await fetch(url, { mode: 'cors', credentials: 'omit' }); }
  catch { return { ok: false, reason: 'cors' }; }
  if (!res.ok) return { ok: false, reason: 'http', status: res.status };
  const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type && /^(text\/html|application\/json|text\/plain)$/.test(type)) return { ok: false, reason: 'type' };
  const total = Number(res.headers.get('content-length') || 0);
  if (total && total > MAX_URL_BYTES) return { ok: false, reason: 'size' };
  if (!res.body || !res.body.getReader) {
    const blob = await res.blob();
    return blob.size > MAX_URL_BYTES ? { ok: false, reason: 'size' } : { ok: true, blob, type: type || blob.type };
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value); got += value.length;
      if (got > MAX_URL_BYTES) { try { await reader.cancel(); } catch { /* ignore */ } return { ok: false, reason: 'size' }; }
      onProgress?.(total ? Math.min(99, Math.round((got / total) * 100)) : null);
    }
  }
  return { ok: true, blob: new Blob(chunks as BlobPart[], { type: type || 'audio/mpeg' }), type };
}

/** عنوان ویدیوی یوتیوب (oEmbed)؛ اگر نشد null */
export async function fetchYouTubeTitle(url: string): Promise<string | null> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: ctl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const j = await r.json();
    return typeof j?.title === 'string' ? j.title : null;
  } catch { return null; }
}

/** وقتی هیچ راهی برای تشخیص مرز جمله‌ها نیست: بازه‌های مساوی (بعداً با ویرایش و + اصلاح می‌شود) */
export function fixedWindows(duration: number, sec = 8): Seg[] {
  const out: Seg[] = [];
  if (!(duration > 0) || sec <= 0) return out;
  for (let t = 0; t < duration - 0.5; t += sec) {
    out.push({ start: Math.round(t * 100) / 100, end: Math.round(Math.min(duration, t + sec) * 100) / 100, de: '' });
  }
  return out;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * شکستن یک جمله به دو بخش (دکمهٔ «+» بین ردیف‌ها): زمان از وسط نصف می‌شود و متن در نزدیک‌ترین
 * مرز واژه به نیمهٔ حروف بریده می‌شود. هر چندبار قابل تکرار است.
 */
export function splitSeg(s: Seg): [Seg, Seg] {
  const mid = r2(s.start + (s.end - s.start) / 2);
  const words = s.de.trim().split(/\s+/).filter(Boolean);
  let a = s.de.trim();
  let b = '';
  if (words.length >= 2) {
    const total = words.join(' ').length;
    let acc = 0, cut = 1, best = Infinity;
    for (let k = 1; k < words.length; k++) {
      acc = words.slice(0, k).join(' ').length;
      const d = Math.abs(acc - total / 2);
      if (d < best) { best = d; cut = k; }
    }
    a = words.slice(0, cut).join(' ');
    b = words.slice(cut).join(' ');
  }
  return [{ ...s, end: mid, de: a, fa: undefined }, { start: mid, end: s.end, de: b }];
}
