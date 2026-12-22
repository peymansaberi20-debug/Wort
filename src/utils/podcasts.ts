/** پادکست: جستجو و قسمت‌ها از فهرست Apple (بدون کلید)؛ صدا از سرور ناشر. */
import { parseTranscript } from './shadowSubtitles';

export interface Show { id: number; title: string; by: string; art: string }
export interface Episode { id: number; title: string; url: string; date: string; mins: number; show: string; feed?: string; desc?: string; page?: string }

const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error('جستجوی پادکست ناموفق بود'); return (await r.json()).results || []; };
const toShow = (x: any): Show => ({ id: x.collectionId, title: x.collectionName, by: x.artistName, art: x.artworkUrl100 || '' });

export const searchShows = async (q: string): Promise<Show[]> =>
  (await get(`https://itunes.apple.com/search?media=podcast&country=DE&limit=20&term=${encodeURIComponent(q)}`)).map(toShow);

export const episodes = async (id: number): Promise<Episode[]> =>
  (await get(`https://itunes.apple.com/lookup?id=${id}&country=DE&entity=podcastEpisode&limit=40`))
    .filter((x: any) => x.wrapperType === 'podcastEpisode' && /^https?:/.test(x.episodeUrl || ''))
    .map((x: any) => ({ id: x.trackId, title: x.trackName, url: x.episodeUrl.replace(/^http:/, 'https:'), date: (x.releaseDate || '').slice(0, 10), mins: Math.round((x.trackTimeMillis || 0) / 60000), show: x.collectionName, feed: x.feedUrl, desc: x.description || '', page: x.trackViewUrl }));

const FAV = 'wb_podcast_fav_v1';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* حافظه پر */ } };
export const favShows = () => read<Show[]>(FAV, []);
export const toggleFav = (s: Show) => { const l = favShows(); const n = l.some(x => x.id === s.id) ? l.filter(x => x.id !== s.id) : [s, ...l]; write(FAV, n); return n; };

/* ── متن منتشرشده توسط خود ناشر (بدون هوش مصنوعی) ── */

/** HTML → خط‌های متن ساده */
export const htmlToText = (h: string): string => {
  const d = new DOMParser().parseFromString(h.replace(/<(br|\/p|\/div|\/li|\/h\d)[^>]*>/gi, '$&\n'), 'text/html');
  d.querySelectorAll('script,style,nav,header,footer').forEach(e => e.remove());
  return (d.body?.textContent || '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
};

const stamp = (sec: number) => new Date(Math.max(0, sec) * 1000).toISOString().slice(11, 23);

/** قالب JSON استاندارد Podcasting 2.0 → SRT */
const jsonToSrt = (raw: string): string => {
  try {
    return (JSON.parse(raw).segments || [])
      .filter((c: any) => c.body && Number.isFinite(+c.startTime))
      .map((c: any, i: number) => `${i + 1}\n${stamp(+c.startTime)} --> ${stamp(+(c.endTime ?? +c.startTime + 3))}\n${String(c.body).trim()}\n`)
      .join('\n');
  } catch { return ''; }
};

const getText = async (url: string): Promise<string> => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url.replace(/^http:/, 'https:'), { signal: ctl.signal }); return r.ok ? await r.text() : ''; }
  catch { return ''; } // CORS یا قطعی
  finally { clearTimeout(t); }
};

const bare = (u: string) => u.replace(/^https?:\/\//, '').split('?')[0];
const rank = (type: string) => ['srt', 'subrip', 'vtt', 'json', 'plain', 'html'].findIndex(k => type.includes(k));

/** متن باید به اندازهٔ مدت قسمت بلند باشد، وگرنه فقط توضیحِ قسمت است */
const looksFull = (text: string, mins: number) => text.split(/\s+/).length >= Math.max(150, mins * 80);

export interface PublishedText { text: string; timed: boolean }

/**
 * ترتیب: ۱) برچسب podcast:transcript در RSS  ۲) متن کامل داخل توضیحات قسمت.
 * null یعنی ناشر متنی در دسترس مرورگر نگذاشته است.
 */
export async function findTranscript(ep: Episode): Promise<PublishedText | null> {
  const bodies: string[] = [ep.desc || ''];
  const xml = ep.feed ? await getText(ep.feed) : '';
  if (xml) {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const item = Array.from(doc.getElementsByTagName('item')).find(it =>
      bare(it.getElementsByTagName('enclosure')[0]?.getAttribute('url') || '') === bare(ep.url)
      || it.getElementsByTagName('title')[0]?.textContent?.trim() === ep.title.trim());
    if (item) {
      const links = Array.from(item.getElementsByTagName('podcast:transcript'))
        .map(e => ({ url: e.getAttribute('url') || '', type: (e.getAttribute('type') || '').toLowerCase(), lang: e.getAttribute('language') || 'de' }))
        .filter(l => l.url && l.lang.startsWith('de') && rank(l.type) >= 0)
        .sort((a, b) => rank(a.type) - rank(b.type));
      for (const l of links) {
        let raw = await getText(l.url);
        if (l.type.includes('json')) raw = jsonToSrt(raw);
        else if (l.type.includes('html')) raw = htmlToText(raw);
        const kind = parseTranscript(raw).kind;
        if (kind !== 'empty') return { text: raw, timed: kind === 'timed' };
      }
      bodies.push(item.getElementsByTagName('content:encoded')[0]?.textContent || '', item.getElementsByTagName('description')[0]?.textContent || '');
    }
  }
  const best = bodies.map(htmlToText).sort((a, b) => b.length - a.length)[0];
  return best && looksFull(best, ep.mins) ? { text: best, timed: false } : null;
}
