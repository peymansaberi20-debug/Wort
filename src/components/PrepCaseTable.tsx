import React, { useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PREP_CASES, PREP_MNEMONICS, PrepEntry, PrepKase, kaseName } from '../data/prepCases';
import { LEVELS, VP } from '../data/verbPrep';
import { speak } from '../utils/audio';
import { toFa } from './trainerUI';
import { VerbPhrase } from './VerbPhrase';

/**
 * تب آموزشی «جدول حروف اضافه و حالت‌ها» زیر دستهٔ حروف اضافه (کنار «یادگیری فعل‌ها»).
 * همان جدول داخلی (data/prepCases.ts) که علامت +A/+D/+G را در واژگان کنار حروف اضافه می‌گذارد
 * اینجا به‌صورت آموزشی نمایش داده می‌شود: فیلتر حالت و سطح، جستجوی آلمانی/فارسی، مثال، و حالت خودآزمایی با چشم.
 * رنگ‌ها همان کلاس‌های موجود .vp-case-a/d/g و چیپ‌های حالت در «یادگیری فعل‌ها» هستند.
 */

const kCol = (k: string) =>
  k === 'A' ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
  : k === 'D' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
  : k === 'G' ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
  : 'bg-primary-100 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300';

type KFilter = 'all' | PrepKase;

const FILTERS: { id: KFilter; label: string; icon: string }[] = [
  { id: 'all', label: 'همه', icon: '📚' },
  { id: 'A', label: 'Akkusativ', icon: '🟠' },
  { id: 'D', label: 'Dativ', icon: '🟢' },
  { id: 'G', label: 'Genitiv', icon: '🔵' },
  { id: 'A/D', label: 'A / D', icon: '↔️' },
];

const toVP = (e: PrepEntry): VP => ({ id: `${e.prep}|prep`, verb: e.prep, prep: '', kase: e.kase, fa: e.fa, ex: e.ex });

export const PrepCaseTable: React.FC = () => {
  const [kf, setKf] = useState<KFilter>('all');
  const [lvl, setLvl] = useState('');
  const [search, setSearch] = useState('');
  const [hideCase, setHideCase] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: PREP_CASES.length, A: 0, D: 0, G: 0, 'A/D': 0 };
    for (const e of PREP_CASES) c[e.kase]++;
    return c;
  }, []);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PREP_CASES
      .filter(e => kf === 'all' || e.kase === kf)
      .filter(e => !lvl || e.lvl === lvl)
      .filter(e => !q || e.prep.includes(q) || e.fa.includes(search.trim()) || e.ex.toLowerCase().includes(q))
      .slice()
      .sort((a, b) => a.prep.localeCompare(b.prep, 'de'));
  }, [kf, lvl, search]);

  const mnemo = kf === 'all' ? null : PREP_MNEMONICS.find(m => m.kase === kf) || null;

  const toggleReveal = (p: string) =>
    setRevealed(prev => { const n = new Set(prev); if (n.has(p)) n.delete(p); else n.add(p); return n; });

  const chipBase = 'px-3 py-1.5 rounded-full text-xs font-bold border';
  const chipOn = 'bg-primary-solid text-white border-primary';
  const chipOff = 'bg-card dark:bg-card border-line dark:border-line';

  return (
    <div className="space-y-3 text-right max-w-3xl mx-auto">
      {/* راهنمای کوتاه: علامت در واژگان چطور دیده می‌شود */}
      <div className="bg-card border border-line rounded-2xl p-3 text-xs leading-6">
        <b className="block text-sm mb-1">📐 حرف اضافه + حالت دستوری</b>
        هر حرف اضافه‌ای که در کتابخانه‌ات داری، در واژگان، پروفایل و فلش‌کارت مثل فعل‌ها علامت حالت می‌گیرد:{' '}
        <span dir="ltr" className="inline-flex gap-3 font-sans align-middle">
          <VerbPhrase vp={toVP(PREP_CASES.find(e => e.prep === 'für')!)} className="text-base" />
          <VerbPhrase vp={toVP(PREP_CASES.find(e => e.prep === 'mit')!)} className="text-base" />
          <VerbPhrase vp={toVP(PREP_CASES.find(e => e.prep === 'während')!)} className="text-base" />
          <VerbPhrase vp={toVP(PREP_CASES.find(e => e.prep === 'an')!)} className="text-base" />
        </span>
      </div>

      {/* فیلتر حالت */}
      <div className="grid grid-cols-5 gap-1.5">
        {FILTERS.map(f => (
          <button
            key={f.id}
            onClick={() => setKf(f.id)}
            className={`py-2 px-1 rounded-xl text-2xs font-bold border transition flex flex-col items-center gap-0.5 ${kf === f.id ? 'bg-primary-solid text-white border-transparent shadow-sm' : 'bg-card dark:bg-card border-line text-muted dark:text-muted'}`}
          >
            <span className="text-base leading-none">{f.icon}</span>
            <span dir="ltr" className="font-sans">{f.label}</span>
            <span className={`text-2xs font-extrabold px-1.5 py-0.5 rounded-full ${kf === f.id ? 'bg-card/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-muted dark:text-muted'}`}>{toFa(counts[f.id])}</span>
          </button>
        ))}
      </div>

      {/* نکتهٔ یادسپاری برای حالت انتخاب‌شده */}
      {mnemo && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 rounded-2xl p-3 text-xs leading-6">
          <b className="block text-sm mb-0.5" dir="ltr">{mnemo.title}</b>
          <div dir="ltr" className="font-sans text-left">{mnemo.list}</div>
          <div className="mt-1">🎯 {mnemo.tip}</div>
        </div>
      )}

      {/* جستجو */}
      <div className="relative">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="🔍 جستجو: حرف اضافهٔ آلمانی یا معنی فارسی …"
          className="w-full bg-card border-2 border-line rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-primary"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold">✕</button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-bold text-muted">سطح:</span>
        {['', ...LEVELS].map(l => (
          <button key={l || 'all'} onClick={() => setLvl(l)} className={`${chipBase} ${lvl === l ? chipOn : chipOff}`}>{l || 'همه'}</button>
        ))}
      </div>

      {/* خودآزمایی */}
      <button
        onClick={() => { setHideCase(v => !v); setRevealed(new Set()); }}
        className={`w-full py-2.5 rounded-xl border-2 text-sm font-bold transition ${hideCase ? 'border-primary bg-primary/10 text-primary' : 'border-dashed border-primary/50 text-primary'}`}
      >
        {hideCase ? '👁 نمایش دوبارهٔ حالت‌ها' : '🙈 خودآزمایی: حالت‌ها را بپوشان و حدس بزن'}
      </button>

      <div className="bg-card border border-line rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between">
          <b className="text-base">حروف اضافه <span className="text-xs font-normal text-muted">({toFa(list.length)})</span></b>
          <span className="text-2xs text-muted">مرتب بر اساس الفبای آلمانی</span>
        </div>
        {list.length === 0 && <div className="text-sm text-muted py-3 text-center">حرف اضافه‌ای با این فیلتر/جستجو پیدا نشد.</div>}
        {list.map(e => {
          const shown = !hideCase || revealed.has(e.prep);
          const dual = e.kase === 'A/D';
          return (
            <div key={e.prep} className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div dir="ltr" className="text-left">
                  {shown
                    ? <VerbPhrase vp={toVP(e)} className="text-lg" />
                    : <span dir="ltr" className="font-sans"><b className="font-extrabold text-lg">{e.prep}</b> <span className="text-slate-400 text-xs font-bold">+ ؟</span></span>}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap justify-end flex-shrink-0">
                  {shown && <span dir="ltr" className={`text-2xs font-bold px-2 py-0.5 rounded-full font-sans ${kCol(e.kase)}`}>{kaseName(e.kase)}</span>}
                  <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-primary-100 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300">{e.lvl}</span>
                  {hideCase && (
                    <button onClick={() => toggleReveal(e.prep)} title={shown ? 'پنهان‌کردن' : 'نمایش حالت'} aria-label={shown ? 'پنهان‌کردن' : 'نمایش حالت'} className="w-7 h-7 rounded-lg border border-line bg-slate-50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 transition">
                      {shown ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  )}
                  <button onClick={() => speak(e.ex)} className="text-base" aria-label="پخش">🔊</button>
                </div>
              </div>
              <div className="text-sm text-right">{e.fa}</div>
              {shown && (
                <>
                  <div dir="ltr" className="text-sm leading-7 text-left">
                    {dual && <span className="vp-case-a text-2xs font-bold mr-1.5">A · Wohin?</span>}
                    {e.ex}
                    <div dir="rtl" className="text-xs text-muted text-right leading-6">{e.exFa}</div>
                  </div>
                  {dual && e.ex2 && (
                    <div dir="ltr" className="text-sm leading-7 text-left">
                      <span className="vp-case-d text-2xs font-bold mr-1.5">D · Wo?</span>
                      {e.ex2}
                      <div dir="rtl" className="text-xs text-muted text-right leading-6">{e.ex2Fa}</div>
                    </div>
                  )}
                  {e.note && <div className="text-2xs text-muted text-right leading-5">💡 {e.note}</div>}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PrepCaseTable;
