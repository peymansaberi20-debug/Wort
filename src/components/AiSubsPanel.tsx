/** انتخاب بازه و ساخت تکه‌تکهٔ زیرنویس آلمانی با هوش مصنوعی */
import React, { useEffect, useRef, useState } from 'react';
import { btnPrimary, chip, inp } from './ui';
import { transcribeWithGemini } from '../utils/shadowAI';
import { clock, readClock, readyRanges, runAiSubs } from '../utils/aiSubs';

type Props = { ytId: string; existing: string; onText: (srt: string) => void };

export const AiSubsPanel: React.FC<Props> = ({ ytId, existing, onText }) => {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('0:00');
  const [to, setTo] = useState('5:00');
  const [redo, setRedo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = useRef(0);
  // با بسته‌شدن پنجره یا عوض‌شدن ویدیو، تکهٔ بعدی فرستاده نمی‌شود
  useEffect(() => () => { run.current++; setBusy(false); setMsg(''); }, [ytId]);
  const ready = open ? readyRanges(ytId, existing) : [];

  const start = async () => {
    const a = readClock(from), b = readClock(to);
    if (a == null || b == null || b <= a) { setMsg('زمان‌ها را مثل 12:30 وارد کن؛ پایان باید بعد از شروع باشد.'); return; }
    const mine = ++run.current;
    const live = () => run.current === mine;
    setBusy(true); setMsg('در حال ساخت…');
    try {
      const r = await runAiSubs({
        id: ytId, from: a, to: b, existing, redo,
        transcribe: (x, y) => transcribeWithGemini({ youtubeUrl: `https://www.youtube.com/watch?v=${ytId}`, from: x, to: y }),
        onPart: (srt, done, total) => { if (!live()) return; onText(srt); if (done < total) setMsg(`تکهٔ ${done + 1} از ${total} در حال ساخت…`); },
        stopped: () => !live(),
      });
      if (live()) setMsg(r.total ? 'زیرنویس این بازه آماده شد؛ زمان‌ها را یک بار کنترل کن.' : 'این بازه از قبل زیرنویس دارد.');
    } catch (e: any) {
      if (live()) setMsg(e?.message || 'ساخت زیرنویس ناموفق بود.');
    } finally { if (live()) setBusy(false); }
  };

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex-1 text-2xs font-bold">{label}
      <input dir="ltr" inputMode="numeric" className={`${inp} w-full text-center`} value={value} disabled={busy} onChange={e => set(e.target.value)} />
    </label>
  );

  return (
    <div className="space-y-2">
      <button type="button" className={`${btnPrimary} w-full`} aria-expanded={open} onClick={() => setOpen(o => !o)}>ساخت زیرنویس آلمانی با هوش مصنوعی</button>
      {open && (
        <div className="space-y-2 rounded-xl border border-line p-2">
          <p className="text-2xs text-muted leading-5">کدام بازه؟ (دقیقه:ثانیه) برای نتیجهٔ بهتر، بازهٔ کوتاه‌تر انتخاب کن، مثلاً ۵ تا ۱۰ دقیقه. بخش‌هایی که زیرنویس دارند دوباره ساخته نمی‌شوند.</p>
          <div className="flex gap-2">{field('شروع', from, setFrom)}{field('پایان', to, setTo)}</div>
          {ready.length > 0 && <p className="text-2xs text-muted">آماده: <bdi dir="ltr">{ready.map(([a, b]) => `${clock(a)}–${clock(b)}`).join(' , ')}</bdi></p>}
          <label className="flex items-center gap-1 text-2xs"><input type="checkbox" checked={redo} disabled={busy} onChange={e => setRedo(e.target.checked)} />این بازه از نو ساخته شود (جایگزین قبلی)</label>
          {busy
            ? <button type="button" className={`${chip(false)} w-full`} onClick={() => { run.current++; setBusy(false); setMsg('متوقف شد؛ تکه‌های ساخته‌شده مانده‌اند.'); }}>توقف</button>
            : <button type="button" className={`${btnPrimary} w-full`} onClick={() => void start()}>شروع ساخت</button>}
          {msg && <p role="status" className="text-2xs text-muted leading-5">{msg}</p>}
        </div>
      )}
    </div>
  );
};
