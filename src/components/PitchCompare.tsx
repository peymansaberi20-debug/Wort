import React, { useEffect, useState } from 'react';
import { chip } from './ui';
import { mediaGet } from '../utils/shadowStore';
import { pitchCurve } from '../utils/shadowPitch';

type Curve = (number | null)[];
const path = (c: Curve) => c.map((v, i) => v == null ? '' :
  `${i && c[i - 1] != null ? 'L' : 'M'}${(i / Math.max(1, c.length - 1)) * 300},${40 - Math.max(-12, Math.min(12, v)) * 3}`).join('');

export const PitchCompare: React.FC<{ clipId: string; start: number; end: number; mine?: string }> = ({ clipId, start, end, mine }) => {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ a: Curve; b: Curve } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setData(null); setMsg('در حال محاسبه…');
    (async () => {
      const file = await mediaGet(clipId);
      if (!file) throw new Error('nofile');
      const a = await pitchCurve(file, start, end);
      const b = mine ? await pitchCurve(await (await fetch(mine)).blob()) : [];
      // سکوت ابتدا و انتهای ضبط حذف می‌شود تا دو منحنی هم‌تراز شوند
      const first = b.findIndex(v => v != null);
      let last = b.length; while (last > 0 && b[last - 1] == null) last--;
      if (alive) { setData({ a, b: first < 0 ? [] : b.slice(first, last) }); setMsg(''); }
    })().catch(() => { if (alive) setMsg('منحنی فقط برای فایلی که روی همین دستگاه ذخیره شده ساخته می‌شود.'); });
    return () => { alive = false; };
  }, [open, clipId, start, end, mine]);
  return (
    <div className="text-center space-y-1">
      <button type="button" aria-pressed={open} onClick={() => setOpen(o => !o)} className={chip(open)}>📈 منحنی لحن</button>
      {open && msg && <div className="text-2xs text-muted">{msg}</div>}
      {open && data && (<>
        <svg viewBox="0 0 300 80" className="w-full h-24 rounded-lg bg-sunken" fill="none" strokeWidth="2.5" strokeLinecap="round" role="img" aria-label="منحنی لحن گوینده و تو">
          <path d={path(data.a)} className="stroke-primary" />
          <path d={path(data.b)} stroke="#e11d48" />
        </svg>
        <div className="text-2xs text-muted"><span className="text-primary">● گوینده</span>　<span className="text-rose-600">● تو</span>{!data.b.length && ' (اول صدایت را ضبط کن)'}</div>
      </>)}
    </div>
  );
};
