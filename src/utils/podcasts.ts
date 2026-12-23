/** پادکست: جستجو و قسمت‌ها از فهرست Apple (بدون کلید)؛ صدا از سرور ناشر. */
import { parseTranscript } from './shadowSubtitles';
import { markPod } from './podSync';

export interface Show { id: number; title: string; by: string; art: string; feed?: string }
export interface Episode { id: number; title: string; url: string; date: string; mins: number; show: string; feed?: string; desc?: string; page?: string; art?: string }

const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error('جستجوی پادکست ناموفق بود'); return (await r.json()).results || []; };
const toShow = (x: any): Show => ({ id: x.collectionId, title: x.collectionName, by: x.artistName, art: (x.artworkUrl100 || '').replace('100x100', '600x600'), feed: x.feedUrl });

/** 200 = سقف خود Apple */
export const searchShows = async (q: string, limit = 200): Promise<Show[]> =>
  (await get(`https://itunes.apple.com/search?media=podcast&country=DE&limit=${limit}&term=${encodeURIComponent(q)}`)).map(toShow);

export const episodes = async (id: number, limit = 40): Promise<Episode[]> =>
  (await get(`https://itunes.apple.com/lookup?id=${id}&country=DE&entity=podcastEpisode&limit=${limit}`))
    .filter((x: any) => x.wrapperType === 'podcastEpisode' && /^https?:/.test(x.episodeUrl || ''))
    .map((x: any) => ({ id: x.trackId, title: x.trackName, url: x.episodeUrl.replace(/^http:/, 'https:'), date: (x.releaseDate || '').slice(0, 10), mins: Math.round((x.trackTimeMillis || 0) / 60000), show: x.collectionName, feed: x.feedUrl, desc: x.description || '', page: x.trackViewUrl, art: x.artworkUrl600 || x.artworkUrl160 || '' }));

const FAV = 'wb_podcast_fav_v1';
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* حافظه پر */ } };
export const favShows = () => read<Show[]>(FAV, []);
export const toggleFav = (s: Show) => { const l = favShows(); const had = l.some(x => x.id === s.id); const n = had ? l.filter(x => x.id !== s.id) : [s, ...l]; write(FAV, n); markPod(`fav:${s.id}`, had ? null : s); return n; };

/** پادکستِ صاحبِ یک قسمت: اول دنبال‌شده‌ها، بعد جستجوی Apple */
export async function findShow(ep: Episode): Promise<Show | null> {
  const match = (s: Show) => (!!ep.feed && s.feed === ep.feed) || s.title === ep.show;
  return favShows().find(match) || (await searchShows(ep.show, 25).catch(() => [] as Show[])).find(match) || null;
}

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

/** واسطهٔ Cloudflare برای ناشرهایی که خواندن از مرورگر را مسدود می‌کنند (worker/wort-feed.js) */
const FEED_WORKER = 'https://wort-feed.peymansaberi20.workers.dev';

const fetchText = async (url: string): Promise<string> => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal }); return r.ok ? await r.text() : ''; }
  catch { return ''; } // CORS یا قطعی
  finally { clearTimeout(t); }
};

/** اول مستقیم، اگر نشد از راه واسطه */
const getText = async (url: string): Promise<string> => {
  const u = url.replace(/^http:/, 'https:');
  return (await fetchText(u)) || fetchText(`${FEED_WORKER}/?url=${encodeURIComponent(u)}`);
};

const feeds = new Map<string, Promise<Document | null>>();
const loadFeed = (url: string) => {
  let p = feeds.get(url);
  if (!p) {
    p = getText(url).then(x => (x ? new DOMParser().parseFromString(x, 'text/xml') : null));
    feeds.set(url, p);
    p.then(d => { if (!d) feeds.delete(url); });
  }
  return p;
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
/* نمایهٔ هر فید یک بار ساخته می‌شود تا فیدهای چندصدقسمتی گوشی را کند نکنند */
const indexes = new WeakMap<Document, Map<string, Element>>();
const feedItem = (doc: Document | null, ep: Episode): Element | undefined => {
  if (!doc) return undefined;
  let ix = indexes.get(doc);
  if (!ix) {
    ix = new Map();
    for (const it of Array.from(doc.getElementsByTagName('item'))) {
      const u = bare(it.getElementsByTagName('enclosure')[0]?.getAttribute('url') || '');
      const t = it.getElementsByTagName('title')[0]?.textContent?.trim() || '';
      if (u && !ix.has('u' + u)) ix.set('u' + u, it);
      if (t && !ix.has('t' + t)) ix.set('t' + t, it);
    }
    indexes.set(doc, ix);
  }
  return ix.get('u' + bare(ep.url)) || ix.get('t' + ep.title.trim());
};

const transcriptLinks = (item?: Element) => (item ? Array.from(item.getElementsByTagName('podcast:transcript')) : [])
  .map(e => ({ url: e.getAttribute('url') || '', type: (e.getAttribute('type') || '').toLowerCase(), lang: e.getAttribute('language') || 'de' }))
  .filter(l => l.url && l.lang.startsWith('de') && rank(l.type) >= 0)
  .sort((a, b) => rank(a.type) - rank(b.type));

const longText = (ep: Episode, item?: Element): string => {
  const min = Math.max(150, ep.mins * 80);
  const best = [ep.desc || '', item?.getElementsByTagName('content:encoded')[0]?.textContent || '', item?.getElementsByTagName('description')[0]?.textContent || '']
    .map(x => (x.length >= min * 2 ? htmlToText(x) : '')).sort((a, b) => b.length - a.length)[0];
  return best && looksFull(best, ep.mins) ? best : '';
};

export type TextKind = 'timed' | 'text' | 'none' | 'unknown';

/** برای نشان «متن دارد»: فقط فید خوانده می‌شود، فایل متن دانلود نمی‌شود (دسته‌دسته تا صفحه قفل نشود) */
export async function textKinds(list: Episode[]): Promise<Record<number, TextKind>> {
  const feed = list.find(e => e.feed)?.feed;
  const doc = feed ? await loadFeed(feed) : null;
  const out: Record<number, TextKind> = {};
  for (let i = 0; i < list.length; i++) {
    if (i && i % 100 === 0) await new Promise(r => setTimeout(r));
    const ep = list[i], item = feedItem(doc, ep);
    const links = transcriptLinks(item);
    out[ep.id] = links.some(l => /srt|subrip|vtt|json/.test(l.type)) ? 'timed' : links.length || longText(ep, item) ? 'text' : doc ? 'none' : 'unknown';
  }
  return out;
}

/**
 * ترتیب: ۱) برچسب podcast:transcript در RSS  ۲) متن کامل داخل توضیحات قسمت.
 * null یعنی ناشر متنی در دسترس نگذاشته است.
 */
export async function findTranscript(ep: Episode): Promise<PublishedText | null> {
  const item = feedItem(ep.feed ? await loadFeed(ep.feed) : null, ep);
  for (const l of transcriptLinks(item)) {
    let raw = await getText(l.url);
    if (l.type.includes('json')) raw = jsonToSrt(raw);
    else if (l.type.includes('html')) raw = htmlToText(raw);
    const kind = parseTranscript(raw).kind;
    if (kind !== 'empty') return { text: raw, timed: kind === 'timed' };
  }
  const text = longText(ep, item);
  return text ? { text, timed: false } : null;
}

/* ── بازهٔ تمرین (فقط برای متن زمان‌دار) ── */
export interface Range { from: number; to: number } // دقیقه؛ to = 0 یعنی تا آخر
export const inRange = <T extends { start: number }>(segs: T[], r: Range): T[] =>
  segs.filter(s => s.start >= r.from * 60 && (!r.to || s.start < r.to * 60));
export const rangeLabel = (r: Range) => (r.from || r.to ? ` (${r.from}–${r.to || '…'} min)` : '');

/* ── تاریخچه و قسمت‌های تازه ── */
const DONE = 'wb_podcast_done_v1';
export const doneEpisodes = () => read<(Episode & { at: number })[]>(DONE, []);
export const markDone = (ep: Episode) => {
  const { desc, ...rest } = ep;
  const item = { ...rest, at: Date.now() };
  write(DONE, [item, ...doneEpisodes().filter(x => x.id !== ep.id)].slice(0, 100));
  markPod(`done:${ep.id}`, item);
};

/** قسمت‌های ۱۴ روز اخیر از پادکست‌های ستاره‌دار که هنوز تمرین نشده‌اند */
export async function freshEpisodes(shows: Show[]): Promise<Episode[]> {
  const lists = await Promise.all(shows.slice(0, 5).map(s => episodes(s.id).catch(() => [] as Episode[])));
  const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const done = new Set(doneEpisodes().map(x => x.id));
  return lists.flat().filter(e => e.date >= since && !done.has(e.id)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
}

/* ── آیا این پادکست متن دارد؟ (برای جستجو؛ ۱۰ قسمت اخیر فید) ── */
const probed = new Map<string, boolean>();
/** null = فید خوانده نشد (نامعلوم) */
export async function showHasText(feed?: string): Promise<boolean | null> {
  if (!feed) return null;
  if (probed.has(feed)) return probed.get(feed)!;
  const xml = await getText(feed);
  if (!xml) return null;
  const items = Array.from(new DOMParser().parseFromString(xml, 'text/xml').getElementsByTagName('item')).slice(0, 10);
  if (!items.length) return null;
  const has = items.some(it => {
    const parts = (it.getElementsByTagName('itunes:duration')[0]?.textContent || '').split(':').map(Number);
    const mins = parts.reduce((a, b) => a * 60 + (b || 0), 0) / 60;
    return transcriptLinks(it).length > 0 || !!longText({ mins: mins || 20 } as Episode, it);
  });
  probed.set(feed, has);
  return has;
}

/* ── فرستادن قسمت از تب پادکست به Shadowing / Hören ── */
export type HandoffTo = 'shadow' | 'hoeren';
let handoff: { to: HandoffTo; ep: Episode; range: Range } | null = null;
export const HANDOFF_EVENT = 'wb-pod-handoff';
export const setHandoff = (to: HandoffTo, ep: Episode, range: Range) => {
  handoff = { to, ep, range };
  window.setTimeout(() => window.dispatchEvent(new Event(HANDOFF_EVENT)), 50);
};
export const peekHandoff = (to: HandoffTo) => handoff?.to === to;
export const takeHandoff = (to: HandoffTo) => { const h = handoff?.to === to ? handoff : null; if (h) handoff = null; return h; };

/* ── همهٔ قسمت‌ها: Apple حداکثر ۲۰۰ تا می‌دهد؛ بقیه از خود فید RSS ── */

/** شناسهٔ پایدار (منفی، تا با شناسه‌های Apple قاطی نشود) */
const hashId = (x: string) => { let h = 5381; for (let i = 0; i < x.length; i++) h = (Math.imul(h, 33) + x.charCodeAt(i)) | 0; return -(Math.abs(h) || 1); };

const fromFeed = (doc: Document, show: Show, feed: string): Episode[] =>
  Array.from(doc.getElementsByTagName('item')).flatMap(it => {
    const tag = (n: string) => it.getElementsByTagName(n)[0];
    const url = (tag('enclosure')?.getAttribute('url') || '').replace(/^http:/, 'https:');
    if (!/^https:/.test(url)) return [];
    const day = new Date(tag('pubDate')?.textContent || '');
    const secs = (tag('itunes:duration')?.textContent || '').split(':').map(Number).reduce((a, b) => a * 60 + (b || 0), 0);
    return [{
      id: hashId(bare(url)), title: tag('title')?.textContent?.trim() || url, url,
      date: Number.isNaN(day.getTime()) ? '' : day.toISOString().slice(0, 10), mins: Math.round(secs / 60),
      show: show.title, feed, desc: tag('description')?.textContent || '', art: tag('itunes:image')?.getAttribute('href') || show.art,
    }];
  });

/**
 * اول فهرست Apple (سریع) با onPart داده می‌شود، بعد با قسمت‌های فید کامل می‌شود.
 * partial = فید خوانده نشد و ممکن است قسمت‌های قدیمی‌تر جا مانده باشند.
 */
export async function allEpisodes(show: Show, onPart?: (l: Episode[]) => void): Promise<{ list: Episode[]; partial: boolean }> {
  let failed: unknown = null;
  const apple = await episodes(show.id, 200).catch(e => { failed = e; return [] as Episode[]; });
  if (apple.length) onPart?.(apple);
  const feed = show.feed || apple.find(e => e.feed)?.feed;
  const doc = feed ? await loadFeed(feed) : null;
  if (!doc) { if (failed) throw failed; return { list: apple, partial: true }; }
  const urls = new Set(apple.map(e => bare(e.url)));
  const names = new Set(apple.map(e => `${e.title.trim()}|${e.date}`));
  const rest = fromFeed(doc, show, feed!).filter(e => {
    const u = bare(e.url), n = `${e.title}|${e.date}`;
    if (urls.has(u) || names.has(n)) return false;
    urls.add(u); return true;
  });
  return { list: [...apple, ...rest].sort((a, b) => b.date.localeCompare(a.date)), partial: false };
}
