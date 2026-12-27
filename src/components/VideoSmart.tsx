/** زیر پخش‌کننده: «چند درصد را بلدی»، واژه‌های تازه و کوییز */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Heading } from './pod/PodHome';
import { btnPrimary, chip } from './ui';
import { useKnownWords } from '../utils/knownWords';
import { aiQuiz, analyzeSubs, coverage, gapQuiz, markVideoAdded, useVideoAdded, type Question } from '../utils/videoSmart';
import { completeWord, QuickAddFields, wordPool } from './QuickAddPopup';
import { resolveCat } from '../utils/storage';
import type { PromptDepth } from '../utils/ai';
import { hasApiKey, describeAiError } from '../utils/aiProvider';
import type { Word } from '../types';

import { PlayWord } from './WordSearch';
import { getFa, translateAhead, useFa } from '../utils/podFa';
import { wordHits, type WordPlay } from '../utils/wordHits';
import type { Line } from '../utils/videoSubs';

const box = 'rounded-2xl border border-line bg-card p-3 space-y-2 min-w-0';

export const VideoSmart: React.FC<{ sentences: string[]; lines: Line[]; playing: WordPlay | null; onPlay: (key: string, hits: [number, number][]) => void;
  /** نام منبع در متن‌ها؛ پادکست = «قسمت» */
  noun?: string; defaultOpen?: boolean; /** فقط فهرست واژه‌ها، بدون برآورد و آزمون */ wordsOnly?: boolean; title?: string }> = ({ sentences, lines, playing, onPlay, noun = 'ویدیو', defaultOpen = false, wordsOnly = false, title = 'واژه‌های تازه' }) => {
  const known = useKnownWords();
  const base = useMemo(() => analyzeSubs(sentences, known), [sentences, known]);
  const added = useVideoAdded();
  const a = useMemo(() => {
    const fresh = base.fresh.filter(f => !added.has(f.key));
    return { ...base, fresh, pct: coverage(base.unique, fresh.length) };
  }, [base, added]);
  const [open, setOpen] = useState(defaultOpen);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(30);
  const [adding, setAdding] = useState<PromptDepth | null>(null);
  const [done, setDone] = useState(0);
  const [cat, setCat] = useState('');
  const [newCat, setNewCat] = useState('');
  const [addErr, setAddErr] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const chosen = a.fresh.filter(f => sel.has(f.key));
  const shown = a.fresh.slice(0, limit);
  const shownKeys = shown.map(f => f.key).join('\n');
  const hits = useMemo(() => new Map(shownKeys.split('\n').map(k => [k, wordHits(lines, k, true)])), [lines, shownKeys]);

  useFa();
  const [faFail, setFaFail] = useState(false);
  const words = shown.map(f => f.word).join('\n');
  useEffect(() => {
    if (open && words && !faFail) translateAhead(words.split('\n')).catch(() => setFaFail(true));
  }, [open, words, faFail]);
  const toggle = (k: string) => setSel(s => { const n = new Set(s); if (!n.delete(k)) n.add(k); return n; });
  const add = async (depth: PromptDepth) => {
    if (adding) return;
    if (cat === '__new' && !newCat.trim()) { setAddErr('نام دستهٔ جدید را بنویس.'); return; }
    setAdding(depth); setDone(0); setAddErr('');
    const pool = [...wordPool.current];
    const category = cat === '__new' ? resolveCat(newCat, pool) : cat || undefined;
    const list: Partial<Word>[] = [], keys: string[] = [];
    let fail = '';
    for (const f of chosen) {
      if (!alive.current) break;
      try {
        const data = await completeWord({ de: f.word, art: '' }, pool, depth, category);
        list.push(data); keys.push(f.key); pool.push(data as Word);
      } catch (e: any) { fail = e?.message || 'خطا در تکمیل با هوش مصنوعی'; }
      setDone(n => n + 1);
    }
    if (list.length) { window.dispatchEvent(new CustomEvent('wb-add-video-words', { detail: list })); markVideoAdded(keys); }
    setSel(s => new Set([...s].filter(k => !keys.includes(k))));
    if (fail) setAddErr(`${chosen.length - list.length} واژه اضافه نشد: ${fail}`);
    setAdding(null);
  };
  const start = (q: Question[]) => { setQuiz(q); setPicked({}); setErr(q.length ? '' : 'برای جای‌خالی، واژهٔ تازهٔ کافی در این ' + noun + ' نیست.'); };
  const askAi = async () => {
    setBusy(true); setErr('');
    try { start(await aiQuiz(sentences)); }
    catch (e) { setErr(`${describeAiError(e)} می‌توانی جای‌خالی بدون هوش مصنوعی را بزنی.`); }
    finally { setBusy(false); }
  };
  const right = quiz.filter((q, i) => picked[i] === q.answer).length;

  return (
    <div className="space-y-3 text-right min-w-0" dir="rtl">
      {!wordsOnly && <section className={box}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold leading-7">حدود <bdi dir="ltr">{a.pct}%</bdi> واژه‌ها در واژگان برنامه موجود است (تعداد کل واژه‌های این {noun} <bdi dir="ltr">{a.unique}</bdi>، تعداد جدید <bdi dir="ltr">{a.fresh.length}</bdi>)</p>
          <span className="text-2xs text-muted shrink-0">برآورد</span>
        </div>
        <div className="h-2 rounded-full bg-sunken overflow-hidden"><div className="h-full bg-primary-solid" style={{ width: `${a.pct}%` }} /></div>
        <p className="text-2xs text-muted leading-5">بر اساس مقایسهٔ {noun === 'ویدیو' ? 'زیرنویس' : 'متن'} با کتابخانهٔ تو؛ واژه‌های دستوری پایه موجود حساب شده‌اند. صرف‌ها و اسم‌های خاص ممکن است خطا بدهند.</p>
      </section>}

      <section className={box}>
        <button data-no-ico type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between gap-2 min-h-[36px] text-right">
          <span className="text-xl font-extrabold">{title} <span className="text-sm text-muted font-bold">{a.fresh.length}</span></span>
          <ChevronDown size={20} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {open && <>
        {!!shown.length && <button data-no-ico type="button" onClick={() => setSel(chosen.length ? new Set() : new Set(shown.map(f => f.key)))} className={chip(false)}>{chosen.length ? 'لغو انتخاب' : 'انتخاب همهٔ نمایش‌داده‌ها'}</button>}
        <div className="max-h-72 overflow-y-auto overscroll-contain space-y-1">
          {shown.map(f => (
            <div key={f.key} dir="ltr" data-no-lookup className={`flex gap-2 p-2 rounded-xl text-left ${sel.has(f.key) ? 'bg-primary-soft' : ''}`}>
              <input type="checkbox" aria-label={`انتخاب ${f.word}`} checked={sel.has(f.key)} onChange={() => toggle(f.key)} className="mt-1 shrink-0 accent-current text-primary" />
              <PlayWord id={f.key} hits={hits.get(f.key) || []} playing={playing} onPlay={onPlay} />
              <div className="min-w-0 break-words">
                <button data-no-ico type="button" onClick={() => window.dispatchEvent(new CustomEvent('wb-quick-add', { detail: { de: f.word, art: '', onSaved: () => markVideoAdded([f.key]) } }))} className="text-sm font-bold text-primary underline decoration-dotted underline-offset-4 break-all text-left">{f.word}</button> <span className="text-2xs text-muted whitespace-nowrap">×{f.count}</span><span dir="rtl" className="block text-2xs text-muted">{hits.get(f.key)?.length || 0} جمله</span>
              </div>
              <span dir="rtl" onClick={() => toggle(f.key)} className="flex-1 min-w-0 text-right text-sm leading-6 cursor-pointer">{getFa(f.word) || (faFail ? '—' : '…')}</span>
            </div>
          ))}
          {a.fresh.length > limit && <button data-no-ico type="button" onClick={() => setLimit(limit + 30)} className="w-full py-2 text-xs font-bold text-primary">بیشتر</button>}
        </div>
        {faFail && <button data-no-ico type="button" onClick={() => setFaFail(false)} className="text-xs text-danger font-bold">ترجمهٔ واژه‌ها نرسید؛ دوباره امتحان کن.</button>}
        {!a.fresh.length && <p className="text-xs text-muted">واژهٔ تازه‌ای پیدا نشد.</p>}
        {!!chosen.length && (
          <div className="space-y-3 border-t border-line pt-3">
            <p className="text-sm font-bold">{adding ? `در حال تکمیل… ${done}/${chosen.length}` : `افزودن ${chosen.length} واژه`}</p>
            <QuickAddFields words={wordPool.current} cat={cat} setCat={setCat} newCat={newCat} setNewCat={setNewCat} busy={adding} onAdd={d => void add(d)} />
          </div>
        )}
        {addErr && <p className="text-xs text-danger text-center">{addErr}</p>}
        </>}
      </section>

      {!wordsOnly && <section className={box}>
        <Heading title="آزمون" count={quiz.length} />
        <p className="text-2xs text-muted">{noun === 'ویدیو' ? 'بعد از تماشا' : 'بعد از شنیدن'} خودت را بسنج.</p>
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
      </section>}
    </div>
  );
};
