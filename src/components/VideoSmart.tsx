/** زیر پخش‌کننده: «چند درصد را بلدی»، واژه‌های تازه و کوییز */
import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Heading } from './pod/PodHome';
import { btnPrimary, chip } from './ui';
import { useKnownWords } from '../utils/knownWords';
import { aiQuiz, analyzeSubs, coverage, describeWords, gapQuiz, type Question } from '../utils/videoSmart';
import { hasApiKey, describeAiError } from '../utils/aiProvider';
import { showToast } from '../utils/feedback';

const box = 'rounded-2xl border border-line bg-card p-3 space-y-2 min-w-0';

/** افزوده‌شده‌ها تا بستن برنامه در فهرست برنمی‌گردند (فرم صرف‌شده شاید در کتابخانه نباشد) */
const addedKeys = new Set<string>();

export const VideoSmart: React.FC<{ sentences: string[] }> = ({ sentences }) => {
  const known = useKnownWords();
  const base = useMemo(() => analyzeSubs(sentences, known), [sentences, known]);
  const [ver, setVer] = useState(0);
  const a = useMemo(() => {
    const fresh = base.fresh.filter(f => !addedKeys.has(f.key));
    return { ...base, fresh, pct: coverage(base.unique, fresh.length) };
  }, [base, ver]);
  const markAdded = (keys: string[]) => { keys.forEach(k => addedKeys.add(k)); setVer(v => v + 1); };
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(30);
  const [adding, setAdding] = useState(false);
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const chosen = a.fresh.filter(f => sel.has(f.key));
  const shown = a.fresh.slice(0, limit);

  const toggle = (k: string) => setSel(s => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n; });
  const add = async () => {
    setAdding(true);
    try {
      const done: string[] = [];
      const list = await describeWords(chosen, k => done.push(k));
      if (list.length) window.dispatchEvent(new CustomEvent('wb-add-video-words', { detail: list }));
      if (list.length < chosen.length) showToast(`معنی ${chosen.length - list.length} واژه پیدا نشد و اضافه نشد.`, true);
      if (list.length) { setSel(new Set()); markAdded(done); }
    } catch { showToast('افزودن واژه‌ها ناموفق بود؛ اتصال را بررسی کن.', true); }
    finally { setAdding(false); }
  };
  const start = (q: Question[]) => { setQuiz(q); setPicked({}); setErr(q.length ? '' : 'برای جای‌خالی، واژهٔ تازهٔ کافی در این ویدیو نیست.'); };
  const askAi = async () => {
    setBusy(true); setErr('');
    try { start(await aiQuiz(sentences)); }
    catch (e) { setErr(`${describeAiError(e)} می‌توانی جای‌خالی بدون هوش مصنوعی را بزنی.`); }
    finally { setBusy(false); }
  };
  const right = quiz.filter((q, i) => picked[i] === q.answer).length;

  return (
    <div className="space-y-3 text-right min-w-0" dir="rtl">
      <section className={box}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold leading-7">حدود <bdi dir="ltr">{a.pct}%</bdi> واژه‌ها در واژگان برنامه موجود است (تعداد کل واژه‌های این ویدیو <bdi dir="ltr">{a.unique}</bdi>، تعداد جدید <bdi dir="ltr">{a.fresh.length}</bdi>)</p>
          <span className="text-2xs text-muted shrink-0">برآورد</span>
        </div>
        <div className="h-2 rounded-full bg-sunken overflow-hidden"><div className="h-full bg-primary-solid" style={{ width: `${a.pct}%` }} /></div>
        <p className="text-2xs text-muted leading-5">بر اساس مقایسهٔ زیرنویس با کتابخانهٔ تو؛ واژه‌های دستوری پایه موجود حساب شده‌اند. صرف‌ها و اسم‌های خاص ممکن است خطا بدهند.</p>
      </section>

      <section className={box}>
        <button data-no-ico type="button" dir="ltr" aria-expanded={open} onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between gap-2 min-h-[36px] text-left">
          <span className="text-xl font-extrabold">Neue Wörter <span className="text-sm text-muted font-bold">{a.fresh.length}</span></span>
          <ChevronDown size={20} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && <>
        {!!shown.length && <button data-no-ico type="button" onClick={() => setSel(chosen.length ? new Set() : new Set(shown.map(f => f.key)))} className={chip(false)}>{chosen.length ? 'لغو انتخاب' : 'انتخاب همهٔ نمایش‌داده‌ها'}</button>}
        <div className="max-h-72 overflow-y-auto overscroll-contain space-y-1">
          {shown.map(f => (
            <div key={f.key} dir="ltr" data-no-lookup className={`flex gap-2 p-2 rounded-xl text-left ${sel.has(f.key) ? 'bg-primary-soft' : ''}`}>
              <input type="checkbox" aria-label={`انتخاب ${f.word}`} checked={sel.has(f.key)} onChange={() => toggle(f.key)} className="mt-1 shrink-0 accent-current text-primary" />
              <div className="min-w-0 flex-1 break-words">
                <button data-no-ico type="button" onClick={() => window.dispatchEvent(new CustomEvent('wb-quick-add', { detail: { de: f.word, art: '', onSaved: () => markAdded([f.key]) } }))} className="text-sm font-bold text-primary underline decoration-dotted underline-offset-4 break-all text-left">{f.word}</button> <span className="text-2xs text-muted">×{f.count}</span>
                <span onClick={() => toggle(f.key)} className="block text-2xs text-muted leading-5 cursor-pointer">{f.example}</span>
              </div>
            </div>
          ))}
          {a.fresh.length > limit && <button data-no-ico type="button" onClick={() => setLimit(limit + 30)} className="w-full py-2 text-xs font-bold text-primary">بیشتر</button>}
        </div>
        {!a.fresh.length && <p className="text-xs text-muted">واژهٔ تازه‌ای پیدا نشد.</p>}
        {!!chosen.length && <button data-no-ico type="button" disabled={adding} onClick={add} className={`${btnPrimary} w-full`}>{adding ? 'در حال آماده‌سازی معنی‌ها…' : `افزودن ${chosen.length} واژه به لایتنر`}</button>}
        </>}
      </section>

      <section className={box}>
        <Heading title="Quiz" count={quiz.length} />
        <p className="text-2xs text-muted">بعد از تماشا خودت را بسنج.</p>
        <div className="flex flex-wrap gap-2">
          {hasApiKey() && <button data-no-ico type="button" disabled={busy} onClick={askAi} className={btnPrimary}>{busy ? 'در حال ساخت…' : 'سؤال درک مطلب (هوش مصنوعی)'}</button>}
          <button data-no-ico type="button" disabled={busy} onClick={() => start(gapQuiz(a))} className={chip(false)}>جای‌خالی (بدون هوش مصنوعی)</button>
        </div>
        {err && <p className="text-xs text-danger">{err}</p>}
        {quiz.map((q, i) => (
          <div key={i + q.q} dir="ltr" data-no-lookup className="space-y-1.5 text-left border-t border-line pt-2">
            <p className="text-sm font-bold leading-7 break-words">{i + 1}. {q.q}</p>
            {q.options.map(o => {
              const done = picked[i] !== undefined;
              const mark = done && o === q.answer ? '✓ ' : done && picked[i] === o ? '✗ ' : '';
              return <button data-no-ico key={o} type="button" disabled={done} onClick={() => setPicked(p => ({ ...p, [i]: o }))}
                className={`w-full text-left px-3 py-2 rounded-xl border text-sm break-words ${mark === '✓ ' ? 'border-primary bg-primary-soft font-bold' : mark ? 'border-line text-danger' : 'border-line bg-card'}`}>{mark}{o}</button>;
            })}
          </div>
        ))}
        {!!quiz.length && Object.keys(picked).length === quiz.length && <p className="text-sm font-bold">نتیجه: <bdi dir="ltr">{right}/{quiz.length}</bdi></p>}
      </section>
    </div>
  );
};
