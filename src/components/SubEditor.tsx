/** پنجرهٔ زیرنویس: جستجو، ویرایش آلمانی/فارسی، حذف یکجا، بارگذاری از فایل و دانلود */
import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { lockScroll, unlockScroll } from './ModalBackdrop';
import { SubtitleFetcher } from './SubtitleFetcher';
import { btnPrimary, chip, inp } from './ui';
import { getFa, setFaMany } from '../utils/podFa';
import { parseTranscript } from '../utils/shadowSubtitles';
import { toSrt } from '../utils/shadowFetchSubs';
import type { Line } from '../utils/videoSubs';

type Row = { start: number; end: number; de: string; fa: string };
type Props = { ytId: string; lines: Line[]; onText: (t: string) => void; onSave: (rows: Row[]) => void; onClose: () => void };

const toRows = (lines: Line[]): Row[] => lines.map(l => ({ start: l.start, end: l.end, de: l.de, fa: getFa(l.de) }));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const SubEditor: React.FC<Props> = ({ ytId, lines, onText, onSave, onClose }) => {
  const [rows, setRows] = useState(() => toRows(lines));
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(40);
  const [ask, setAsk] = useState<'' | 'wipe' | 'close'>('');
  const [msg, setMsg] = useState('');
  useEffect(() => { lockScroll(); return unlockScroll; }, []);
  // با رسیدن اولین تکهٔ هوش مصنوعی، این بخش نباید خودش بسته شود
  const [openLoad] = useState(!lines.length);
  // زیرنویس تازه (دانلود یا فایل) جای فهرست را می‌گیرد
  useEffect(() => { setRows(toRows(lines)); setDirty(false); }, [lines]);

  const edit = (i: number, p: Partial<Row>) => { setRows(r => r.map((x, k) => (k === i ? { ...x, ...p } : x))); setDirty(true); setMsg(''); };
  const save = () => {
    const next = rows.map(r => ({ ...r, de: r.de.trim() })).filter(r => r.de);
    setFaMany(next.map(r => [r.de, r.fa.trim()]));
    onSave(next); setDirty(false); setMsg('ذخیره شد.');
  };
  const file = async (f?: File) => {
    if (!f) return;
    const t = await f.text().catch(() => '');
    if (parseTranscript(t).kind !== 'timed') { setMsg('فایل زیرنویس زمان‌دار (SRT یا VTT) لازم است.'); return; }
    onText(t); setMsg(`فایل «${f.name}» وارد شد.`);
  };
  const needle = q.trim().toLowerCase();
  const found = rows.map((r, i) => ({ r, i })).filter(({ r }) => !needle || r.de.toLowerCase().includes(needle) || r.fa.includes(needle));

  return (
    <div role="dialog" aria-modal="true" aria-label="زیرنویس" dir="rtl" className="fixed inset-0 z-[70] bg-black/50 flex items-center justify-center p-2">
      <div className="w-full max-w-2xl h-[92dvh] flex flex-col rounded-2xl border border-line bg-card p-3 gap-2 text-right">
        <div className="flex items-center gap-2">
          <button data-no-ico type="button" data-back aria-label="بستن" onClick={() => (dirty ? setAsk('close') : onClose())} className="w-9 h-9 rounded-full border border-line flex items-center justify-center"><X size={18} /></button>
          <p className="flex-1 text-sm font-bold">زیرنویس</p>
          <button data-no-ico type="button" disabled={!rows.length} onClick={() => setAsk('wipe')} className={`${chip(false)} inline-flex items-center gap-1 text-danger disabled:opacity-40`}><Trash2 size={14} />پاک‌کردن همه</button>
          <button data-no-ico type="button" disabled={!dirty} onClick={save} className={`${btnPrimary} disabled:opacity-40`}>ذخیره</button>
        </div>
        {ask && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span>{ask === 'wipe' ? 'همهٔ زیرنویس پاک شود؟' : 'تغییرات ذخیره نشده‌اند. بسته شود؟'}</span>
            <button data-no-ico type="button" className={chip(false)} onClick={() => { if (ask === 'wipe') { onSave([]); setMsg('زیرنویس پاک شد.'); } else onClose(); setAsk(''); }}>بله</button>
            <button data-no-ico type="button" className={chip(false)} onClick={() => setAsk('')}>نه</button>
          </div>
        )}
        <input type="search" className={inp} value={q} onChange={e => { setQ(e.target.value); setLimit(40); }} placeholder="جستجوی جمله (آلمانی یا فارسی)" />
        {msg && <p role="status" className="text-2xs text-muted">{msg}</p>}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2">
          <details open={openLoad} className="rounded-xl border border-line p-2">
            <summary className="text-xs font-bold text-primary cursor-pointer">دانلود و بارگذاری</summary>
            <div className="pt-2 space-y-2">
              {ytId ? <SubtitleFetcher ytId={ytId} existing={toSrt(rows.map(r => ({ text: r.de, offset: r.start * 1000, duration: (r.end - r.start) * 1000 })))} hasText={lines.length > 0} force={lines.length > 0} onText={t => { if (t) onText(t); }} timedOnly />
                : <label className={`${chip(false)} inline-block cursor-pointer`}>بارگذاری از فایل<input type="file" accept=".srt,.vtt,.txt" className="hidden" onChange={e => { void file(e.target.files?.[0]); e.target.value = ''; }} /></label>}
            </div>
          </details>
          {found.slice(0, limit).map(({ r, i }) => (
            <div key={`${r.start}-${i}`} data-no-lookup className="rounded-xl border border-line p-2 space-y-1">
              <div className="flex items-center justify-between text-2xs text-muted">
                <bdi dir="ltr">{i + 1}. {clock(r.start)}</bdi>
                <button data-no-ico type="button" aria-label={`حذف جملهٔ ${i + 1}`} onClick={() => { setRows(x => x.filter((_, k) => k !== i)); setDirty(true); }}><Trash2 size={14} /></button>
              </div>
              <textarea dir="ltr" rows={2} aria-label="آلمانی" className={`${inp} w-full text-left`} value={r.de} onChange={e => edit(i, { de: e.target.value })} />
              <textarea dir="rtl" rows={2} aria-label="فارسی" placeholder="ترجمهٔ فارسی" className={`${inp} w-full`} value={r.fa} onChange={e => edit(i, { fa: e.target.value })} />
            </div>
          ))}
          {found.length > limit && <button data-no-ico type="button" onClick={() => setLimit(limit + 40)} className="w-full py-2 text-xs font-bold text-primary">بیشتر</button>}
        </div>
      </div>
    </div>
  );
};
