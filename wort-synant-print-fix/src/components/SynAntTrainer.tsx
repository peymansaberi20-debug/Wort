/**
 * SynAntTrainer.tsx — تمرین «مترادف و متضاد» (بازطراحی کامل).
 * منابع: واژه‌های من (فیلد مترادف/متضاد) + بانک داخلی A1→C1 (کار می‌کند حتی با کتابخانهٔ بدون مترادف/متضاد).
 * قالب‌ها: چهارگزینه‌ای (با «تلهٔ» مخالف: در سؤال مترادف، متضاد هم در گزینه‌هاست)، نوشتاری (با سرنخ و تحمل غلط املایی)، ترکیبی.
 * فیلتر دسته: فهرست آبشاری با تیک چندتایی. جلسه‌های اشتباه‌شده یک‌بار دوباره می‌آیند؛ نتیجهٔ واژه‌های من به مرور فاصله‌دار می‌رود.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Word } from '../types';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { PrintPreview } from './trainerUI';
import { IconBtn } from './IconBtn';
import { bankPrintGroups, buildPool, hintFor, judgeTyped, makeChoices, pickSession, splitList, type PrintRow, type Choices, type Item, type Verdict } from '../utils/synAnt';
import { speak } from '../utils/audio';
import { LevelChips, useLevel } from './LevelChips';

import { EyeOn } from './EyeGlyph';
const card = 'bg-card border border-line rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-primary-solid text-white border-primary' : 'bg-card dark:bg-sunken border-line text-slate-700 dark:text-slate-300'}`;
const toFa = (n: number) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);

type Fmt = 'mix' | 'mc' | 'type';
type Kinds = 'both' | 'syn' | 'ant';
const NONE = '';

const cell: React.CSSProperties = { border: '1px solid #000', padding: '3px 6px', verticalAlign: 'top' };
const PrintTable: React.FC<{ rows: PrintRow[]; kinds: Kinds }> = ({ rows, kinds }) => (
  <table dir="ltr" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 11.5, textAlign: 'left' }}>
    <thead>
      <tr>
        <th style={cell}>Wort</th>
        {kinds !== 'ant' && <th style={cell}>Synonyme</th>}
        {kinds !== 'syn' && <th style={cell}>Antonyme</th>}
        <th style={cell} dir="rtl">معنی</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(r => (
        <tr key={r.word} style={{ breakInside: 'avoid' }}>
          <td style={{ ...cell, fontWeight: 700 }}>{r.word}</td>
          {kinds !== 'ant' && <td style={cell}>{r.syn.join(', ')}</td>}
          {kinds !== 'syn' && <td style={cell}>{r.ant.join(', ')}</td>}
          <td style={cell} dir="rtl">{r.fa}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

interface Props {
  words: Word[];
  /** شناسهٔ واژه‌های تمرین اختصاصی (از کتابخانه)؛ اگر باشد فقط همان‌ها و بدون بانک */
  focusIds?: string[];
  onRecord?: (wordId: string, grade: number) => void;
  onShowToast?: (m: string, e?: boolean) => void;
  onClose?: () => void;
}

export const SynAntTrainer: React.FC<Props> = ({ words, focusIds, onRecord, onShowToast, onClose }) => {
  const focus = useMemo(() => (focusIds && focusIds.length ? new Set(focusIds) : null), [focusIds]);
  const [phase, setPhase] = useState<'setup' | 'quiz' | 'done'>('setup');
  const [kinds, setKinds] = useState<Kinds>('both');
  const [fmt, setFmt] = useState<Fmt>('mix');
  const [count, setCount] = useState(10);
  const [srcLib, setSrcLib] = useState(true);
  const [srcBank, setSrcBank] = useState(true);
  const [catsOpen, setCatsOpen] = useState(false);

  const [level, setLevel] = useLevel('wb_synant_level');
  const lv = focus ? '' : level;

  // دسته‌های دارای واژهٔ مترادف/متضاددار — کاملاً مستقل از «دسته‌های فعال» تنظیمات
  const catCounts = useMemo(() => {
    const m = new Map<string, number>();
    words.forEach(w => { if (splitList(w.syn).length || splitList(w.ant).length) m.set(w.cat || NONE, (m.get(w.cat || NONE) || 0) + 1); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fa'));
  }, [words]);
  const [unchecked, setUnchecked] = useState<Set<string>>(() => new Set());
  const selCats = useMemo(() => (unchecked.size === 0 ? null : new Set(catCounts.map(c => c[0]).filter(c => !unchecked.has(c)))), [unchecked, catCounts]);
  const toggleCat = (c: string) => setUnchecked(prev => { const n = new Set(prev); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  const opts = useMemo(() => ({ lib: srcLib, bank: srcBank && !focus, kinds, cats: selCats, ids: focus, level: lv }), [srcLib, srcBank, focus, kinds, selCats, lv]);
  const pool = useMemo(() => buildPool(words, opts), [words, opts]);
  const allForChoices = useMemo(() => buildPool(words, { lib: true, bank: !focus, kinds: 'both', cats: null, ids: focus }), [words, focus]);
  const libCount = useMemo(() => buildPool(words, { ...opts, bank: false }).length, [words, opts]);
  const bankCount = useMemo(() => (srcBank && !focus ? buildPool([], { lib: false, bank: true, kinds, cats: null, ids: null, level: lv }).length : 0), [srcBank, focus, kinds, lv]);

  // ───────── جلسه ─────────
  const [queue, setQueue] = useState<Item[]>([]);
  const [idx, setIdx] = useState(0);
  const [qMode, setQMode] = useState<'mc' | 'type'>('mc');
  const [choices, setChoices] = useState<Choices | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [note, setNote] = useState('');
  const [hintOn, setHintOn] = useState(false);
  const [faOn, setFaOn] = useState(false);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const [wrong, setWrong] = useState<Item[]>([]);
  const requeued = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  const cur = queue[idx];
  const prepare = (it: Item | undefined, fmtNow: Fmt) => {
    setPicked(null); setTyped(''); setVerdict(null); setNote(''); setHintOn(false); setFaOn(false);
    if (!it) return;
    const m: 'mc' | 'type' = fmtNow === 'mix' ? (Math.random() < 0.5 ? 'mc' : 'type') : fmtNow;
    setQMode(m);
    setChoices(m === 'mc' ? makeChoices(it, allForChoices) : null);
  };
  const start = (items?: Item[]) => {
    const sess = pickSession(items || pool, items ? items.length : count);
    if (!sess.length) return;
    requeued.current = new Set();
    setQueue(sess); setIdx(0); setScore({ ok: 0, bad: 0 }); setWrong([]);
    prepare(sess[0], fmt);
    setPhase('quiz');
  };
  useEffect(() => { if (phase === 'quiz' && qMode === 'type' && verdict === null) inputRef.current?.focus(); }, [phase, qMode, idx, verdict]);

  const finish = (it: Item, v: Verdict, usedHelp: boolean) => {
    setVerdict(v);
    const good = v !== 'bad';
    setScore(s => ({ ok: s.ok + (good ? 1 : 0), bad: s.bad + (good ? 0 : 1) }));
    if (it.wordId && onRecord) onRecord(it.wordId, v === 'ok' ? (usedHelp ? 1 : 2) : v === 'close' ? 1 : 0);
    if (!good) {
      setWrong(w => (w.some(x => x.id === it.id) ? w : [...w, it]));
      if (!requeued.current.has(it.id)) { requeued.current.add(it.id); setQueue(q => [...q, it]); }
    }
  };
  const pickOption = (o: string) => {
    if (!cur || !choices || verdict) return;
    setPicked(o);
    finish(cur, o === choices.correct ? 'ok' : 'bad', faOn);
  };
  const checkTyped = () => {
    if (!cur || verdict || !typed.trim()) return;
    const j = judgeTyped(typed, cur);
    setNote(j.note || '');
    finish(cur, j.verdict, hintOn || faOn);
  };
  const giveUp = () => { if (cur && !verdict) finish(cur, 'bad', true); };
  const next = () => {
    const ni = idx + 1;
    if (ni >= queue.length) { setPhase('done'); return; }
    setIdx(ni); prepare(queue[ni], fmt);
  };
  useEffect(() => {
    if (phase !== 'quiz' || !verdict) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      // اگر دکمه‌ای فوکوس دارد، خودِ Enter روی آن کلیک می‌زند؛ دوباره next نزن (پرش دوبل)
      const t = document.activeElement as HTMLElement | null;
      if (t && (t.tagName === 'BUTTON' || t.tagName === 'INPUT')) return;
      e.preventDefault(); next();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });
  const say = (t: string) => { try { void speak(t); } catch { /* ignore */ } };

  // ───────── چاپ بانک داخلی (دکمه در سربرگ تمرین) ─────────
  const [toolSlot, setToolSlot] = useState<HTMLElement | null>(null);
  // این کامپوننت همیشه (حتی پنهان) در App سوار است، ولی «جای آیکون» (#wb-synant-tools) را ExercisesView
  // فقط وقتی تمرین مترادف/متضاد باز است می‌سازد. جستجوی یک‌باره هنگام mount همیشه null می‌داد؛
  // پس تا وقتی عنصر ظاهر شود (یا عوض شود) DOM را رصد می‌کنیم.
  useEffect(() => {
    const find = () => {
      const el = document.getElementById('wb-synant-tools');
      setToolSlot(prev => (prev === el ? prev : el));
    };
    find();
    const mo = new MutationObserver(find);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  const [printOpen, setPrintOpen] = useState(false);
  const printGroups = useMemo(() => (printOpen ? bankPrintGroups(level, kinds) : []), [printOpen, level, kinds]);
  const printPage = (g: (typeof printGroups)[number]) => ({
    title: `مترادف و متضاد — سطح ${g.level}`,
    meta: `${toFa(g.rows.length)} واژه`,
    content: <PrintTable rows={g.rows} kinds={kinds} />
  });

  // ───────── نمایش ─────────
  // سربرگ (عنوان + ✕ خروج) را فقط ExerciseHeader بیرونیِ ExercisesView نشان می‌دهد؛ اینجا دوباره ساخته نمی‌شود
  const header = null;

  if (phase === 'setup') {
    const catLabel = !selCats ? `همهٔ دسته‌ها (${toFa(catCounts.length)})` : `${toFa(selCats.size)} از ${toFa(catCounts.length)} دسته`;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        {!focus && toolSlot && createPortal(
          <IconBtn onClick={() => (bankPrintGroups(level, kinds).length ? setPrintOpen(true) : onShowToast?.('بانک داخلی برای این سطح واژه‌ای ندارد.', true))} title="چاپ بانک داخلی"><Printer size={18} /></IconBtn>,
          toolSlot
        )}
        {printGroups.length > 0 && (
          <PrintPreview
            open={printOpen}
            onClose={() => setPrintOpen(false)}
            docTitle={`Synonyme und Antonyme ${level || 'A1-C1'}`}
            title={printPage(printGroups[0]).title}
            meta={printPage(printGroups[0]).meta}
            questions={printPage(printGroups[0]).content}
            extraPages={printGroups.slice(1).map(printPage)}
          />
        )}
        <div className={card + ' space-y-4'}>
          {header}
          {focus && <div className="text-xs leading-6 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200">تمرین اختصاصی روی {toFa(focus.size)} واژهٔ انتخاب‌شده (بدون بانک داخلی).</div>}

          {!focus && <LevelChips value={level} onChange={setLevel} />}

          <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">نوع سؤال</div>
            <div className="flex gap-1.5 flex-wrap">{([['both', '🔀 هر دو'], ['syn', '🟰 مترادف'], ['ant', '↔️ متضاد']] as [Kinds, string][]).map(([k, l]) => <button key={k} onClick={() => setKinds(k)} className={chip(kinds === k)}>{l}</button>)}</div></div>

          <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">قالب پاسخ</div>
            <div className="flex gap-1.5 flex-wrap">{([['mix', '🎲 ترکیبی'], ['mc', '🔘 چهارگزینه‌ای'], ['type', '⌨️ نوشتاری']] as [Fmt, string][]).map(([k, l]) => <button key={k} onClick={() => setFmt(k)} className={chip(fmt === k)}>{l}</button>)}</div></div>

          <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">تعداد سؤال</div>
            <div className="flex gap-1.5">{[10, 20, 30].map(n => <button key={n} onClick={() => setCount(n)} className={chip(count === n)}>{toFa(n)}</button>)}</div></div>

          <div className="space-y-2"><div className="text-2xs font-bold text-muted">منبع سؤال‌ها</div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={srcLib} onChange={e => setSrcLib(e.target.checked)} /> <span>📚 واژه‌های من (فیلد مترادف/متضاد)</span><span className="mr-auto text-2xs text-muted">{toFa(libCount)} سؤال</span></label>
            {!focus && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={srcBank} onChange={e => setSrcBank(e.target.checked)} /> <span>🏦 بانک داخلی A1→C1</span><span className="mr-auto text-2xs text-muted">{toFa(bankCount)} سؤال</span></label>}
          </div>

          {srcLib && catCounts.length > 0 && (
            <div className="space-y-1.5">
              <button onClick={() => setCatsOpen(o => !o)} className="w-full flex items-center justify-between rounded-xl border border-line bg-slate-50 dark:bg-sunken px-3 py-2.5 text-sm font-bold" aria-expanded={catsOpen}>
                <span>🗂️ دسته‌ها: {catLabel}</span><span className={`transition ${catsOpen ? 'rotate-180' : ''}`}>▾</span>
              </button>
              {catsOpen && (
                <div className="rounded-xl border border-line p-2 space-y-1 max-h-60 overflow-y-auto">
                  <div className="flex gap-2 pb-1 text-xs font-bold">
                    <button onClick={() => setUnchecked(new Set())} className="text-primary">انتخاب همه</button>
                    <button onClick={() => setUnchecked(new Set(catCounts.map(c => c[0])))} className="text-primary">هیچ‌کدام</button>
                  </div>
                  {catCounts.map(([c, n]) => (
                    <label key={c || 'none'} className="flex items-center gap-2 py-1 text-sm cursor-pointer">
                      <input type="checkbox" checked={!unchecked.has(c)} onChange={() => toggleCat(c)} />
                      <span className="truncate">{c || 'بدون دسته'}</span><span className="mr-auto text-2xs text-muted">{toFa(n)}</span>
                    </label>
                  ))}
                  <div className="text-2xs text-muted pt-1">فیلتر دسته فقط روی «واژه‌های من» اثر دارد.</div>
                </div>
              )}
            </div>
          )}
          {srcLib && catCounts.length === 0 && !focus && <div className="text-2xs leading-5 text-muted">هنوز واژه‌ای با فیلد مترادف/متضاد نداری؛ بانک داخلی کار را راه می‌اندازد.</div>}

          <button onClick={() => start()} disabled={pool.length === 0} className="w-full py-3 rounded-xl bg-primary-solid disabled:opacity-40 text-white text-sm font-bold shadow-md">
            {pool.length === 0 ? 'هیچ سؤالی با این تنظیمات نیست' : `شروع (${toFa(Math.min(count, pool.length))} سؤال از ${toFa(pool.length)})`}
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    const total = score.ok + score.bad;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        <div className={card + ' space-y-4'}>
          {header}
          <div className="text-center space-y-1"><div className="text-4xl">{score.bad === 0 ? '🏆' : '🎉'}</div>
            <div className="font-extrabold">{toFa(score.ok)} درست از {toFa(total)} پاسخ</div></div>
          {wrong.length > 0 && (
            <div className="space-y-1.5"><div className="text-xs font-bold">برای مرور:</div>
              {wrong.map(w => (
                <div key={w.id} className="flex items-center justify-between gap-2 text-sm rounded-xl bg-rose-50 dark:bg-rose-950/30 px-3 py-2" dir="ltr">
                  <span className="font-bold">{w.prompt} <span className="text-2xs font-normal">{w.kind === 'ant' ? '↔️' : '🟰'}</span></span>
                  <span className="text-right">{w.answers.slice(0, 3).join(', ')}</span>
                </div>
              ))}
            </div>
          )}
          {wrong.length > 0 && <button onClick={() => start(wrong)} className="w-full py-2.5 rounded-xl border border-primary text-primary text-sm font-bold">🎯 تمرین دوبارهٔ اشتباه‌ها ({toFa(wrong.length)})</button>}
          <div className="flex gap-2"><button onClick={() => start()} className="flex-1 py-2.5 rounded-xl bg-primary-solid text-white text-sm font-bold">دوباره با همین تنظیمات</button><button onClick={() => setPhase('setup')} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">تنظیمات</button></div>
        </div>
      </div>
    );
  }

  if (!cur) return null;
  const isAnt = cur.kind === 'ant';
  const pct = Math.round((idx / queue.length) * 100);
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
      <div className={card + ' space-y-4'}>
        {header}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-2xs font-bold text-muted"><span dir="ltr">{idx + 1} / {queue.length}</span><span>✅ {toFa(score.ok)} · ❌ {toFa(score.bad)}</span></div>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-primary-solid" style={{ width: `${pct}%` }} /></div>
        </div>

        <div className="text-center space-y-2">
          {cur.lvl && <span className="inline-block ml-1 px-2 py-0.5 rounded-full text-xs font-bold border border-line text-muted">{cur.lvl}</span>}
          <span className={`inline-block px-3 py-0.5 rounded-full text-xs font-bold ${isAnt ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'}`}>{isAnt ? '↔️ متضاد (واژهٔ مخالف)' : '🟰 مترادف (واژهٔ هم‌معنی)'}</span>
          <div className="flex items-center justify-center gap-2">
            <span className="text-2xl md:text-3xl font-extrabold" dir="ltr">{cur.prompt}</span>
            <button onClick={() => say(cur.prompt)} aria-label="پخش" className="w-9 h-9 rounded-full bg-primary-solid text-white text-sm">🔊</button>
          </div>
          {cur.promptFa && (faOn || verdict ? <div className="text-sm font-semibold text-primary">{cur.promptFa}</div> : <button onClick={() => setFaOn(true)} className="text-xs font-bold text-muted underline"><EyeOn /> نمایش معنی</button>)}
        </div>

        {qMode === 'mc' && choices && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="ltr">
            {choices.options.map(o => {
              const isCorrect = o === choices.correct;
              const state = verdict ? (isCorrect ? 'ok' : o === picked ? 'bad' : 'idle') : 'idle';
              return (
                <button key={o} onClick={() => pickOption(o)} disabled={!!verdict}
                  className={`rounded-xl border px-3 py-3 text-base font-bold text-left transition ${state === 'ok' ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-400 text-emerald-800 dark:text-emerald-300' : state === 'bad' ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-400 text-rose-800 dark:text-rose-300' : 'bg-slate-50 dark:bg-sunken border-line hover:border-primary'}`}>
                  {o}
                </button>
              );
            })}
          </div>
        )}

        {qMode === 'type' && (
          <div className="space-y-2">
            <input ref={inputRef} value={typed} disabled={!!verdict} onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !verdict) { e.preventDefault(); e.stopPropagation(); checkTyped(); } }}
              placeholder={hintOn ? hintFor(cur) : isAnt ? 'متضاد را بنویس…' : 'مترادف را بنویس…'} autoCapitalize="off" autoCorrect="off" spellCheck={false} dir="ltr"
              className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-3 text-lg text-center font-bold" />
            {!verdict && (
              <div className="flex gap-2">
                <button onClick={() => setHintOn(true)} disabled={hintOn} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold disabled:opacity-40">💡 سرنخ</button>
                <button onClick={giveUp} className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">نمی‌دانم</button>
                <button onClick={checkTyped} disabled={!typed.trim()} className="flex-1 py-2.5 rounded-xl bg-primary-solid disabled:opacity-40 text-white text-sm font-bold">بررسی</button>
              </div>
            )}
          </div>
        )}

        {verdict && (
          <div className="space-y-2">
            <div className={`p-3 rounded-xl text-sm ${verdict === 'ok' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300' : verdict === 'close' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300'}`}>
              <div className="font-extrabold">{verdict === 'ok' ? '✅ درست' : verdict === 'close' ? `🟡 تقریباً درست${note ? ` (${note})` : ''}` : '❌ اشتباه'}</div>
              <div className="mt-1.5 text-slate-900 dark:text-slate-100 leading-7" dir="ltr">
                <span className="text-xs font-bold text-muted">{isAnt ? 'متضاد: ' : 'مترادف: '}</span>
                <span className="font-bold">{cur.answers.join(' · ')}</span>
                <button onClick={() => say(cur.answers[0])} aria-label="پخش پاسخ" className="ml-2 text-sm">🔊</button>
              </div>
              {cur.answersFa && <div className="text-xs mt-0.5 text-muted">{cur.answersFa}</div>}
            </div>
            <button onClick={next} className="w-full py-2.5 rounded-xl bg-primary-solid text-white text-sm font-bold">{idx + 1 >= queue.length ? 'پایان' : 'بعدی ▶'}</button>
          </div>
        )}
      </div>
    </div>
  );
};
