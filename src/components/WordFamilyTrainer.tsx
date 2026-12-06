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
 *
 * ▌تمرین‌های ذخیره‌شده (هم‌شکل «داستان زمان‌ها» و بقیهٔ تمرین‌ها):
 *   - هر جلسه به‌محض شروع در localStorage ذخیره می‌شود (کلید wb_wfamily_history_v1) و بعد از هر سؤال به‌روز می‌شود؛
 *     تمرین نیمه‌کاره «ناتمام» است و با ▶ از همان‌جا ادامه می‌یابد.
 *   - هر تمرین یک «عکس فوری» مستقل است (واژه‌ها، پاسخ‌های درست، درخت، پاسخ‌های کاربر)؛ پس با تغییر واژگان خراب نمی‌شود.
 *   - آرشیو زیر صفحهٔ تنظیمات: ▶ باز کردن/ادامه · 🔁 آزمون دوباره (همان سؤال‌ها، بدون پاسخ) · چاپ A4 · حذف با تأییدیه.
 *   - «آزمون دوباره» در مرور فاصله‌دار ثبت نمی‌شود (فقط تمرین تازه ثبت می‌کند).
 *   - چاپ (PrintPreview مشترک): صفحهٔ ۱ سؤال‌ها با خط نوشتن، صفحهٔ ۲ پاسخنامه — فقط در پایان تمرین / مرور / آرشیو.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings, Word } from '../types';
import { buildWordFamilies, type FamilyMember, type WordFamily } from '../utils/wordFamily';
import { judgeTyped, type Verdict } from '../utils/synAnt';
import { fullWord, getTimerCfg } from '../utils/storage';
import { IconBtn } from './IconBtn';
import { X, HelpCircle, Timer as TimerIcon, Printer } from 'lucide-react';
import { stripHeadAnnotation } from '../data/verbPrep';
import { ArchivePanel, ArchiveRow, MiniChip, PrintPreview, SqBtn, faDate, prFa, prG, useConfirm } from './trainerUI';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a] text-slate-700 dark:text-slate-300'}`;
const toFa = (n: number) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const NONE = '';
/** حداکثر تعداد جای‌خالی برای هر نقشِ پرسیده‌شده */
const MAX_PER_ROLE = 2;

type RoleKey = 'verb' | 'adj' | 'noun';
const ROLES: RoleKey[] = ['verb', 'adj', 'noun'];
const ROLE_SHORT: Record<RoleKey, string> = { verb: 'Verb', adj: 'Adjektiv', noun: 'Nomen' };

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

/* ───────────────────────── انواع داده (عکس فوریِ قابل‌ذخیره) ───────────────────────── */

type TreeRole = 'head' | RoleKey;
interface TreeItem { key: string; role: TreeRole; de: string; fa: string }
interface SSlot {
  key: string;
  role: RoleKey;
  fa: string;
  answers: string[];
  shown: string;
  /** شناسهٔ واژه برای ثبت در مرور فاصله‌دار (فقط تمرین تازه) */
  wid: string;
  ghost: boolean;
  typed?: string;
  verdict?: Verdict;
  note?: string;
}
/** یک سؤال = یک خانواده؛ کاملاً مستقل از کتابخانه (برای ذخیره، آزمون دوباره و چاپ) */
interface SQ {
  head: string;
  headFa: string;
  givenRole: RoleKey;
  givenKey: string;
  givenDe: string;
  givenFa: string;
  slots: SSlot[];
  tree: TreeItem[];
  done?: boolean;
}
interface Result { verdict: Verdict; note?: string }
interface Missed { head: string; fa: string; answer: string; typed: string }
interface Attempt {
  id: string;
  ts: number;
  qs: SQ[];
  done: boolean;
  /** آزمون دوباره: در مرور فاصله‌دار ثبت نمی‌شود */
  noRec?: boolean;
}

const memberKey = (m: FamilyMember) => `${m.role}:${m.word.id}`;

/* ───────────────────────── ذخیره‌سازی تاریخچه ───────────────────────── */

const HKEY = 'wb_wfamily_history_v1';
const MAX_HIST = 15;
const loadHist = (): Attempt[] => {
  try {
    const h = JSON.parse(localStorage.getItem(HKEY) || '[]');
    return Array.isArray(h) ? h.filter((x: Attempt) => x && x.id && Array.isArray(x.qs)) : [];
  } catch { return []; }
};
const saveHist = (h: Attempt[]) => { try { localStorage.setItem(HKEY, JSON.stringify(h.slice(0, MAX_HIST))); } catch { /* ignore */ } };
const uid = (): string => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const isOk = (v?: Verdict) => v === 'ok' || v === 'close';
const tally = (qs: SQ[]) => {
  let ok = 0;
  let bad = 0;
  qs.forEach(q => { if (q.done) q.slots.forEach(s => { if (isOk(s.verdict)) ok++; else bad++; }); });
  return { ok, bad };
};
const totalSlots = (qs: SQ[]) => qs.reduce((n, q) => n + q.slots.length, 0);
/** نسخهٔ بدون پاسخ برای «آزمون دوباره» */
const cleanQ = (q: SQ): SQ => ({
  ...q,
  done: false,
  slots: q.slots.map(s => ({ key: s.key, role: s.role, fa: s.fa, answers: s.answers, shown: s.shown, wid: s.wid, ghost: s.ghost }))
});

const verdictStyle = (v?: Verdict) =>
  v === 'ok' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
    : v === 'close' ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
      : v === 'bad' ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b2029]';

/** درخت خانوادهٔ واژگان — هم در تمرین (بعد از بررسی) و هم در مرور ذخیره‌شده */
const FamilyTree: React.FC<{ q: SQ }> = ({ q }) => {
  const lineCls = 'border-slate-300 dark:border-slate-600';
  const verdictOf = (key: string) => q.slots.find(s => s.key === key)?.verdict;
  const headItem = q.tree.find(t => t.role === 'head');
  const rowCls = (t: TreeItem) => {
    if (t.key === q.givenKey) return 'border-[#1f5fbf] bg-blue-50 dark:bg-blue-950/30';
    const v = verdictOf(t.key);
    return v ? verdictStyle(v) : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-[#1b2029]/60';
  };
  const badge = (t: TreeItem) => (t.key === q.givenKey ? <span className="text-sm font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">داده‌شده</span> : null);
  const groups = ROLES.map(r => ({ r, items: q.tree.filter(t => t.role === r) })).filter(g => g.items.length > 0);
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#141923] p-3 space-y-3">
      <div className="text-base font-extrabold">🌳 درخت خانوادهٔ واژگان</div>
      <div className={`flex items-center justify-between gap-2 rounded-xl border p-2 ${headItem ? rowCls(headItem) : 'border-slate-200 bg-white'}`} dir="ltr">
        <span className="text-lg font-extrabold font-sans">🌱 {q.head}</span>
        <span className="flex items-center gap-2">
          {headItem && badge(headItem)}
          <span className="text-sm font-bold text-[#1f5fbf] dark:text-[#7fb0ff]" dir="rtl">{q.headFa}</span>
        </span>
      </div>
      {groups.length > 0 && (
        <div className={`mr-4 border-r-2 pr-4 space-y-3 ${lineCls}`}>
          {groups.map(g => (
            <div key={g.r} className="relative space-y-1.5">
              <span className={`absolute -right-4 top-4 w-4 border-t-2 ${lineCls}`} />
              <div className={`text-sm font-bold ${ROLE_META[g.r].head}`}>{ROLE_META[g.r].label}</div>
              <div className={`mr-3 border-r-2 pr-4 space-y-1.5 ${lineCls}`}>
                {g.items.map(t => (
                  <div key={t.key} className={`relative flex items-center justify-between gap-2 rounded-xl border p-2 ${rowCls(t)}`} dir="ltr">
                    <span className={`absolute -right-4 top-1/2 w-4 border-t-2 ${lineCls}`} />
                    <span className="text-base font-bold font-sans">{t.de}</span>
                    <span className="flex items-center gap-2">
                      {badge(t)}
                      <span className="text-sm text-slate-600 dark:text-slate-300" dir="rtl">{t.fa}</span>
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
};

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
  const [phase, setPhase] = useState<'setup' | 'quiz' | 'done' | 'review'>('setup');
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

  // تمرین‌های ذخیره‌شده (آرشیو)
  const [history, setHistory] = useState<Attempt[]>(loadHist);
  const { ask, dialog } = useConfirm();
  const [printAtt, setPrintAtt] = useState<Attempt | null>(null);
  const [review, setReview] = useState<Attempt | null>(null);
  /** جلسهٔ جاری: شناسه/زمان + اینکه در مرور فاصله‌دار ثبت شود یا نه */
  const sessRef = useRef<{ id: string; ts: number; noRec: boolean }>({ id: '', ts: 0, noRec: false });

  const families = useMemo(() => buildWordFamilies(words), [words]);
  const wordById = useMemo(() => new Map(words.map(w => [String(w.id), w] as [string, Word])), [words]);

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

  const buildQuestion = (fam: WordFamily): SQ | null => {
    const g = groupFam(fam);
    const opts = validGivenRoles(g);
    if (opts.length === 0) return null;
    const givenRole = shuffle(opts)[0];
    const given = shuffle(g[givenRole])[0];
    const slots: SSlot[] = [];
    ROLES.filter(r => r !== givenRole).forEach(r => {
      shuffle(g[r].filter(passCat)).slice(0, MAX_PER_ROLE).forEach(m => {
        slots.push({
          key: memberKey(m), role: r, fa: faOf(m, fam), answers: answersFor(m, fam),
          shown: shownAnswer(m, fam), wid: String(m.word.id), ghost: !!m.isGhost
        });
      });
    });
    if (slots.length === 0) return null;
    const tree: TreeItem[] = fam.members.map(m => ({
      key: memberKey(m),
      role: (m.role === 'head' ? 'head' : m.role) as TreeRole,
      de: shownAnswer(m, fam),
      fa: faOf(m, fam)
    }));
    return {
      head: fam.head, headFa: fam.headFa || '',
      givenRole, givenKey: memberKey(given), givenDe: shownAnswer(given, fam), givenFa: faOf(given, fam),
      slots, tree
    };
  };

  const pool = useMemo(
    () => families.filter(f => validGivenRoles(groupFam(f)).length > 0),
    [families, selCats]
  );

  // ───────── جلسه ─────────
  const [queue, setQueue] = useState<SQ[]>([]);
  const [idx, setIdx] = useState(0);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, Result> | null>(null);
  const [hintOn, setHintOn] = useState(false);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const cur = queue[idx];
  const score = tally(queue);
  const missed: Missed[] = [];
  queue.forEach(q => { if (q.done) q.slots.forEach(s => { if (!isOk(s.verdict)) missed.push({ head: q.givenDe, fa: s.fa, answer: s.shown, typed: s.typed || '' }); }); });

  /** ذخیرهٔ جلسهٔ جاری در تاریخچه (بعد از شروع و بعد از هر سؤال) */
  const persist = (qs: SQ[]) => {
    const s = sessRef.current;
    if (!s.id) return;
    const item: Attempt = { id: s.id, ts: s.ts, qs, done: qs.length > 0 && qs.every(q => q.done), ...(s.noRec ? { noRec: true } : {}) };
    const next = [item, ...loadHist().filter(x => x.id !== s.id)];
    saveHist(next);
    setHistory(next);
  };

  const resetQuestionState = () => {
    setInputs({});
    setResults(null);
    setHintOn(false);
    setFaShown(false);
  };

  const beginSession = (qs: SQ[], noRec: boolean) => {
    sessRef.current = { id: uid(), ts: Date.now(), noRec };
    setQueue(qs);
    setIdx(0);
    resetQuestionState();
    setPhase('quiz');
    persist(qs);
  };

  const start = () => {
    const picked: SQ[] = [];
    for (const f of shuffle(pool)) {
      if (picked.length >= count) break;
      const q = buildQuestion(f);
      if (q) picked.push(q);
    }
    if (picked.length === 0) { onShowToast?.('با این تنظیمات هیچ سؤالی نیست.', true); return; }
    beginSession(picked, false);
  };

  /** آزمون دوباره: همان سؤال‌ها، بدون پاسخ — به‌عنوان تلاش جدید ذخیره می‌شود */
  const retake = (a: Attempt) => {
    beginSession(a.qs.map(cleanQ), true);
    onShowToast?.('آزمون دوباره — همان سؤال‌ها از اول');
  };

  /** بازگشایی از آرشیو: تمام‌شده → مرور پاسخ‌ها؛ ناتمام → ادامه از اولین سؤال بی‌پاسخ */
  const reopen = (a: Attempt) => {
    if (a.done) { setReview(a); setPhase('review'); return; }
    sessRef.current = { id: a.id, ts: a.ts, noRec: !!a.noRec };
    const first = a.qs.findIndex(q => !q.done);
    setQueue(a.qs);
    setIdx(first < 0 ? 0 : first);
    resetQuestionState();
    setPhase('quiz');
  };

  const removeFromHist = (id: string) => {
    const next = loadHist().filter(x => x.id !== id);
    saveHist(next);
    setHistory(next);
  };

  const check = () => {
    if (!cur || results) return;
    const res: Record<string, Result> = {};
    cur.slots.forEach(s => {
      const typed = (inputs[s.key] || '').trim();
      const j = typed ? judgeTyped(typed, { answers: s.answers } as any) : { verdict: 'bad' as Verdict, note: undefined };
      res[s.key] = { verdict: j.verdict, note: (j as any).note };
      // ثبت فقط برای واژهٔ واقعی کتابخانه و فقط در تمرین تازه (نه آزمون دوباره)؛ ۲ = درست بدون سرنخ، ۱ = درست با سرنخ/غلط املایی جزئی، ۰ = غلط
      if (!s.ghost && !sessRef.current.noRec) {
        const w = wordById.get(s.wid);
        if (w) {
          const grade = j.verdict === 'ok' ? (hintOn ? 1 : 2) : j.verdict === 'close' ? 1 : 0;
          onRecord?.(w, grade);
        }
      }
    });
    setResults(res);
    const nq = queue.map((q, i) => (i !== idx ? q : {
      ...q,
      done: true,
      slots: q.slots.map(s => ({ ...s, typed: (inputs[s.key] || '').trim(), verdict: res[s.key].verdict, note: res[s.key].note }))
    }));
    setQueue(nq);
    persist(nq);
  };

  const next = () => {
    if (idx + 1 >= queue.length) { setPhase('done'); return; }
    setIdx(idx + 1);
    resetQuestionState();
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

  /* ───────── چاپ A4 (PrintPreview مشترک): صفحهٔ ۱ سؤال‌ها، صفحهٔ ۲ پاسخنامه ───────── */
  const currentAttempt = (): Attempt => ({ id: sessRef.current.id, ts: sessRef.current.ts, qs: queue, done: true, ...(sessRef.current.noRec ? { noRec: true } : {}) });

  const printNode = (() => {
    if (!printAtt) return null;
    const qs = printAtt.qs;
    const meta = `${toFa(qs.length)} خانواده · ${faDate(printAtt.ts)} · نام و تاریخ: ...........................`;
    const questions = (
      <>
        <p style={prFa({ fontSize: 11, color: '#333', marginBottom: 10 })}>
          برای هر خانواده یک واژه داده شده است؛ معادل آلمانی اعضای دیگرِ هم‌خانواده را از روی معنی فارسی‌شان بنویس.
        </p>
        {qs.map((q, i) => (
          <div key={i} style={{ breakInside: 'avoid', pageBreakInside: 'avoid', marginBottom: 14 }}>
            <div style={prG({ fontSize: 12.5, fontWeight: 700 })}>
              {i + 1}. {q.givenDe} <span style={{ fontWeight: 400, color: '#555', fontSize: 10.5 }}>({ROLE_SHORT[q.givenRole]})</span>
              {q.givenFa ? <span dir="rtl" style={{ fontWeight: 400, color: '#444', fontSize: 11 }}> — {q.givenFa}</span> : null}
            </div>
            {q.slots.map(s => (
              <div key={s.key} style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 7 }}>
                <span style={prFa({ fontSize: 11, minWidth: 130, color: '#222' })}>
                  {s.fa} <span style={{ color: '#777', fontSize: 9.5 }}>({ROLE_SHORT[s.role]})</span>
                </span>
                <span style={{ flex: 1, borderBottom: '1.1px solid #999', height: 20 }} />
              </div>
            ))}
          </div>
        ))}
      </>
    );
    const solutions = (
      <>
        <p style={prFa({ fontSize: 10.5, color: '#444', marginBottom: 8 })}>پررنگ = پاسخ همین سؤال · خط‌دار = واژهٔ داده‌شده.</p>
        {qs.map((q, i) => (
          <div key={i} style={{ breakInside: 'avoid', pageBreakInside: 'avoid', marginBottom: 12 }}>
            <div style={prG({ fontSize: 12, fontWeight: 800 })}>
              {i + 1}. 🌱 {q.head}
              {q.headFa ? <span dir="rtl" style={{ fontWeight: 500, fontSize: 10.5, color: '#555' }}> — {q.headFa}</span> : null}
            </div>
            {ROLES.map(r => {
              const items = q.tree.filter(t => t.role === r);
              if (items.length === 0) return null;
              return (
                <div key={r} style={prG({ fontSize: 11, lineHeight: 1.9, marginInlineStart: 12 })}>
                  <span style={{ color: '#666' }}>{ROLE_SHORT[r]}: </span>
                  {items.map((t, j) => {
                    const asked = q.slots.some(s => s.key === t.key);
                    const given = t.key === q.givenKey;
                    return (
                      <span key={t.key}>
                        {j ? ' · ' : ''}
                        <span style={{ fontWeight: asked ? 800 : 400, textDecoration: given ? 'underline' : 'none' }}>{t.de}</span>
                        {t.fa ? <span dir="rtl" style={{ color: '#666', fontSize: 10 }}> ({t.fa})</span> : null}
                      </span>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ))}
      </>
    );
    return (
      <PrintPreview
        open
        onClose={() => setPrintAtt(null)}
        title={<span>🔄 خانوادهٔ واژگان — Wortfamilien</span>}
        docTitle={`Wortfamilien — ${qs.length} Familien`}
        meta={<>{meta}</>}
        questions={questions}
        solutions={solutions}
      />
    );
  })();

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

  // ───────── تنظیمات + تمرین‌های ذخیره‌شده ─────────
  if (phase === 'setup') {
    const catLabel = !selCats ? `همه (${toFa(catCounts.length)})` : selCats.size === 0 ? 'هیچ‌کدام' : `${toFa(selCats.size)} از ${toFa(catCounts.length)}`;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        {printNode}
        <div className={card + ' space-y-4'}>
          {header}
          <p className="text-xs leading-6 text-[#5d6676] dark:text-[#a3adbd]">
            در هر سؤال یکی از سه نقش (فعل، صفت، اسم) به‌صورت تصادفی داده می‌شود و باید معادل آلمانی اعضای دو نقش دیگرِ هم‌خانواده را از روی معنی فارسی‌شان بنویسید. بعد از پاسخ، درخت خانوادهٔ واژگان نمایش داده می‌شود. هر تمرین خودکار در «تمرین‌های ذخیره‌شده» می‌ماند.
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

        {/* تمرین‌های ذخیره‌شده — آرشیو یکدست + آزمون دوباره + چاپ + حذف با تأییدیه */}
        <ArchivePanel
          title="تمرین‌های ذخیره‌شده"
          count={history.length}
          emptyText="هنوز تمرینی ذخیره نشده."
        >
          {history.map(a => {
            const t = tally(a.qs);
            const tot = totalSlots(a.qs);
            const heads = a.qs.slice(0, 3).map(q => q.head).join(' · ') + (a.qs.length > 3 ? ' …' : '');
            return (
              <ArchiveRow
                key={a.id}
                title={<button onClick={() => reopen(a)} dir="ltr" className="text-left w-full text-[13px] font-bold text-[#1f2a3d] dark:text-[#e7ecf5] truncate">{heads || 'Wortfamilien'}</button>}
                chips={<>
                  <MiniChip tone="blue">{toFa(a.qs.length)} خانواده</MiniChip>
                  <MiniChip>{faDate(a.ts)}</MiniChip>
                  {a.noRec && <MiniChip>آزمون مجدد</MiniChip>}
                  {a.done ? <MiniChip tone="green">{toFa(t.ok)}/{toFa(tot)} درست ✓</MiniChip> : <MiniChip>ناتمام</MiniChip>}
                </>}
              >
                <SqBtn onClick={() => reopen(a)} title={a.done ? 'مرور پاسخ‌های این تمرین' : 'ادامهٔ تمرین ناتمام'}>▶</SqBtn>
                <SqBtn tone="green" onClick={() => retake(a)} title="آزمون دوباره (همان سؤال‌ها، بدون پاسخ)">🔁</SqBtn>
                <SqBtn onClick={() => setPrintAtt(a)} title="برگهٔ A4 این تمرین — سؤال‌ها و پاسخنامه">
                  <Printer size={15} />
                </SqBtn>
                <SqBtn
                  tone="red"
                  onClick={async () => {
                    if (await ask('حذف تمرین', 'این تمرین از تمرین‌های ذخیره‌شده برای همیشه حذف می‌شود. مطمئن هستی؟')) removeFromHist(a.id);
                  }}
                  title="حذف"
                >🗑</SqBtn>
              </ArchiveRow>
            );
          })}
        </ArchivePanel>
        {dialog}
      </div>
    );
  }

  // ───────── مرور تمرین ذخیره‌شده ─────────
  if (phase === 'review' && review) {
    const t = tally(review.qs);
    const tot = totalSlots(review.qs);
    const pct = tot ? Math.round((t.ok / tot) * 100) : 0;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        {printNode}
        <div className={card + ' space-y-3'}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base font-extrabold">📋 مرور — خانوادهٔ واژگان</h2>
            <div className="flex gap-1.5">
              <button onClick={() => retake(review)} title="آزمون دوباره (همان سؤال‌ها، بدون پاسخ)" className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white bg-emerald-600">🔁 آزمون دوباره</button>
              <button onClick={() => setPrintAtt(review)} title="برگهٔ A4 — سؤال‌ها + پاسخنامه" aria-label="برگهٔ A4" className="w-9 h-9 rounded-lg border border-[#dde1ea] dark:border-[#333b4a] text-[#5d6676] dark:text-[#a3adbd] flex items-center justify-center"><Printer size={15} /></button>
              <button onClick={() => setPhase('setup')} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-[#dde1ea] dark:border-[#333b4a] text-[#5d6676] dark:text-[#a3adbd]">تنظیمات</button>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full flex items-center justify-center text-lg font-extrabold text-white bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] shrink-0">{toFa(pct)}٪</div>
            <div className="text-xs leading-6">
              <p className="font-extrabold">{toFa(t.ok)} از {toFa(tot)} جای‌خالی درست</p>
              <p className="text-[#5d6676] dark:text-[#a3adbd]">{toFa(review.qs.length)} خانواده · {faDate(review.ts)}{review.noRec ? ' · آزمون مجدد' : ''}</p>
            </div>
          </div>
        </div>

        {review.qs.map((q, i) => {
          const gm = ROLE_META[q.givenRole];
          return (
            <div key={i} className={card + ' space-y-2'}>
              <div className="text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">خانوادهٔ {toFa(i + 1)}</div>
              <div className={`border rounded-2xl p-3 ${gm.box}`}>
                <div className={`text-sm font-bold pb-1 ${gm.head}`}>{gm.label} — داده‌شده</div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xl font-extrabold font-sans" dir="ltr">{q.givenDe}</div>
                  <div className="text-base font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">{q.givenFa}</div>
                </div>
              </div>
              {q.slots.map(s => (
                <div key={s.key} className={`rounded-xl border p-2 space-y-1 ${verdictStyle(s.verdict)}`}>
                  <div className="text-base font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">{s.fa} <span className="text-xs text-slate-500">({ROLE_SHORT[s.role]})</span></div>
                  <div className="text-lg space-y-0.5" dir="ltr">
                    {s.typed
                      ? <div className={`font-sans ${isOk(s.verdict) ? 'font-bold text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300 line-through'}`}>{isOk(s.verdict) ? (s.verdict === 'ok' ? '✓ ' : '≈ ') : '✗ '}{s.typed}</div>
                      : <div className="text-sm text-slate-500" dir="rtl">بدون پاسخ</div>}
                    {!(s.verdict === 'ok') && <div className="font-bold font-sans text-emerald-700 dark:text-emerald-300">{s.shown}</div>}
                    {s.note && <div className="text-sm text-amber-700 dark:text-amber-300" dir="rtl">{s.note}</div>}
                  </div>
                </div>
              ))}
              <details className="rounded-xl">
                <summary className="cursor-pointer text-sm font-bold text-[#1f5fbf] dark:text-[#7fb0ff] py-1">🌳 درخت خانواده</summary>
                <div className="pt-2"><FamilyTree q={q} /></div>
              </details>
            </div>
          );
        })}
      </div>
    );
  }

  // ───────── پایان ─────────
  if (phase === 'done' || !cur) {
    const total = score.ok + score.bad;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        {printNode}
        <div className={card + ' space-y-4'}>
          {header}
          <div className="text-center space-y-1">
            <div className="text-4xl">{score.bad === 0 ? '🏆' : '🎉'}</div>
            <div className="font-extrabold">{toFa(score.ok)} درست از {toFa(total)} جای‌خالی</div>
            <div className="text-[11px] text-[#5d6676] dark:text-[#a3adbd]">این تمرین در «تمرین‌های ذخیره‌شده» ذخیره شد.</div>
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
          <div className="flex gap-2">
            <button onClick={() => retake(currentAttempt())} title="همان سؤال‌ها، بدون پاسخ" className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold">🔁 آزمون دوباره (همین سؤال‌ها)</button>
            <button onClick={() => { setReview(currentAttempt()); setPhase('review'); }} className="px-4 py-2.5 rounded-xl border border-[#dde1ea] dark:border-[#333b4a] text-sm font-bold">📋 مرور</button>
            <button onClick={() => setPrintAtt(currentAttempt())} title="برگهٔ A4 — سؤال‌ها + پاسخنامه" aria-label="برگهٔ A4" className="w-11 rounded-xl border border-[#dde1ea] dark:border-[#333b4a] text-[#5d6676] dark:text-[#a3adbd] flex items-center justify-center"><Printer size={16} /></button>
          </div>
        </div>
      </div>
    );
  }

  // ───────── سؤال ─────────
  const pct = Math.round(((idx + (results ? 1 : 0)) / queue.length) * 100);
  const slotsOfRole = (r: RoleKey) => cur.slots.filter(s => s.role === r);
  const hintFor = (s: SSlot) => {
    const a = (s.answers[s.answers.length - 1] || '').replace(/^(der|die|das)\s+/i, '');
    return a ? `${a[0]}${'·'.repeat(Math.max(0, a.length - 1))} (${toFa(a.length)})` : '';
  };

  const givenMeta = ROLE_META[cur.givenRole];
  const askedRoles = ROLES.filter(r => r !== cur.givenRole && slotsOfRole(r).length > 0);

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
            <div className="text-2xl md:text-3xl font-extrabold font-sans" dir="ltr">{cur.givenDe}</div>
            {(faShown || !!results)
              ? <div className="text-base font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">{cur.givenFa}</div>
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
                              {res.verdict === 'ok' ? '✓ ' : res.verdict === 'close' ? '≈ ' : '✗ '}{s.shown}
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

        {results && <FamilyTree q={cur} />}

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
