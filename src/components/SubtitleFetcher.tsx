/** دریافت زیرنویس: خودکار (Supadata) یا با DownSub و وارد کردن فایل */
import React, { useEffect, useRef, useState } from 'react';
import { btnPrimary, inp } from './ui';
import { downsubUrl, fetchSubs, getSubKey, setSubKey } from '../utils/shadowFetchSubs';

import { parseTranscript } from '../utils/shadowSubtitles';
import { AiSubsPanel } from './AiSubsPanel';

/** timedOnly (صفحهٔ تماشا): فقط متن زمان‌دار پذیرفته می‌شود و زیرنویس غیرآلمانی رد می‌شود */
/** existing = زیرنویس زمان‌دار فعلی، تا بخش‌های آماده دوباره ساخته نشوند */
type Props = { ytId: string; existing?: string; hasText: boolean; onText: (t: string) => void; timedOnly?: boolean; force?: boolean };

export const SubtitleFetcher: React.FC<Props> = ({ ytId, existing = '', hasText, onText, timedOnly, force }) => {
  const [key, setKey] = useState(getSubKey);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const current = useRef(ytId);
  current.current = ytId;
  const filled = useRef(''); // متنی که خودمان گذاشته‌ایم

  const give = (t: string, done: string) => {
    if (timedOnly && parseTranscript(t).kind !== 'timed') { setMsg('این متن زمان‌بندی ندارد؛ SRT، VTT یا متن زمان‌دار لازم است.'); return; }
    onText(t); setMsg(done);
  };

  const run = async () => {
    const id = ytId;
    setBusy(true); setMsg('در حال گرفتن زیرنویس…');
    try {
      const r = await fetchSubs(id, 'de', force);
      if (current.current !== id) return; // لینک عوض شده
      const wrong = `زیرنویس آلمانی نبود؛ زبان دریافت‌شده: ${r.lang || 'نامشخص'}`;
      if (timedOnly && !r.lang.startsWith('de')) { setMsg(wrong); return; }
      filled.current = r.srt;
      give(r.srt, r.lang.startsWith('de') ? `زیرنویس آلمانی وارد شد.${timedOnly ? '' : ' «ساخت جمله‌ها» را بزن.'}` : wrong);
    } catch (e: any) {
      if (current.current === id) { setMsg(e?.message || 'دریافت ناموفق بود.'); }
    } finally { setBusy(false); }
  };

  // با گذاشتن لینک، خودکار بگیر (فقط وقتی کادر متن خالی است)
  useEffect(() => {
    setMsg('');
    if (filled.current) { filled.current = ''; onText(''); if (key) run(); return; }
    if (key && !hasText) run();
  }, [ytId, key]); // eslint-disable-line react-hooks/exhaustive-deps

  // بعد از رفتن به یوتیوب/DownSub، با برگشتن به برنامه متن زمان‌دارِ کپی‌شده خودکار وارد می‌شود
  const waiting = useRef(false);
  useEffect(() => {
    const back = async () => {
      if (!waiting.current) return;
      try {
        const t = await navigator.clipboard.readText();
        if ((t.match(/\d{1,2}:\d{2}/g)?.length ?? 0) < 3) return;
        waiting.current = false; filled.current = t; give(t, `زیرنویس از کلیپ‌بورد وارد شد.${timedOnly ? '' : ' «ساخت جمله‌ها» را بزن.'}`);
      } catch { setMsg('مرورگر اجازهٔ خواندن خودکار نداد؛ دکمهٔ «چسباندن» را بزن.'); }
    };
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, [onText]);
  const leave = () => { waiting.current = true; };

  const load = async (f?: File | null) => {
    if (!f) return;
    try { give(await f.text(), `فایل «${f.name}» وارد شد.`); } catch { setMsg('فایل خوانده نشد.'); }
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) give(t, 'متن کلیپ‌بورد وارد شد.'); else setMsg('کلیپ‌بورد خالی است.');
    } catch { setMsg('اجازهٔ کلیپ‌بورد داده نشد؛ متن را دستی در کادر بچسبان.'); }
  };

  return (
    <div
      className="space-y-2 rounded-xl border border-line p-3"
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); load(e.dataTransfer.files?.[0]); }}
    >
      {key
        ? <button type="button" className={`${btnPrimary} w-full`} disabled={busy} onClick={run}>{busy ? 'در حال دریافت…' : 'گرفتن زیرنویس'}</button>
        : (
          <div className="space-y-1">
            <div className="text-2xs text-muted leading-5">برای دریافت خودکار، یک بار کلید رایگان <a className="underline text-primary" href="https://supadata.ai" target="_blank" rel="noreferrer">Supadata</a> را وارد کن (فقط روی همین دستگاه ذخیره می‌شود).</div>
            <div className="flex gap-2">
              <input dir="ltr" type="password" className={inp} value={draft} onChange={e => setDraft(e.target.value)} placeholder="API key" />
              <button type="button" className={btnPrimary} onClick={() => { setSubKey(draft); setKey(draft.trim()); }}>ذخیره</button>
            </div>
          </div>
        )}
      <AiSubsPanel ytId={ytId} existing={existing} onText={t => { filled.current = t; give(t, ''); }} />
      <div className="flex flex-wrap gap-3 text-2xs font-bold text-primary">
        <a className="underline" href={`https://www.youtube.com/watch?v=${ytId}`} target="_blank" rel="noreferrer" onClick={leave}>کپی از یوتیوب</a>
        <a className="underline" onClick={leave} href={downsubUrl(ytId)} target="_blank" rel="noreferrer">دانلود از DownSub</a>
        <label className="underline cursor-pointer">
          وارد کردن فایل دانلودشده
          <input type="file" accept=".srt,.vtt,.txt,text/*" className="hidden" onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <button type="button" className="underline" onClick={paste}>چسباندن</button>
        {key && <button type="button" className="underline text-muted mr-auto" onClick={() => { setSubKey(''); setKey(''); }}>تغییر کلید</button>}
      </div>
      {msg && <div role="status" className="text-2xs text-muted leading-5">{msg}</div>}
    </div>
  );
};
