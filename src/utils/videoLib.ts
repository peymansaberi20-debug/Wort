/** کتابخانهٔ تب ویدیو: ذخیره‌ها، پوشه‌ها و ادامهٔ تماشا (در EXTRA_KEYS ← پشتیبان و ابر) */
import { useEffect, useState } from 'react';
import { EXTRAS_EVENT, VIDEO_LIB, loadList, saveList } from './extrasStore';
import type { VideoHit } from './videoSearch';

export interface VRec { id: string; updatedAt: number; name?: string; hit?: VideoHit; saved?: boolean; folder?: string; pos?: number; dur?: number; seen?: number; del?: boolean }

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
  patch(vid(h), { hit: h, saved: !on, ...(on ? { folder: '' } : {}) });
};
export function useVideoLib() {
  const [list, setList] = useState(loadLib);
  useEffect(() => {
    const f = () => setList(loadLib());
    f();
    window.addEventListener(EXTRAS_EVENT, f);
    return () => window.removeEventListener(EXTRAS_EVENT, f);
  }, []);
  return list;
}
