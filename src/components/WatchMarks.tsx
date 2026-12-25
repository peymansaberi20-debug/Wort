/** وضعیت روی کاشی: نوار پیشرفت، «دیده شد» و CC */
import React, { useSyncExternalStore } from 'react';
import { EXTRAS_EVENT, EXTRAS_MERGED_EVENT } from '../utils/extrasStore';
import { loadLib, vid, type VRec } from '../utils/videoLib';
import type { VideoHit } from '../utils/videoSearch';

// صدها کاشی یک نقشهٔ مشترک دارند؛ فقط وقتی کتابخانه عوض شود دوباره ساخته می‌شود
let map = new Map<string, VRec>(), stale = true;
const subs = new Set<() => void>();
const changed = () => { stale = true; subs.forEach(f => f()); };
const subscribe = (f: () => void) => {
  if (!subs.size) { stale = true; window.addEventListener(EXTRAS_EVENT, changed); window.addEventListener(EXTRAS_MERGED_EVENT, changed); }
  subs.add(f);
  return () => { subs.delete(f); if (!subs.size) { stale = true; window.removeEventListener(EXTRAS_EVENT, changed); window.removeEventListener(EXTRAS_MERGED_EVENT, changed); } };
};
const rec = (id: string) => {
  if (stale) { map = new Map(loadLib().map(r => [r.id, r])); stale = false; }
  return map.get(id);
};

export const WatchMarks: React.FC<{ hit: VideoHit }> = ({ hit }) => {
  const r = useSyncExternalStore(subscribe, () => rec(vid(hit)));
  const pct = r?.dur && r.pos ? Math.min(100, (r.pos / r.dur) * 100) : 0;
  return (
    <>
      {!!hit.subs && <span className="absolute top-1.5 left-1.5 px-1 rounded bg-black/75 text-white text-2xs font-bold">CC</span>}
      {pct >= 95 && <span aria-label="دیده شد" className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">✓</span>}
      {pct > 1 && <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40"><span className="block h-full bg-primary-solid" style={{ width: `${pct}%` }} /></span>}
    </>
  );
};
