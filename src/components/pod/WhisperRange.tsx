/** پنجرهٔ انتخاب دقیق بازهٔ Whisper (دقیقه:ثانیه) */
import React, { useEffect, useState } from 'react';
import { ModalBackdrop } from '../ModalBackdrop';
import { getQuota } from '../../utils/whisper';
import { checkSpan, covers, mmss, splitSpan, type Span, type TimeFields } from '../../utils/podWhisper';
import type { Episode, Range } from '../../utils/podcasts';

const fields = (sec: number): TimeFields => {
  const [min, s] = mmss(sec).split(':');
  return { min, sec: s };
};

const TimeInput: React.FC<{ label: string; value: TimeFields; onChange: (v: TimeFields) => void; invalid: boolean }> = ({ label, value, onChange, invalid }) => {
  const box = (key: keyof TimeFields, name: string) => (
    <input inputMode="numeric" maxLength={3} aria-label={`${label}، ${name}`} aria-invalid={invalid} value={value[key]} placeholder="00"
      onFocus={e => e.target.select()} onChange={e => onChange({ ...value, [key]: e.target.value })}
      className={`w-full min-w-0 h-11 rounded-xl border bg-page text-center text-base font-bold tabular-nums outline-none focus:border-primary ${invalid ? 'border-danger' : 'border-line'}`} />
  );
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-xs font-bold text-muted">{label}</legend>
      <div dir="ltr" className="flex items-center gap-1">{box('min', 'دقیقه')}<span className="font-bold">:</span>{box('sec', 'ثانیه')}</div>
    </fieldset>
  );
};

export const WhisperRange: React.FC<{
  ep: Episode; done: Range[]; dur: number; time: number; sync: boolean;
  onClose: () => void; onStart: (span: Span) => void;
}> = ({ ep, done, dur, time, sync, onClose, onStart }) => {
  const total = Math.floor(dur || ep.mins * 60);
  // پیش‌فرض: از همین دقیقه (یا بعد از بخشی که متن دارد) به مدت ۵ دقیقه
  const [init] = useState(() => {
    const hit = done.find(r => time / 60 >= r.from && time / 60 < r.to);
    let from = Math.floor(hit ? hit.to * 60 : Math.floor(time / 60) * 60);
    if (total && from >= total) from = 0;
    return { from, to: total ? Math.min(total, from + 300) : from + 300 };
  });
  const [start, setStart] = useState(() => fields(init.from));
  const [end, setEnd] = useState(() => fields(init.to));
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => { let on = true; void getQuota().then(q => { if (on && q) setLeft(q.left); }); return () => { on = false; }; }, []);

  const checked = checkSpan(start, end, total);
  const span = checked.span;
  const error = checked.error || (span && covers(done, span.from / 60, span.to / 60, 0.01) ? 'این بازه قبلاً متن هماهنگ دارد.' : '');
  const cost = span ? splitSpan(span).reduce((n, p) => n + Math.ceil(Math.max(30, p.to - p.from) / 60), 0) : 0;
  const submit = () => { if (span && !error) onStart(span); };

  return (
    <ModalBackdrop onClose={onClose} className="bg-black/60 flex items-center justify-center p-4">
      <div aria-label="بازهٔ Whisper" className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl border border-line bg-card p-5 shadow-lg space-y-4 text-right"
        onKeyDown={e => e.key === 'Enter' && submit()}>
        <div>
          <h3 className="text-base font-extrabold text-primary">{sync ? 'همگام‌سازی متن با صدا' : 'ساخت متن با Whisper'}</h3>
          {!!total && <p className="text-xs text-muted mt-1">طول این قسمت: <bdi className="tabular-nums">{mmss(total)}</bdi></p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TimeInput label="شروع" value={start} onChange={setStart} invalid={!!error} />
          <TimeInput label="پایان" value={end} onChange={setEnd} invalid={!!error} />
        </div>
        {!!total && <button data-no-ico type="button" onClick={() => { setStart(fields(0)); setEnd(fields(total)); }} className="text-xs font-bold text-primary">انتخاب کل قسمت</button>}
        {error
          ? <p role="alert" className="text-xs font-bold text-danger leading-6">{error}</p>
          : <p className="text-xs text-muted leading-6">حدود {cost} دقیقه از سهمیهٔ امروز کم می‌شود{left != null && ` (باقی‌مانده: ${left} دقیقه)`}.{left != null && cost > left && <span className="block font-bold text-danger">سهمیه برای کل بازه کافی نیست؛ ممکن است فقط بخشی ساخته شود.</span>}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 h-11 rounded-xl border border-line text-sm font-bold">انصراف</button>
          <button type="button" disabled={!!error} onClick={submit} className="flex-1 h-11 rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-40">{sync ? 'همگام کن' : 'بساز'}</button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
