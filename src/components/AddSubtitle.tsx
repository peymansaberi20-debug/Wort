/** افزودن/جایگزینی زیرنویس برای کلیپِ ساخته‌شده */
import React, { useEffect, useRef, useState } from 'react';
import { askConfirm } from '../utils/feedback';
import { toSrt } from '../utils/shadowFetchSubs';
import { withFa } from '../utils/shadowFa';
import { btnPrimary, card, inp } from './ui';
import { SubtitleFetcher } from './SubtitleFetcher';
import { PersianSubtitleTools } from './PersianSubtitleTools';
import { fixSegs, parseTranscript, type Seg } from '../utils/shadowSubtitles';
import { alignLines } from '../utils/shadowSegmenter';
import { chunkSegs, chunkText } from '../utils/shadowChunk';

type Props = { ytId: string; duration: number; segs: Seg[]; onApply: (s: Seg[]) => void };

export const AddSubtitle: React.FC<Props> = ({ ytId, duration, segs, onApply }) => {
  const [open, setOpen] = useState(() => !segs.some(s => s.de.trim()));
  /** زیرنویس فعلی کلیپ به شکل SRT، تا کادرها هنگام ویرایش خالی نباشند */
  const srt = (pick: (s: Seg) => string | undefined) => toSrt(segs.map(s => ({ text: pick(s) || '', offset: s.start * 1000, duration: (s.end - s.start) * 1000 })));
  const deBase = srt(s => s.de);
  const faBase = srt(s => s.fa);
  const [text, setText] = useState(deBase);
  const [fa, setFa] = useState(faBase);
  useEffect(() => setText(deBase), [deBase]);
  // ترجمهٔ پس‌زمینه نباید ویرایش اعمال‌نشدهٔ کادر را پاک کند
  const faPrev = useRef(faBase);
  useEffect(() => { const old = faPrev.current; faPrev.current = faBase; setFa(c => (c === old ? faBase : c)); }, [faBase]);
  const deChanged = text !== deBase && !!text.trim();
  const faChanged = fa !== faBase && !!fa.trim();

  const clear = async (lang: 'de' | 'fa') => {
    const name = lang === 'de' ? 'آلمانی' : 'فارسی';
    if (!(await askConfirm(`حذف زیرنویس ${name}`, `کل زیرنویس ${name} این کلیپ پاک شود؟ زمان‌بندی جمله‌ها می‌ماند.`, 'حذف'))) return;
    if (lang === 'de') { setText(''); onApply(segs.map(s => ({ ...s, de: '' }))); }
    else { setFa(''); onApply(segs.map(({ fa: _, ...s }) => s)); }
    setMsg(`زیرنویس ${name} پاک شد؛ برای ثبت نهایی «ذخیره» را بزن.`);
  };
  const delBtn = 'w-full rounded-xl py-2 text-xs font-bold border border-danger text-danger disabled:opacity-40';
  const [msg, setMsg] = useState('');

  const apply = () => {
    const p = parseTranscript(deChanged ? text : '');
    const base = faChanged ? segs.map(({ fa: _, ...x }) => x) : segs;
    const next = p.kind === 'timed' ? fixSegs(chunkSegs(p.segs), duration)
      : p.kind === 'plain' ? alignLines(base, p.lines.flatMap(chunkText)).segs : base;
    if (!next.length) { setMsg('متنی پیدا نشد.'); return; }
    faPrev.current = fa;
    onApply(withFa(next, fa));
    setMsg(!deChanged ? 'زیرنویس فارسی اعمال شد؛ «ذخیره» را بزن.' : p.kind === 'timed' ? 'زیرنویس اعمال شد؛ «ذخیره» را بزن.' : 'متن بدون زمان روی جمله‌ها پخش شد؛ بازبینی و ذخیره کن.');
  };
  const load = async (f?: File) => { if (f) setText(await f.text()); };

  return (
    <div className={`${card} space-y-2`}>
      <button type="button" className="text-sm font-bold" aria-expanded={open} onClick={() => setOpen(o => !o)}>افزودن / جایگزینی زیرنویس</button>
      {open && <>
        {ytId
          ? <SubtitleFetcher ytId={ytId} existing={text} hasText={!!text.trim()} onText={setText} />
          : <input type="file" accept=".srt,.vtt,.txt" className="text-2xs" onChange={e => load(e.target.files?.[0])} />}
        <textarea dir="ltr" rows={5} className={inp} value={text} onChange={e => setText(e.target.value)} placeholder="زیرنویس آلمانی" />
        <button type="button" className={delBtn} disabled={!deBase && !text} onClick={() => void clear('de')}>🗑 حذف کل زیرنویس آلمانی</button>
        <PersianSubtitleTools ytId={ytId} de={deChanged ? text : ''} segs={segs} fa={fa} onText={setFa} />
        <textarea dir="rtl" rows={4} className={inp} value={fa} onChange={e => setFa(e.target.value)} placeholder="زیرنویس فارسی (اختیاری)" />
        <button type="button" className={delBtn} disabled={!faBase && !fa} onClick={() => void clear('fa')}>🗑 حذف کل زیرنویس فارسی</button>
        <button type="button" className={`${btnPrimary} w-full`} disabled={!deChanged && !faChanged} onClick={apply}>اعمال زیرنویس</button>
      </>}
      {msg && <div role="status" className="text-2xs text-muted">{msg}</div>}
    </div>
  );
};
