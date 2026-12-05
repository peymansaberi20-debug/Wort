/**
 * WordFamilyTrainer.tsx — تمرین «خانوادهٔ واژگان» (نسخهٔ «یکی داده، دو تا بنویس»).
 *
 * منطق: سرشاخه دیگر نشان داده نمی‌شود. در هر سؤال به‌صورت تصادفی یکی از سه نقش (فعل / صفت / اسم)
 * «داده‌شده» است (آلمانی + فارسی، بالای صفحه) و کاربر معادل آلمانی اعضای دو نقش دیگر را از روی معنی فارسی می‌نویسد.
 * سرشاخهٔ خانواده (فعل مصدر ساده) در نقش «فعل» حساب می‌شود و می‌تواند داده‌شده یا پرسیده‌شده باشد.
 * بعد از بررسی پاسخ، «درخت خانوادهٔ واژگان» (سرشاخه ← فعل‌ها / صفت‌ها / اسم‌ها) نمایش داده می‌شود.
 *
 * اعضایی که معنی فارسی ندارند نه داده می‌شوند و نه پرسیده می‌شوند (فقط در درخت می‌آیند).
 * فیلتر دسته: فقط روی اعضای «پرسیده‌شده» اثر دارد؛ عضو داده‌شده از هر دسته‌ای می‌تواند باشد.
 * نتیجهٔ هر عضو پرسیده‌شده که واژهٔ واقعیِ کتابخانه باشد در مرور فاصله‌دار ثبت می‌شود (ghost ثبت نمی‌شود).
 *
 * اندازهٔ فونت و ثانیه‌شمار: هم‌سبک بقیهٔ تمرین‌ها (واژهٔ داده‌شده text-2xl، ورودی/تصحیح text-lg، فارسی text-base/sm؛ ثانیه‌شمار با settings.timers.word_family).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings, Word } from '../types';
import { buildWordFamilies, type FamilyMember, type WordFamily } from '../utils/wordFamily';
import { judgeTyped, type Verdict } from '../utils/synAnt';
import { fullWord, getTimerCfg } from '../utils/storage';
import { IconBtn } from './IconBtn';
import { X, HelpCircle, Timer as TimerIcon } from 'lucide-react';
import { stripHeadAnnotation } from '../data/verbPrep';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a] text-slate-700 dark:text-slate-300'}`;
const toFa = (n: number) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const NONE = '';
/** حداکثر تعداد جای‌خالی برای هر نقشِ پرسیده‌شده */
const MAX_PER_ROLE = 2;

type RoleKey = 'verb' | 'adj' | 'noun';
const ROLES: RoleKey[] = ['verb', 'adj', 'noun'];

const shuffle = <T,>(a: T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

const ROLE_META: Record<RoleKey, { label: string; box: string; head: string }> = {
  verb: { label: 'فعل (Verb)', box: 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-900', head: 'text-blue-700 dark:text-blue-300' },
  adj: { label: 'صفت (Adjektiv)', box: 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900', head: 'text-emerald-700 dark:text-emerald-300' },
  noun: { label: 'اسم (Nomen)', box: 'bg-purple-50/50 dark:bg-purple-950/20 border-purple-200/60 dark:border-purple-900', head: 'text-purple-700 dark:text-purple-300' }
};

/** سرشاخه در نقش «فعل» حساب می‌شود */
const roleOf = (m: FamilyMember): RoleKey => (m.role === 'head' ? 'verb' : m.role);

/** پاسخ‌های قابل‌قبول یک عضو: با/بی پرانتز، با/بی sich و placeholderها، و (برای اسم) با آرتیکل */
const answersFor = (m: FamilyMember, fam: WordFamily): string[] => {
  const raw = (m.word.de || '').trim();
  const out = new Set<string>();
  const add = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); if (t) out.add(t); };
  let bare = raw;
  try { bare = stripHeadAnnotation(raw) || raw; } catch { bare = raw; }
  const noParen = bare.replace(/\s*[（(][^)）]*[)）]?\s*/g, ' ');
  const noLead = noParen.replace(/^(?:sich|etw\.?|etwas|jdn\.?|jmdn\.?|jdm\.?|jmdm\.?)\s+/i, '');
  [raw, bare, noParen, noLead].forEach(add);
  if (m.role === 'head') add(fam.head);
  if (m.role === 'noun' && m.word.art) {
    const base = noLead || raw;
    add(`${m.word.art} ${base}`);
  }
  return Array.from(out);
};

/** شکل آلمانیِ نمایشی (برای نشان‌دادن جواب درست / واژهٔ داده‌شده) */
const shownAnswer = (m: FamilyMember, fam: WordFamily): string =>
  m.role === 'head' ? (fam.head || (m.word.de || '').trim())
    : m.role === 'noun' ? fullWord(m.word)
      : (m.word.de || '').trim();

const faOf = (m: FamilyMember, fam: WordFamily): string =>
  (m.fa || m.word.fa || (m.role === 'head' ? fam.headFa : '') || '').trim();

/** عضوی که هم متن آلمانی و هم معنی فارسی دارد (قابل‌دادن یا قابل‌پرسیدن) */
const hasText = (m: FamilyMember, fam: WordFamily) => !!faOf(m, fam) && !!(m.word.de || '').trim();

interface Slot {
  key: string;
  member: FamilyMember;
  answers: string[];
  fa: string;
}
interface Question {
  fam: WordFamily;
  givenRole: RoleKey;
  given: FamilyMember;
  slots: Slot[];
}
interface Result { verdict: Verdict; note?: string }
interface Missed { head: string; fa: string; answer: string; typed: string }

const memberKey = (m: FamilyMember) => `${m.role}:${m.word.id}`;

interface Props {
  words: Word[];
  onRecord?: (word: Word, grade: number) => void;
  onShowToast?: (m: string, e?: boolean) => void;
  onClose?: () => void;
  onOpenHelp?: () => void;
  /** تنظیمات برنامه (برای ثانیه‌شمار هر تمرین، مثل بقیهٔ تمرین‌ها) */
  settings?: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
}

export const WordFamilyTrainer: React.FC<Props> = ({ words, onRecord, onShowToast, onClose, onOpenHelp, settings, onUpdateSettings }) => {
  const [phase, setPhase] = useState<'setup' | 'quiz' | 'done'>('setup');
  const [count, setCount] = useState(10);
  const [catsOpen, setCatsOpen] = useState(false);
  const [unchecked, setUnchecked] = useState<Set<string>>(() => new Set());

  // ثانیه‌شمار: مثل بقیهٔ تمرین‌ها (تنظیم ذخیره‌شده در settings.timers با کلید word_family)
  const timerCfg = getTimerCfg(settings, 'word_family');
  const [timerPopupOpen, setTimerPopupOpen] = useState(false);
  const [timerSecDraft, setTimerSecDraft] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const pausedRef = useRef(false);
  pausedRef.current = timerPopupOpen;
  const setTimerCfg = (cfg: { on: boolean; sec: number }) =>
    onUpdateSettings?.({ timers: { ...(settings?.timers || {}), word_family: cfg } } as Partial<AppSettings>);
  // معنی فارسیِ واژهٔ داده‌شده فقط با زدن روی «نمایش معنی» دیده می‌شود
  const [faShown, setFaShown] = useState(false);

  const families = useMemo(() => buildWordFamilies(words), [words]);

  const catOf = (m: FamilyMember) => m.word.cat || NONE;

  // دسته‌هایی که حداقل یک عضو قابل‌پرسش دارند — مستقل از «دسته‌های فعال» تنظیمات
  const catCounts = useMemo(() => {
    const map = new Map<string, number>();
    families.forEach(f => {
      const seen = new Set<string>();
      f.members.forEach(m => { if (hasText(m, f)) seen.add(catOf(m)); });
      seen.forEach(c => map.set(c, (map.get(c) || 0) + 1));
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fa'));
  }, [families]);

  const selCats = useMemo(
    () => (unchecked.size === 0 ? null : new Set(catCounts.map(c => c[0]).filter(c => !unchecked.has(c)))),
    [unchecked, catCounts]
  );
  const toggleCat = (c: string) => setUnchecked(prev => { const n = new Set(prev); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  const passCat = (m: FamilyMember) => !selCats || selCats.has(catOf(m));

  /** اعضای قابل‌استفادهٔ هر خانواده به تفکیک نقش */
  const groupFam = (fam: WordFamily): Record<RoleKey, FamilyMember[]> => {
    const g: Record<RoleKey, FamilyMember[]> = { verb: [], adj: [], noun: [] };
    fam.members.filter(m => hasText(m, fam)).forEach(m => g[roleOf(m)].push(m));
    return g;
  };
  /** نقش‌هایی که می‌توانند «داده‌شده» باشند: خودش عضو دارد و دست‌کم یک نقش دیگر عضوِ قابل‌پرسش (با فیلتر دسته) دارد */
  const validGivenRoles = (g: Record<RoleKey, FamilyMember[]>): RoleKey[] =>
    ROLES.filter(r => g[r].length > 0 && ROLES.some(o => o !== r && g[o].some(passCat)));

  const buildQuestion = (fam: WordFamily): Question | null => {
    const g = groupFam(fam);
    const opts = validGivenRoles(g);
    if (opts.length === 0) return null;
    const givenRole = shuffle(opts)[0];
    const given = shuffle(g[givenRole])[0];
    const slots: Slot[] = [];
    ROLES.filter(r => r !== givenRole).forEach(r => {
      shuffle(g[r].filter(passCat)).slice(0, MAX_PER_ROLE).forEach(m => {
        slots.push({ key: memberKey(m), member: m, answers: answersFor(m, fam), fa: faOf(m, fam) });
      });
    });
    if (slots.length === 0) return null;
    return { fam, givenRole, given, slots };
  };

  const pool = useMemo(
    () => families.filter(f => validGivenRoles(groupFam(f)).length > 0),
    [families, selCats]
  );

  // ───────── جلسه ─────────
  const [queue, setQueue] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result> | null>(null);
  const [hintOn, setHintOn] = useState(false);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const [missed, setMissed] = useState<Missed[]>([]);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const cur = queue[idx];

  const start = () => {
    const picked: Question[] = [];
    for (const f of shuffle(pool)) {
      if (picked.length >= count) break;
      const q = buildQuestion(f);
      if (q) picked.push(q);
    }
    if (picked.length === 0) { onShowToast?.('با این تنظیمات هیچ سؤالی نیست.', true); return; }
    setQueue(picked);
    setIdx(0);
    setInputs({});
    setResults(null);
    setHintOn(false);
    setScore({ ok: 0, bad: 0 });
    setMissed([]);
    setFaShown(false);
    setPhase('quiz');
  };

  const check = () => {
    if (!cur || results) return;
    const res: Record<string, Result> = {};
    let ok = 0;
    let bad = 0;
    const newMissed: Missed[] = [];
    const givenDe = shownAnswer(cur.given, cur.fam);
    cur.slots.forEach(s => {
      const typed = (inputs[s.key] || '').trim();
      const j = typed ? judgeTyped(typed, { answers: s.answers } as any) : { verdict: 'bad' as Verdict, note: undefined };
      res[s.key] = { verdict: j.verdict, note: (j as any).note };
      if (j.verdict === 'ok' || j.verdict === 'close') ok++; else { bad++; newMissed.push({ head: givenDe, fa: s.fa, answer: shownAnswer(s.member, cur.fam), typed }); }
      // ثبت فقط برای واژهٔ واقعی کتابخانه؛ ۲ = درست بدون سرنخ، ۱ = درست با سرنخ/غلط املایی جزئی، ۰ = غلط
      if (!s.member.isGhost) {
        const grade = j.verdict === 'ok' ? (hintOn ? 1 : 2) : j.verdict === 'close' ? 1 : 0;
        onRecord?.(s.member.word, grade);
      }
    });
    setResults(res);
    setScore(p => ({ ok: p.ok + ok, bad: p.bad + bad }));
    if (newMissed.length) setMissed(p => [...p, ...newMissed]);
  };

  const next = () => {
    if (idx + 1 >= queue.length) { setPhase('done'); return; }
    setIdx(idx + 1);
    setInputs({});
    setResults(null);
    setHintOn(false);
    setFaShown(false);
  };

  const focusNext = (key: string) => {
    if (!cur) return;
    const i = cur.slots.findIndex(s => s.key === key);
    const nxt = cur.slots[i + 1];
    if (nxt) inputRefs.current[nxt.key]?.focus();
    else check();
  };

  // ثانیه‌شمار معکوس برای هر خانواده (مثل بقیهٔ تمرین‌ها)؛ با صفر شدن، پاسخ‌های نوشته‌شده بررسی می‌شوند (خالی = اشتباه)
  const checkRef = useRef(check);
  checkRef.current = check;
  useEffect(() => {
    if (phase !== 'quiz' || results || !timerCfg.on || timerCfg.sec <= 0) { setLeft(null); return; }
    let t = timerCfg.sec;
    setLeft(t);
    const id = window.setInterval(() => {
      if (pausedRef.current) return;
      t -= 1;
      setLeft(t);
      if (t <= 0) { window.clearInterval(id); checkRef.current(); }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, idx, !!results, timerCfg.on, timerCfg.sec]);

  const header = (
    <>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-extrabold text-base"><span>🔄</span><span>خانوادهٔ واژگان</span></div>
        <div className="flex items-center gap-2">
          {onClose && <IconBtn onClick={onClose} title="خروج از تمرین"><X size={18} className="text-red-500" /></IconBtn>}
          {onOpenHelp && <IconBtn onClick={onOpenHelp} title="راهنمای این تمرین"><HelpCircle size={18} className="text-[#1f5fbf]" /></IconBtn>}
          <span className="relative">
            <IconBtn onClick={() => { setTimerSecDraft(null); setTimerPopupOpen(true); }} title="تایمر این تمرین" active={timerCfg.on}><TimerIcon size={18} className={timerCfg.on ? 'text-orange-500' : 'text-slate-500'} /></IconBtn>
            {timerCfg.on && <span className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-red-500" />}
          </span>
        </div>
      </div>
      {timerPopupOpen && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4" onClick={() => setTimerPopupOpen(false)}>
          <div className="w-full max-w-sm bg-white dark:bg-[#1b2029] rounded-2xl border border-[#dde1ea] dark:border-[#333b4a] p-5 space-y-4 text-right shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">⏱ تایمر «خانوادهٔ واژگان»</h3>
              <button onClick={() => setTimerPopupOpen(false)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 font-bold" aria-label="بستن">✕</button>
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer text-sm font-semibold select-none">
              <input
                type="checkbox"
                checked={timerCfg.on}
                onChange={e => { const d = parseInt(timerSecDraft ?? '', 10); const sec = Number.isNaN(d) ? timerCfg.sec : Math.max(3, Math.min(600, d)); setTimerSecDraft(null); setTimerCfg({ on: e.target.checked, sec }); }}
                className="w-4 h-4 accent-[#1f5fbf]"
              />
              <span>تایمر شمارش معکوس فعال باشد</span>
            </label>
            <div>
              <label className="block text-sm font-bold mb-1.5">مدت زمان هر سؤال (ثانیه)</label>
              <input
                type="number"
                min={3}
                max={600}
                value={timerSecDraft ?? String(timerCfg.sec)}
                onChange={e => setTimerSecDraft(e.target.value.replace(/\D/g, ''))}
                onBlur={() => { const n = parseInt(timerSecDraft ?? '', 10); if (Number.isNaN(n)) setTimerSecDraft(null); else setTimerCfg({ on: timerCfg.on, sec: Math.max(3, Math.min(600, n)) }); }}
                className="w-full bg-slate-50 dark:bg-[#141923] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-center font-bold text-base outline-none"
              />
              <div className="flex gap-2 mt-2">
                {[10, 20, 30, 60].map(v => (
                  <button key={v} onClick={() => { setTimerSecDraft(null); setTimerCfg({ on: true, sec: v }); }} className="flex-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm font-bold">{v}s</button>
                ))}
              </div>
            </div>
            <p className="text-sm leading-6 text-[#5d6676] dark:text-[#a3adbd]">
              وقتی زمان تمام شود، پاسخ‌هایی که نوشته‌اید بررسی می‌شود (جای خالی، اشتباه حساب می‌شود). این تنظیم فقط برای همین تمرین است و ذخیره می‌ماند.
            </p>
          </div>
        </div>
      )}
    </>
  );

  // ───────── تنظیمات ─────────
  if (phase === 'setup') {
    const catLabel = !selCats ? `همه (${toFa(catCounts.length)})` : selCats.size === 0 ? 'هیچ‌کدام' : `${toFa(selCats.size)} از ${toFa(catCounts.length)}`;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        <div className={card + ' space-y-4'}>
          {header}
          <p className="text-xs leading-6 text-[#5d6676] dark:text-[#a3adbd]">
            در هر سؤال یکی از سه نقش (فعل، صفت، اسم) به‌صورت تصادفی داده می‌شود و باید معادل آلمانی اعضای دو نقش دیگرِ هم‌خانواده را از روی معنی فارسی‌شان بنویسید. بعد از پاسخ، درخت خانوادهٔ واژگان نمایش داده می‌شود.
          </p>

          <div className="space-y-1.5"><div className="text-[11px] font-bold text-[#5d6676] dark:text-[#a3adbd]">تعداد خانواده در هر جلسه</div>
            <div className="flex gap-1.5">{[5, 10, 20].map(n => <button key={n} onClick={() => setCount(n)} className={chip(count === n)}>{toFa(n)}</button>)}</div></div>

          {catCounts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#5d6676] dark:text-[#a3adbd]">فیلتر دسته</div>
              <button onClick={() => setCatsOpen(o => !o)} className="w-full flex items-center justify-between rounded-xl border border-[#dde1ea] dark:border-[#333b4a] bg-slate-50 dark:bg-[#141923] px-3 py-2.5 text-sm font-bold" aria-expanded={catsOpen}>
                <span>🗂️ دسته‌ها: {catLabel}</span><span className={`transition ${catsOpen ? 'rotate-180' : ''}`}>▾</span>
              </button>
              {catsOpen && (
                <div className="rounded-xl border border-[#dde1ea] dark:border-[#333b4a] p-2 space-y-1 max-h-60 overflow-y-auto">
                  <div className="flex gap-2 pb-1 text-xs font-bold">
                    <button onClick={() => setUnchecked(new Set())} className="text-[#1f5fbf]">انتخاب همه</button>
                    <button onClick={() => setUnchecked(new Set(catCounts.map(c => c[0])))} className="text-[#1f5fbf]">هیچ‌کدام</button>
                  </div>
                  {catCounts.map(([c, n]) => (
                    <label key={c || 'none'} className="flex items-center gap-2 py-1 text-sm cursor-pointer">
                      <input type="checkbox" checked={!unchecked.has(c)} onChange={() => toggleCat(c)} />
                      <span className="truncate">{c || 'بدون دسته'}</span><span className="mr-auto text-[11px] text-[#5d6676]">{toFa(n)} خانواده</span>
                    </label>
                  ))}
                  <div className="text-[10px] text-[#5d6676] pt-1">فقط اعضایی که در دستهٔ انتخاب‌شده‌اند پرسیده می‌شوند؛ واژهٔ داده‌شده می‌تواند از هر دسته‌ای باشد.</div>
                </div>
              )}
            </div>
          )}

          {families.length === 0 && (
            <div className="text-[11px] leading-5 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200">
              هنوز هیچ خانوادهٔ واژگانی ساخته نشده است. این تمرین از خط «خانواده واژگانی: اسم: … | فعل مرتبط: … | صفت: …» در یادداشت (notes) واژه‌ها خانواده می‌سازد؛ حداقل یک واژه با این خط لازم است.
            </div>
          )}

          <button onClick={start} disabled={pool.length === 0} className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] disabled:opacity-40 text-white text-sm font-bold shadow-md">
            {pool.length === 0
              ? 'هیچ سؤالی با این تنظیمات نیست'
              : `شروع (${toFa(Math.min(count, pool.length))} خانواده از ${toFa(pool.length)})`}
          </button>
        </div>
      </div>
    );
  }

  // ───────── پایان ─────────
  if (phase === 'done' || !cur) {
    const total = score.ok + score.bad;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        <div className={card + ' space-y-4'}>
          {header}
          <div className="text-center space-y-1">
            <div className="text-4xl">{score.bad === 0 ? '🏆' : '🎉'}</div>
            <div className="font-extrabold">{toFa(score.ok)} درست از {toFa(total)} جای‌خالی</div>
          </div>
          {missed.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold">برای مرور:</div>
              {missed.map((m, i) => (
                <div key={i} className="flex items-center justify-between gap-2 text-sm rounded-xl bg-rose-50 dark:bg-rose-950/30 px-3 py-2">
                  <span className="text-xs text-slate-500" dir="rtl">{m.fa} <span className="opacity-60">({m.head})</span></span>
                  <span className="font-bold text-right" dir="ltr">{m.answer}</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={start} className="flex-1 py-2.5 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold">دوباره با همین تنظیمات</button>
            <button onClick={() => setPhase('setup')} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">تنظیمات</button>
          </div>
        </div>
      </div>
    );
  }

  // ───────── سؤال ─────────
  const pct = Math.round(((idx + (results ? 1 : 0)) / queue.length) * 100);
  const slotsOfRole = (r: RoleKey) => cur.slots.filter(s => roleOf(s.member) === r);
  const verdictStyle = (v?: Verdict) =>
    v === 'ok' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
      : v === 'close' ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
        : v === 'bad' ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30'
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b2029]';
  const hintFor = (s: Slot) => {
    const a = (s.answers[s.answers.length - 1] || '').replace(/^(der|die|das)\s+/i, '');
    return a ? `${a[0]}${'·'.repeat(Math.max(0, a.length - 1))} (${toFa(a.length)})` : '';
  };

  const givenMeta = ROLE_META[cur.givenRole];
  const askedRoles = ROLES.filter(r => r !== cur.givenRole && slotsOfRole(r).length > 0);
  const lineCls = 'border-slate-300 dark:border-slate-600';

  // درخت خانواده (بعد از بررسی پاسخ)
  const treeEl = results ? (() => {
    const fam = cur.fam;
    const givenKey = memberKey(cur.given);
    const headMember = fam.members.find(m => m.role === 'head');
    const rowCls = (m: FamilyMember) => {
      const k = memberKey(m);
      if (k === givenKey) return 'border-[#1f5fbf] bg-blue-50 dark:bg-blue-950/30';
      const r = results[k];
      return r ? verdictStyle(r.verdict) : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-[#1b2029]/60';
    };
    const badge = (m: FamilyMember) => (memberKey(m) === givenKey ? <span className="text-sm font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">داده‌شده</span> : null);
    const groups = ROLES.map(r => ({
      r,
      items: fam.members.filter(m => m.role !== 'head' && m.role === r)
    })).filter(g => g.items.length > 0);
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#141923] p-3 space-y-3">
        <div className="text-base font-extrabold">🌳 درخت خانوادهٔ واژگان</div>
        <div className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${headMember ? rowCls(headMember) : 'border-slate-200 bg-white'}`} dir="ltr">
          <span className="text-lg font-extrabold font-sans">🌱 {fam.head}</span>
          <span className="flex items-center gap-2">
            {headMember && badge(headMember)}
            <span className="text-sm font-bold text-[#1f5fbf] dark:text-[#7fb0ff]" dir="rtl">{fam.headFa}</span>
          </span>
        </div>
        {groups.length > 0 && (
          <div className={`mr-4 border-r-2 pr-4 space-y-3 ${lineCls}`}>
            {groups.map(g => (
              <div key={g.r} className="relative space-y-1.5">
                <span className={`absolute -right-4 top-4 w-4 border-t-2 ${lineCls}`} />
                <div className={`text-sm font-bold ${ROLE_META[g.r].head}`}>{ROLE_META[g.r].label}</div>
                <div className={`mr-3 border-r-2 pr-4 space-y-1.5 ${lineCls}`}>
                  {g.items.map(m => (
                    <div key={memberKey(m)} className={`relative flex items-center justify-between gap-2 rounded-xl border p-2 ${rowCls(m)}`} dir="ltr">
                      <span className={`absolute -right-4 top-1/2 w-4 border-t-2 ${lineCls}`} />
                      <span className="text-base font-bold font-sans">{shownAnswer(m, fam)}</span>
                      <span className="flex items-center gap-2">
                        {badge(m)}
                        <span className="text-sm text-slate-600 dark:text-slate-300" dir="rtl">{faOf(m, fam)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  })() : null;

  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
      <div className={card + ' space-y-4'}>
        {header}
        <div className="space-y-1.5">
          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className="bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] h-full transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex items-center justify-between text-xs sm:text-sm text-[#5d6676] dark:text-[#a3adbd]">
            <span className="font-medium">
              خانوادهٔ {toFa(idx + 1)} از {toFa(queue.length)}
              {timerCfg.on && left !== null && !results && (
                <span className="mr-2 px-2.5 py-0.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold font-mono animate-pulse">
                  ⏱ {Math.max(0, left)}s
                </span>
              )}
            </span>
            <span>{toFa(score.ok)} ✓ • {toFa(score.bad)} ✗</span>
          </div>
        </div>

        {/* واژهٔ داده‌شده (بالا) */}
        <div className={`border rounded-2xl p-3 space-y-2 ${givenMeta.box}`}>
          <div className={`text-sm font-bold border-b pb-1 border-slate-300/50 dark:border-slate-700 ${givenMeta.head}`}>{givenMeta.label} — داده‌شده</div>
          <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#141923] p-3 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="text-2xl md:text-3xl font-extrabold font-sans" dir="ltr">{shownAnswer(cur.given, cur.fam)}</div>
            {(faShown || !!results)
              ? <div className="text-base font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">{faOf(cur.given, cur.fam)}</div>
              : <button onClick={() => setFaShown(true)} className="text-sm font-bold text-[#5d6676] underline" title="نمایش معنی فارسی">👁️ نمایش معنی</button>}
          </div>
        </div>

        <div className="text-sm font-bold text-slate-500 px-1">معادل آلمانی اعضای دیگر خانواده را بنویسید:</div>
        <div className="grid grid-cols-1 gap-3">
          {askedRoles.map(r => {
            const slots = slotsOfRole(r);
            const meta = ROLE_META[r];
            return (
              <div key={r} className={`border rounded-2xl p-3 space-y-2 ${meta.box}`}>
                <div className={`text-sm font-bold border-b pb-1 border-slate-300/50 dark:border-slate-700 ${meta.head}`}>{meta.label}</div>
                <div className="space-y-2">
                  {slots.map(s => {
                    const res = results?.[s.key];
                    return (
                      <div key={s.key} className={`rounded-xl border p-2 space-y-1.5 ${verdictStyle(res?.verdict)}`}>
                        <div className="text-base font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">{s.fa}</div>
                        <input
                          ref={el => { inputRefs.current[s.key] = el; }}
                          type="text"
                          dir="ltr"
                          autoCapitalize="off"
                          autoCorrect="off"
                          spellCheck={false}
                          disabled={!!results}
                          placeholder={r === 'noun' ? 'der/die/das …' : r === 'verb' ? 'Infinitiv …' : 'Adjektiv …'}
                          value={inputs[s.key] || ''}
                          onChange={e => setInputs(p => ({ ...p, [s.key]: e.target.value }))}
                          onKeyDown={e => { if (e.key === 'Enter') focusNext(s.key); }}
                          className="w-full bg-white dark:bg-[#141923] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2.5 text-lg font-bold outline-none font-sans"
                        />
                        {hintOn && !results && <div className="text-base text-amber-700 dark:text-amber-300 font-mono" dir="ltr">{hintFor(s)}</div>}
                        {res && (
                          <div className="text-lg space-y-0.5" dir="ltr">
                            <div className={`font-bold font-sans ${res.verdict === 'bad' ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                              {res.verdict === 'ok' ? '✓ ' : res.verdict === 'close' ? '≈ ' : '✗ '}{shownAnswer(s.member, cur.fam)}
                            </div>
                            {res.note && <div className="text-sm text-amber-700 dark:text-amber-300" dir="rtl">{res.note}</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {treeEl}

        {!results ? (
          <div className="flex items-center gap-2">
            <button onClick={check} className="flex-1 bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl text-sm font-bold shadow-xs">بررسی پاسخ</button>
            <button onClick={() => setHintOn(true)} disabled={hintOn} className={`px-3.5 py-3 rounded-xl text-sm font-bold border transition ${hintOn ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'}`}>💡 سرنخ</button>
            <button onClick={check} className="px-3.5 py-3 rounded-xl text-sm font-bold border bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700">نمی‌دانم</button>
          </div>
        ) : (
          <button onClick={next} className="w-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl font-bold text-sm shadow-md">
            {idx + 1 >= queue.length ? 'پایان ✓' : 'خانوادهٔ بعدی ⬅'}
          </button>
        )}
      </div>
    </div>
  );
};

export default WordFamilyTrainer;
