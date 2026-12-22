/** پادکست: جستجو و قسمت‌ها از فهرست Apple (بدون کلید)؛ صدا از سرور ناشر. */
import { transcribeWithGemini, MAX_INLINE_BYTES } from './shadowAI';

export interface Show { id: number; title: string; by: string; art: string }
export interface Episode { id: number; title: string; url: string; date: string; mins: number; show: string }

const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error('جستجوی پادکست ناموفق بود'); return (await r.json()).results || []; };
const toShow = (x: any): Show => ({ id: x.collectionId, title: x.collectionName, by: x.artistName, art: x.artworkUrl100 || '' });

export const searchShows = async (q: string): Promise<Show[]> =>
  (await get(`https://itunes.apple.com/search?media=podcast&country=DE&limit=20&term=${encodeURIComponent(q)}`)).map(toShow);

export const episodes = async (id: number): Promise<Episode[]> =>
  (await get(`https://itunes.apple.com/lookup?id=${id}&country=DE&entity=podcastEpisode&limit=40`))
    .filter((x: any) => x.wrapperType === 'podcastEpisode' && /^https?:/.test(x.episodeUrl || ''))
    .map((x: any) => ({ id: x.trackId, title: x.trackName, url: x.episodeUrl.replace(/^http:/, 'https:'), date: (x.releaseDate || '').slice(0, 10), mins: Math.round((x.trackTimeMillis || 0) / 60000), show: x.collectionName }));

const FAV = 'wb_podcast_fav_v1', TR = 'wb_podcast_tr_v1';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* حافظه پر */ } };
export const favShows = () => read<Show[]>(FAV, []);
export const toggleFav = (s: Show) => { const l = favShows(); const n = l.some(x => x.id === s.id) ? l.filter(x => x.id !== s.id) : [s, ...l]; write(FAV, n); return n; };

/** دانلود صدا (تا سقف ارسال به AI) و متن زمان‌دار؛ متن ۵ قسمت آخر نگه داشته می‌شود. */
export async function loadEpisode(ep: Episode, step: (s: string) => void) {
  step('در حال دانلود صدا…');
  let full: Blob;
  try { const r = await fetch(ep.url); if (!r.ok) throw 0; full = await r.blob(); }
  catch { throw new Error('ناشر این پادکست اجازهٔ دانلود در مرورگر نمی‌دهد؛ پادکست دیگری را امتحان کن.'); }
  const partial = full.size > MAX_INLINE_BYTES;
  // فایل mp3 را می‌شود از ابتدا برش داد
  const blob = full.slice(0, partial ? MAX_INLINE_BYTES - 1024 : full.size, full.type || 'audio/mpeg');
  const cache = read<{ url: string; text: string }[]>(TR, []);
  let text = cache.find(c => c.url === ep.url)?.text;
  if (!text) {
    step('در حال گرفتن متن با هوش مصنوعی (چند دقیقه)…');
    text = await transcribeWithGemini({ blob });
    write(TR, [{ url: ep.url, text }, ...cache].slice(0, 5));
  }
  return { blob, text, partial };
}
