/** دنبال‌کردن کانال‌های یوتیوب (YouTube Data API با کلید خود کاربر). خود دنبال‌شده‌ها در VIDEO_LIB‌اند (پشتیبان و ابر)؛ کش ویدیوها فقط روی دستگاه. */
import { followedChannels, loadLib, patch, type YtChannel } from './videoLib';
import { ytKey, type VideoHit } from './videoSearch';

export interface Feed { at: number; hits: VideoHit[]; next?: string }
const CACHE = 'wb_yt_feed_v1', TTL = 60 * 60 * 1000;
const plain = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

async function api(path: string, params: Record<string, string>) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key: ytKey() })}`, { signal: AbortSignal.timeout(20000) });
  if (r.ok) return r.json();
  const why = (await r.json().catch(() => null))?.error?.errors?.[0]?.reason || '';
  throw new Error(/quota/i.test(why) ? 'سهمیهٔ امروز کلید یوتیوب تمام شده؛ فردا دوباره امتحان کن.' : r.status === 400 || r.status === 403 ? 'کلید یوتیوب پذیرفته نشد.' : 'یوتیوب پاسخ نداد.');
}

/** لینک کانال، ‎@handle یا شناسهٔ UC → شناسه؛ در غیر این صورت null (یعنی جستجوی نام) */
export const parseChannel = (s: string): { id?: string; handle?: string } | null => {
  const t = s.trim();
  const id = t.match(/^(?:.*youtube\.com\/channel\/)?(UC[\w-]{22})(?:[/?].*)?$/)?.[1];
  if (id) return { id };
  const handle = t.match(/^(?:.*youtube\.com\/)?(@[^/?#\s]+)/)?.[1];
  return handle ? { handle } : null;
};

const toChannel = (i: any): YtChannel => ({
  id: i.id?.channelId || i.id, title: plain(i.snippet.title),
  art: i.snippet.thumbnails?.medium?.url || i.snippet.thumbnails?.default?.url || '',
});

export async function findChannels(q: string): Promise<YtChannel[]> {
  const p = parseChannel(q);
  const data = p
    ? await api('channels', { part: 'snippet', ...(p.id ? { id: p.id } : { forHandle: p.handle! }) })
    : await api('search', { part: 'snippet', type: 'channel', maxResults: '10', q: q.trim(), relevanceLanguage: 'de' });
  return (data.items || []).map(toChannel);
}

const readCache = (): Record<string, Feed> => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}'); } catch { return {}; } };
export const cachedFeed = (id: string): Feed | undefined => readCache()[id];

const mins = (iso = '') => { const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/); return m ? Math.max(1, Math.round((+(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0)) / 60)) : 0; };

async function toHits(data: any, channelId: string): Promise<VideoHit[]> {
  const items: any[] = (data.items || []).filter((i: any) => i.contentDetails?.videoPublishedAt); // ویدیوی خصوصی/حذف‌شده تاریخ ندارد
  const ids = items.map(i => i.contentDetails.videoId).join(',');
  const extra = ids ? await api('videos', { part: 'contentDetails', id: ids }).catch(() => ({ items: [] })) : { items: [] };
  const len = new Map<string, number>((extra.items || []).map((v: any) => [v.id, mins(v.contentDetails?.duration)]));
  return items.map(i => {
    const v = i.contentDetails.videoId;
    return { src: 'youtube', id: v, title: plain(i.snippet.title), by: plain(i.snippet.videoOwnerChannelTitle || i.snippet.channelTitle), channelId: i.snippet.videoOwnerChannelId || channelId, page: `https://www.youtube.com/watch?v=${v}`, ts: Date.parse(i.contentDetails.videoPublishedAt) / 1000, mins: len.get(v) || 0 };
  });
}

export interface Playlist { id: string; title: string; art: string; count: number }
export async function channelPlaylists(channelId: string, page?: string): Promise<{ list: Playlist[]; next?: string }> {
  const d = await api('playlists', { part: 'snippet,contentDetails', channelId, maxResults: '30', ...(page ? { pageToken: page } : {}) });
  return { next: d.nextPageToken, list: (d.items || []).map((i: any) => ({ id: i.id, title: plain(i.snippet.title), art: i.snippet.thumbnails?.medium?.url || '', count: i.contentDetails?.itemCount || 0 })) };
}
export async function playlistVideos(playlistId: string, channelId: string, page?: string): Promise<{ hits: VideoHit[]; next?: string }> {
  const d = await api('playlistItems', { part: 'snippet,contentDetails', maxResults: '30', playlistId, ...(page ? { pageToken: page } : {}) });
  return { next: d.nextPageToken, hits: await toHits(d, channelId) };
}

/** درخواست‌های هم‌زمانِ یک کانال یکی می‌شوند تا سهمیه دوباره مصرف نشود */
const pending = new Map<string, Promise<Feed>>();
export function channelFeed(id: string, opts: { force?: boolean; page?: string } = {}): Promise<Feed> {
  const key = `${id}|${opts.page || ''}|${!!opts.force}`;
  let p = pending.get(key);
  if (!p) { p = fetchFeed(id, opts).finally(() => pending.delete(key)); pending.set(key, p); }
  return p;
}

/** تازه‌ترین ویدیوها (۱ تا ۲ واحد سهمیه). page صفحهٔ بعدی را به کش اضافه می‌کند. */
async function fetchFeed(id: string, opts: { force?: boolean; page?: string }): Promise<Feed> {
  const old = cachedFeed(id);
  if (old && !opts.force && !opts.page && Date.now() - old.at < TTL) return old;
  const data = await api('playlistItems', { part: 'snippet,contentDetails', maxResults: '30', playlistId: `UU${id.slice(2)}`, ...(opts.page ? { pageToken: opts.page } : {}) });
  const hits = await toHits(data, id);
  const all = opts.page && old ? [...old.hits, ...hits.filter(h => !old.hits.some(x => x.id === h.id))] : hits;
  const feed: Feed = { at: opts.page && old ? old.at : Date.now(), hits: all, next: data.nextPageToken };
  try {
    const keep = new Set(followedChannels(loadLib()).map(c => c.id));
    const cache = Object.fromEntries(Object.entries(readCache()).filter(([k]) => keep.has(k)));
    localStorage.setItem(CACHE, JSON.stringify({ ...cache, [id]: { ...feed, hits: all.slice(0, 60) } }));
  } catch { /* حافظه پر */ }
  return feed;
}

export const toggleChannel = (c: YtChannel) => {
  const key = `yt:${c.id}`, old = loadLib().find(r => r.id === key);
  patch(key, { yt: c.art ? c : old?.yt || c, del: !!old && !old.del });
};
