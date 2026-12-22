/** افزودن/جایگزینی زیرنویس برای کلیپِ ساخته‌شده */
import React, { useState } from 'react';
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
  const [text, setText] = useState('');
  const [fa, setFa] = useState('');
  const [msg, setMsg] = useState('');

  const apply = () => {
    const p = parseTranscript(text);
    const next = p.kind === 'timed' ? fixSegs(chunkSegs(p.segs), duration)
      : p.kind === 'plain' ? alignLines(segs, p.lines.flatMap(chunkText)).segs : fa.trim() ? segs : [];
    if (!next.length) { setMsg('متنی پیدا نشد.'); return; }
    onApply(withFa(next, fa)); setText(''); setFa('');
    setMsg(p.kind === 'empty' ? 'زیرنویس فارسی اعمال شد؛ «ذخیره» را بزن.' : p.kind === 'timed' ? 'زیرنویس اعمال شد؛ «ذخیره» را بزن.' : 'متن بدون زمان روی جمله‌ها پخش شد؛ بازبینی و ذخیره کن.');
  };
  const load = async (f?: File) => { if (f) setText(await f.text()); };

  return (
    <div className={`${card} space-y-2`}>
      <button type="button" className="text-sm font-bold" aria-expanded={open} onClick={() => setOpen(o => !o)}>افزودن / جایگزینی زیرنویس</button>
      {open && <>
        {ytId
          ? <SubtitleFetcher ytId={ytId} hasText={!!text.trim()} onText={setText} />
          : <input type="file" accept=".srt,.vtt,.txt" className="text-2xs" onChange={e => load(e.target.files?.[0])} />}
        <textarea dir="ltr" rows={5} className={inp} value={text} onChange={e => setText(e.target.value)} placeholder="زیرنویس آلمانی" />
        <PersianSubtitleTools ytId={ytId} de={text} segs={segs} onText={setFa} />
        <textarea dir="rtl" rows={4} className={inp} value={fa} onChange={e => setFa(e.target.value)} placeholder="زیرنویس فارسی (اختیاری)" />
        <button type="button" className={`${btnPrimary} w-full`} disabled={!text.trim() && !fa.trim()} onClick={apply}>اعمال زیرنویس</button>
      </>}
      {msg && <div role="status" className="text-2xs text-muted">{msg}</div>}
    </div>
  );
};
