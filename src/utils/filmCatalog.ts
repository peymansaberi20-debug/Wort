/** فیلم و سریال هر شبکه از Mediathek: دسته‌بندی تک‌فیلم / سریال، زیرنویس‌دارها اول */
import { queryMediathekPage, type VideoHit } from './videoSearch';
import { cleanName, dedupeHits, topicKey } from './tvDedupe';

export interface FilmItem { key: string; title: string; hit: VideoHit; series: boolean; count: number; subs: boolean }

const SKIP = /Audiodeskription|Gebärdensprache|Hörfassung|Trailer|Vorschau|Making.of/i;
const EPISODE = /\(S\d+\W*E\d+\)|\bFolge \d+|\(\d+\/\d+\)|\bStaffel \d+/i;
/** نام‌هایی که «برنامه» نیستند بلکه قفسهٔ فیلم‌اند: هر ویدیو یک فیلم مستقل */
const SHELF = /spielfilm|fernsehfilm|kurzfilm|\bfilme\b|^film\b|kino|märchen|filmmittwoch/i;

export function classify(hits: VideoHit[], kids = false): FilmItem[] {
  const out: FilmItem[] = [];
  const shows = new Map<string, VideoHit[]>();
  const film = (h: VideoHit) => out.push({ key: h.id, title: h.title, hit: h, series: false, count: 1, subs: !!h.subs });
  for (const h of dedupeHits(hits.filter(h => !SKIP.test(`${h.title} ${h.topic}`)))) {
    if (SHELF.test(h.topic || '') && !EPISODE.test(h.title)) { if ((h.secs || 0) >= 20 * 60) film(h); continue; }
    const k = topicKey(h.topic || h.title);
    shows.set(k, [...(shows.get(k) || []), h]);
  }
  shows.forEach((list, k) => {
    const long = list.filter(h => (h.secs || 0) >= 75 * 60);
    if (list.some(h => EPISODE.test(h.title)) || (kids && list.length > 1) || long.length > 1) {
      const hit = list.find(h => h.subs) || list[0];
      out.push({ key: `s:${k}`, title: cleanName(hit.topic || hit.title), hit, series: true, count: list.length, subs: list.some(h => !!h.subs) });
    } else long.forEach(film);
  });
  return out.sort((a, b) => Number(b.subs) - Number(a.subs) || (b.hit.ts || 0) - (a.hit.ts || 0));
}

const WORDS = ['Spielfilm', 'Fernsehfilm', 'Film', 'Märchen', 'Animation', 'Zeichentrick', 'Serie', 'S01'];
const SIZE = 60;
export interface Shelf { hits: VideoHit[]; page: number; open: string[]; failed: boolean }
/** تا بستن برنامه */
export const shelves = new Map<string, Shelf>();
export const isKids = (channel: string) => /^kika$/i.test(channel);
const sameChannel = (a = '', b = '') => a.toLowerCase().split('.')[0] === b.toLowerCase().split('.')[0];

/** صفحهٔ بعدی همهٔ جستجوهایی که هنوز ادامه دارند */
export async function loadShelf(channel: string): Promise<Shelf> {
  const old = shelves.get(channel) || { hits: [], page: 0, open: isKids(channel) ? [...WORDS, ''] : WORDS, failed: false };
  const open: string[] = [], add: VideoHit[] = [];
  let failed = false;
  for (let i = 0; i < old.open.length; i += 3) {
    await Promise.all(old.open.slice(i, i + 3).map(async w => {
      try {
        const r = await queryMediathekPage([{ fields: ['channel'], query: channel }, ...(w ? [{ fields: ['title', 'topic'], query: w }] : [])], SIZE, old.page * SIZE, 5);
        add.push(...r.hits.filter(h => sameChannel(h.channel, channel)));
        if (r.more) open.push(w);
      } catch { failed = true; open.push(w); }
    }));
  }
  const seen = new Set<string>();
  const hits = [...old.hits, ...add].filter(h => !seen.has(h.id) && !!seen.add(h.id));
  // اگر چیزی نرسید، همان صفحه دوباره امتحان می‌شود
  const next = { hits, open, failed, page: failed && !add.length ? old.page : old.page + 1 };
  shelves.set(channel, next);
  return next;
}

/** ترتیب قسمت‌ها: فصل و شماره، وگرنه تاریخ */
export const episodeOrder = (a: VideoHit, b: VideoHit) => {
  const n = (h: VideoHit) => { const m = h.title.match(/S(\d+)\W*E(\d+)/i); return m ? +m[1] * 10000 + +m[2] : 0; };
  return n(a) - n(b) || (a.ts || 0) - (b.ts || 0);
};
