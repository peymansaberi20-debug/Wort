import React, { useEffect, useState } from 'react';
import { getFa, stopAll, translateAll, translateOne, type FaJob } from '../../utils/podFa';
import { alignFa, splitByParts } from '../../utils/podAlign';
import { READ_HL } from '../../utils/readWord';
import { getTrEngine } from '../../utils/faTranslate';

/** خط ترجمه زیر هر جمله: مخفی = یک خط مات؛ لمس = ترجمه (اگر نبود همان لحظه ساخته می‌شود) */
export const FaLine: React.FC<{ de: string; showAll: boolean; word?: string; live?: string }> = ({ de, showAll, word, live }) => {
  const fa = getFa(de);
  const [open, setOpen] = useState(showAll);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => setOpen(showAll), [showAll]);
  const shown = !!fa && open;
  // هم‌معنیِ واژهٔ انتخاب‌شده در ترجمه
  const [match, setMatch] = useState<{ word: string; parts: string[]; note: string } | null>(null);
  useEffect(() => {
    let on = true;
    setMatch(null);
    if (!word || !shown) return;
    if (getTrEngine() === 'google') { setMatch({ word, parts: [], note: 'در حالت گوگل، معادل واژه مشخص نمی‌شود.' }); return; }
    alignFa(de, fa, word)
      .then(parts => on && setMatch({ word, parts, note: parts.length ? '' : 'معادل جداگانه‌ای در ترجمه پیدا نشد' }))
      .catch((e: any) => on && setMatch({ word, parts: [], note: e?.message || 'پیدا کردن معادل ناموفق بود' }));
    return () => { on = false; };
  }, [word, shown, fa]);
  const hits = match?.word === word && match?.parts.length ? match.parts : live ? [live] : [];
  const marked = () => (hits.length
    ? splitByParts(fa, hits).map((p, i) => (p.hit ? <mark key={i} className={`rounded ${READ_HL}`}>{p.text}</mark> : p.text))
    : fa);

  const click = async () => {
    if (fa) return setOpen(!open);
    setErr(''); setBusy(true);
    try { await translateOne(de); setOpen(true); }
    catch (e: any) { setErr(e?.message || 'ترجمه ناموفق بود'); }
    finally { setBusy(false); }
  };

  return (
    <div data-no-lookup dir="rtl">
      <button data-no-ico type="button" disabled={busy} aria-expanded={shown} aria-label={shown ? 'مخفی کردن ترجمه' : 'نمایش ترجمهٔ فارسی'} onClick={click} className="block w-full text-right py-1 overflow-hidden">
        {busy ? <span className="block text-xs font-bold text-primary animate-pulse">…</span>
          : shown ? <span className="block text-sm font-normal text-muted leading-7">{marked()}</span>
            : <span aria-hidden className="block truncate text-sm font-normal text-muted leading-7 select-none blur-[5px] opacity-70">{fa || 'ترجمهٔ فارسی این جمله با یک لمس اینجا دیده می‌شود'}</span>}
      </button>
      {err && <p className="text-2xs font-bold text-danger">{err}</p>}
      {!!word && shown && match?.word === word && match.note && <p className="text-2xs text-muted">{match.note}</p>}
    </div>
  );
};

/** نوار بالای متن: ترجمهٔ کل متن، پیشرفت، و آشکار/مخفی کردن همه */
export const FaBar: React.FC<{ epId: number; texts: string[]; job: FaJob | null; showAll: boolean; onShowAll: (v: boolean) => void }> = ({ epId, texts, job, showAll, onShowAll }) => {
  const have = texts.filter(t => getFa(t)).length;
  const mine = job?.epId === epId ? job : null;
  const chip = 'px-3 py-1.5 rounded-full border border-line bg-card text-xs font-bold';
  return (
    <div role="status" className="flex flex-wrap items-center gap-2">
      {mine?.running ? (
        <>
          <span className="flex-1 text-xs font-bold text-primary animate-pulse">
            {mine.waiting ? 'سرویس شلوغ است؛ کمی صبر می‌کنم…' : `ترجمه در حال انجام است… ${mine.done} از ${mine.total}`}
          </span>
          <button data-no-ico type="button" onClick={stopAll} className={chip}>توقف</button>
        </>
      ) : have < texts.length ? (
        <button data-no-ico type="button" onClick={() => void translateAll(epId, texts)} className={`${chip} flex-1 text-primary !py-2`}>
          {have ? `ادامهٔ ترجمهٔ فارسی (${texts.length - have} جمله مانده)` : 'ترجمهٔ فارسی کل متن را می‌خواهی؟'}
        </button>
      ) : <span className="flex-1" />}
      {have > 0 && <button data-no-ico type="button" aria-pressed={showAll} onClick={() => onShowAll(!showAll)} className={chip}>{showAll ? 'مخفی کردن ترجمه‌ها' : 'نمایش همه'}</button>}
      {mine?.error && <p className="w-full text-xs font-bold text-danger">{mine.error}</p>}
    </div>
  );
};
