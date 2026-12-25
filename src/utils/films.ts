/** فیلم و انیمیشن از Mediathek (کانال‌های تلویزیون) و یوتیوب. هر چه بار شد روی دستگاه می‌ماند. */
import { queryMediathekPage, ytKey, type VideoHit } from './videoSearch';

export interface Genre { id: string; title: string; tv: string; yt: string; min: number }
export const GENRES: Genre[] = [
  { id: 'film', title: 'Spielfilme', tv: 'Spielfilm', yt: 'ganzer Spielfilm deutsch', min: 60 },
  { id: 'anim', title: 'Animation und Zeichentrick', tv: 'Zeichentrick', yt: 'Animationsfilm deutsch', min: 5 },
  { id: 'short', title: 'Kurzfilme', tv: 'Kurzfilm', yt: 'Kurzfilm Animation deutsch', min: 3 },
  { id: 'kids', title: 'Märchen und Kinderfilme', tv: 'Märchen', yt: 'Märchen ganzer Film deutsch', min: 20 },
  { id: 'comedy', title: 'Komödien', tv: 'Komödie', yt: 'Komödie ganzer Film deutsch', min: 40 },
  { id: 'crime', title: 'Krimis', tv: 'Krimi', yt: 'Krimi ganzer Film deutsch', min: 40 },
  { id: 'tvfilm', title: 'Fernsehfilme', tv: 'Fernsehfilm', yt: 'Fernsehfilm ganzer Film', min: 60 },
  { id: 'doku', title: 'Dokumentarfilme', tv: 'Dokumentarfilm', yt: 'Dokumentarfilm deutsch', min: 30 },
];

export interface Row { tv: VideoHit[]; offset: number; more: boolean; yt: VideoHit[]; token?: string; ytAt: number; ytDone?: boolean }
export const emptyRow = (): Row => ({ tv: [], offset: 0, more: true, yt: [], ytAt: 0 });

// Cache Storage؛ تا سهمیهٔ کوچک localStorage (دادهٔ خود برنامه) پر نشود
const KEY = (id: string) => `https://wort.local/films/${id}`;
export async function readRow(id: string): Promise<Row> {
  try { const r = await (await caches.open('wb-films-v1')).match(KEY(id)); return r ? await r.json() : emptyRow(); } catch { return emptyRow(); }
}
const writeRow = async (id: string, row: Row) => {
  try { await (await caches.open('wb-films-v1')).put(KEY(id), new Response(JSON.stringify(row))); } catch { /* حافظه در دسترس نیست */ }
};

/** first: تازه‌ها اول می‌آیند؛ وگرنه قدیمی‌ترها ته فهرست. تکراری حذف می‌شود */
export const merge = (old: VideoHit[], add: VideoHit[], first = false) => {
  const seen = new Set<string>();
  return (first ? [...add, ...old] : [...old, ...add]).filter(h => !seen.has(h.id) && !!seen.add(h.id));
};

export async function youTube(q: string, min: number, cc: boolean, token?: string): Promise<{ hits: VideoHit[]; token?: string }> {
  const p = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '25', q, relevanceLanguage: 'de', videoEmbeddable: 'true', key: ytKey(), ...(cc ? { videoCaption: 'closedCaption' } : {}), ...(min >= 40 ? { videoDuration: 'long' } : {}), ...(token ? { pageToken: token } : {}) });
  const r = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
  if (!r.ok) throw new Error('youtube');
  const d = await r.json();
  const plain = (s: string) => new DOMParser().parseFromString(s, 'text/html').body.textContent || s;
  return { token: d.nextPageToken, hits: (d.items || []).map((i: any) => ({ src: 'youtube' as const, id: i.id.videoId, title: plain(i.snippet.title), by: plain(i.snippet.channelTitle), ...(cc ? { subs: 'cc' } : {}), channelId: i.snippet.channelId, page: `https://www.youtube.com/watch?v=${i.id.videoId}` })) };
}

/** یوتیوبِ «فقط زیرنویس‌دار» جستجوی جداست و حافظهٔ جدا دارد */
export const rowKey = (g: Genre, cc: boolean) => (cc ? `${g.id}-cc` : g.id);
const DAY = 24 * 3600_000;
/** older=true یعنی «مشاهده بیشتر»؛ وگرنه فقط تازه‌سازی صفحهٔ اول */
export async function loadRow(g: Genre, older: boolean, cc = false): Promise<{ row: Row; failed: boolean }> {
  const key = rowKey(g, cc), row = await readRow(key);
  let failed = false;
  const tv = async () => {
    if (older && !row.more) return;
    const offset = older ? row.offset : 0;
    const r = await queryMediathekPage([{ fields: ['title', 'topic'], query: g.tv }], 60, offset, g.min);
    row.tv = merge(row.tv, r.hits.filter(h => !/Audiodeskription|Gebärdensprache|Hörfassung|Trailer/i.test(h.title)), !older);
    if (older || !row.offset) { row.offset = offset + 60; row.more = r.more; }
  };
  const yt = async () => {
    // هر جستجوی یوتیوب ۱۰۰ واحد سهمیه است: تازه‌سازی فقط روزی یک بار
    if (!ytKey() || (older ? row.ytDone : Date.now() - row.ytAt < DAY)) return;
    const r = await youTube(g.yt, g.min, cc, older ? row.token : undefined);
    row.yt = merge(row.yt, r.hits, !older);
    if (older || !row.ytAt) { row.token = r.token; row.ytDone = !r.token; }
    row.ytAt = Date.now();
  };
  await Promise.all([tv(), yt()].map(p => p.catch(() => { failed = true; })));
  await writeRow(key, row);
  return { row, failed };
}
