/** کتابخانهٔ تب ویدیو: ذخیره‌ها، پوشه‌ها و ادامهٔ تماشا (در EXTRA_KEYS ← پشتیبان و ابر) */
import { useEffect, useState } from 'react';
import { EXTRAS_EVENT, EXTRAS_MERGED_EVENT, VIDEO_LIB, loadList, saveList } from './extrasStore';
import type { VideoHit } from './videoSearch';

export interface VRec { id: string; updatedAt: number; name?: string; hit?: VideoHit; saved?: boolean; folder?: string; pos?: number; dur?: number; seen?: number; del?: boolean; savedAt?: number; follow?: TvShow; gram?: string; yt?: YtChannel }
export interface YtChannel { id: string; title: string; art: string }
export interface TvShow { channel: string; topic: string }

export const vid = (h: VideoHit) => `${h.src}:${h.id}`;
export const thumbOf = (h: VideoHit) => (h.src === 'youtube' ? `https://i.ytimg.com/vi/${h.id}/mqdefault.jpg` : undefined);
export const loadLib = () => loadList<VRec>(VIDEO_LIB);
export const patch = (id: string, p: Partial<VRec>, silent = false) => {
  const all = loadLib(), old = all.find(r => r.id === id);
  const next = { ...old, ...p, id, updatedAt: Date.now() };
  saveList(VIDEO_LIB, old ? all.map(r => (r.id === id ? next : r)) : [next, ...all], silent);
};
export const toggleSave = (h: VideoHit) => {
  const on = loadLib().find(r => r.id === vid(h))?.saved;
  patch(vid(h), { hit: h, saved: !on, ...(on ? { folder: '' } : { savedAt: Date.now() }) });
};

/* ── دنبال‌کردن برنامه‌های تلویزیونی ──
 * در همان VIDEO_LIB (پشتیبان و ابر). لغو دنبال‌کردن رکورد را پاک نمی‌کند (del)، تا ادغام آن را برنگرداند. */
export const showId = (s: TvShow) => `tv:${s.channel}|${s.topic}`;
export const showOf = (h: VideoHit): TvShow | null => {
  if (h.src !== 'mediathek') return null;
  const [first, ...rest] = h.by.split(' · '); // ذخیره‌های قدیمی channel/topic ندارند
  const channel = h.channel || first, topic = h.topic || rest.join(' · ');
  return channel && topic ? { channel, topic } : null;
};
export const followed = (list: VRec[]) => list.filter(r => r.follow && !r.del);
export const followedChannels = (list: VRec[]) => list.filter(r => r.yt && !r.del).map(r => r.yt!);
export const toggleFollow = (s: TvShow) => {
  const old = loadLib().find(r => r.id === showId(s));
  patch(showId(s), { follow: { channel: s.channel, topic: s.topic }, del: !!old && !old.del });
};

export function useVideoLib() {
  const [list, setList] = useState(loadLib);
  useEffect(() => {
    const f = () => setList(loadLib());
    f();
    window.addEventListener(EXTRAS_EVENT, f);
    window.addEventListener(EXTRAS_MERGED_EVENT, f);
    return () => { window.removeEventListener(EXTRAS_EVENT, f); window.removeEventListener(EXTRAS_MERGED_EVENT, f); };
  }, []);
  return list;
}
