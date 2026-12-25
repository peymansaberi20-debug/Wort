/** تازه‌ترین قسمت‌های برنامه‌های دنبال‌شده. کش فقط فهرست (عنوان و لینک) است و روی همین دستگاه می‌ماند. */
import { useEffect, useState } from 'react';
import { queryMediathek, type VideoHit } from './videoSearch';
import { showId, type TvShow } from './videoLib';
import { dedupeHits, topicKey } from './tvDedupe';

const CACHE = 'wb_tv_eps_v1';
const TTL = 10 * 60_000;
const KEEP = 300;
export const OFFLINE_MSG = 'اینترنت وصل نیست؛ آخرین فهرست دریافت‌شده نمایش داده می‌شود.';
export const FAIL_MSG = 'دریافت قسمت‌های تازه از MediathekViewWeb ناموفق بود؛ دوباره امتحان کن.';

type Cache = Record<string, { at: number; hits: VideoHit[] }>;
const read = (): Cache => { try { return JSON.parse(localStorage.getItem(CACHE) || '{}') || {}; } catch { return {}; } };

/** جستجوی سرور کلمه‌ای است؛ فقط همان شبکه و همان برنامه نگه داشته می‌شود */
export async function showEpisodes(s: TvShow): Promise<VideoHit[]> {
  const all = await queryMediathek([{ fields: ['topic'], query: s.topic }, { fields: ['channel'], query: s.channel }], 500);
  return dedupeHits(all.filter(h => h.channel === s.channel && topicKey(h.topic) === topicKey(s.topic))).slice(0, KEEP);
}

export function useTvFeed(shows: TvShow[]) {
  const [cache, setCache] = useState(read);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const sig = shows.map(showId).join('\n');
  useEffect(() => {
    const on = () => setTick(t => t + 1);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); };
  }, []);
  useEffect(() => {
    let live = true;
    const have = read();
    const due = shows.filter(s => Date.now() - (have[showId(s)]?.at || 0) > TTL);
    setError(shows.length && !navigator.onLine ? OFFLINE_MSG : '');
    if (!due.length || !navigator.onLine) { setBusy(false); return; }
    setBusy(true);
    (async () => {
      let failed = false;
      for (let i = 0; i < due.length && live; i += 4) {
        await Promise.all(due.slice(i, i + 4).map(async s => {
          try {
            const next = { ...read(), [showId(s)]: { at: Date.now(), hits: await showEpisodes(s) } };
            try { localStorage.setItem(CACHE, JSON.stringify(next)); } catch { /* حافظه پر */ }
            if (live) setCache(c => ({ ...c, [showId(s)]: next[showId(s)] }));
          } catch { failed = true; }
        }));
      }
      if (live) { setBusy(false); if (failed) setError(FAIL_MSG); }
    })();
    return () => { live = false; };
  }, [sig, tick]);
  const episodes = (s: TvShow) => cache[showId(s)]?.hits || [];
  const newest = shows.flatMap(episodes).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const retry = () => setTick(t => t + 1);
  return { episodes, newest, busy, error, retry };
}
