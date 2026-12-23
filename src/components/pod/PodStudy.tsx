import type { Episode } from '../../utils/podcasts';
import React from 'react';
import { ArrowUp, ArrowDown, Play, Trash2 } from 'lucide-react';
import { clock } from './Art';
import { moveQueue, play, setOpen } from '../../utils/podPlayer';
import { removeMark, setNote, useMarks } from '../../utils/podStudy';

export const QueueArrows: React.FC<{ id: number; i: number; n: number }> = ({ id, i, n }) => (
  <div className="flex flex-col justify-center shrink-0 text-muted">
    <button data-no-ico type="button" aria-label="بالاتر" disabled={!i} onClick={() => moveQueue(id, -1)} className="p-1 disabled:opacity-30"><ArrowUp size={16} /></button>
    <button data-no-ico type="button" aria-label="پایین‌تر" disabled={i === n - 1} onClick={() => moveQueue(id, 1)} className="p-1 disabled:opacity-30"><ArrowDown size={16} /></button>
  </div>
);

export const MarkList: React.FC<{ keep?: (e: Episode) => boolean }> = ({ keep }) => {
  const all = useMarks();
  const marks = keep ? all.filter(m => keep(m.ep)) : all;
  if (!marks.length) return <p className="text-sm text-muted text-center py-6">در پخش‌کننده، نشان کنار هر جمله یا «نشان این لحظه» را بزن.</p>;
  return (
    <>
      {marks.map(m => (
        <div key={m.id} className="p-3 rounded-2xl border border-line bg-card space-y-2">
          <p dir="ltr" className="text-2xs text-muted text-left truncate">{m.ep.title}</p>
          {m.text && <p dir="ltr" className="text-sm font-bold text-left leading-7">{m.text}</p>}
          <input dir="auto" aria-label="یادداشت" placeholder="یادداشت…" defaultValue={m.note} key={m.note} onBlur={e => setNote(m.id, e.target.value)} className="w-full bg-sunken rounded-xl px-3 py-2 text-xs outline-none" />
          <div className="flex justify-between">
            <button data-no-ico type="button" onClick={() => { play(m.ep, m.t); setOpen(true); }} className="flex items-center gap-1 text-xs font-bold text-primary"><Play size={14} />پخش از <bdi dir="ltr">{clock(m.t)}</bdi></button>
            <button data-no-ico type="button" aria-label="حذف نشان" onClick={() => removeMark(m.id)} className="p-1 text-muted"><Trash2 size={16} /></button>
          </div>
        </div>
      ))}
    </>
  );
};
