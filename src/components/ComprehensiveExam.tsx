/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * ComprehensiveExam.tsx — آزمون واژگان و گرامر (نام قبلی: آزمون جامع)
 *
 * یک آزمون چندبخشی که از تمرین‌های موجود برنامه ساخته می‌شود:
 *   ۱) جای‌خالی واژه (cloze) — از مثال‌های واژگان کاربر
 *   ۲) حالت و حرف اضافه (case) — از CASEQ/EXTRA_CASEQ
 *   ۳) فعل + حرف اضافه (vprep) — از دیتاست allVerbPreps
 *   ۴) صرف صفت (adjdecl) — از صفت‌های واژگان کاربر + randomSpec/buildAdjItem
 *   ۵) آرتیکل (art) — از اسم‌های واژگان کاربر
 *
 * - انتخاب فقط نوع آزمون + سطح + دکمهٔ «بدون کمک».
 * - هر آزمون زیر هر «سطح» ذخیره می‌شود (localStorage + پشتیبان/ابر) و نتیجهٔ هر دفعه می‌ماند.
 * - آرشیو: چاپ با پاسخنامه، آزمون دوباره (سؤال‌های تازه)، آزمون دوباره با همان سؤال‌ها، حذف.
 * - مقایسهٔ آزمون‌ها: آخرین با قبلی (خودکار) یا دو آزمون دلخواه → هر بخش بهتر/بدتر شده (ExamArchive.tsx).
 * - حالت strict (بدون کمک): هیچ ترجمهٔ فارسی، تایمر واقعی، پاپ‌آپ واژه غیرفعال.
 *
 * قرمز: هیچ قابلیت دیگری حذف نشده.
 */
import React, { useState, useEffect, useRef } from 'react';
import { Word, CaseQuestion } from '../types';
import { CASEQ } from '../data/seed';
import { EXTRA_CASEQ, buildAdjItem, randomSpec, adjSources, specToString, type AdjItem } from '../utils/grammar';
import { allVerbPreps, levelOf, splitEx, VP } from '../data/verbPrep';
import { isNounPos, isAdjPos } from '../utils/storage';
import { loadList, saveList } from '../utils/trainerKit';
import { ExerciseHeader, useHeaderSpec } from './ExerciseHeader';
import { PrintPreview, prG, prFa, toFa, LevelChips, useConfirm } from './trainerUI';
import { ArchiveEntry, ComparePanel, ExamArchive, PrintCompare, findPrevious } from './ExamArchive';
import { Printer, Eye, EyeOff, Timer as TimerIcon } from 'lucide-react';
import { showToast } from '../utils/feedback';
import { askConfirm } from '../utils/feedback';
import { card } from './ui';

type Org = 'Goethe' | 'ÖSD' | 'telc' | 'EPD';

/** هر بخش آزمون: نوع + عنوان + تعداد + ثانیه‌تایمر */
interface SectionSpec { id: string; label: string; icon: string; count: number; minutes: number }
interface SectionResult { id: string; label: string; icon: string; score: number; max: number; minutes: number; items: ExamItem[] }
interface ExamItem {
  /** prompt: سؤال آلمانی (با جای خالی) */
  q: string;
  /** پاسخ درست */
  a: string;
  /** توضیح فارسی یا پاسخ‌نامهٔ کامل */
  ex?: string;
  /** پاسخ کاربر (پس از ثبت) */
  user?: string;
  /** درست/غلط */
  ok?: boolean;
}
interface ExamRec {
  id: string;
  ts: number;
  date: string;
  /** قدیمی: نوع آزمون دیگر انتخاب نمی‌شود؛ فقط برای رکوردهای قبلی نگه داشته شده */
  org?: Org;
  level: string;
  strict: boolean;
  sections: SectionResult[];
  avg: number;
  passed: boolean;
}

/** کلید قبلی حفظ شده تا آزمون‌های ذخیره‌شده از دست نروند؛ در trainerKit به EXTRA_KEYS اضافه شود تا در پشتیبان/ابر هم برود */
const ARCH_KEY = 'wb_comprehensive_exam_v1';
const ARCH_MAX = 60;


const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];


const faDate = (ts: number): string => {
  try { return new Date(ts).toLocaleDateString('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }); }
  catch { return new Date(ts).toLocaleDateString(); }
};

const loadArch = (): ExamRec[] => loadList<ExamRec>(ARCH_KEY).filter(x => x?.id);
const saveArch = (a: ExamRec[]): void => saveList(ARCH_KEY, a.slice(0, ARCH_MAX));

const toEntry = (r: ExamRec): ArchiveEntry => ({
  id: r.id,
  ts: r.ts,
  org: '',   // گروه‌بندی فقط بر اساس سطح (رکوردهای قدیمی Goethe/ÖSD… با هم ادغام می‌شوند)
  level: r.level,
  avg: r.avg,
  strict: r.strict,
  parts: r.sections.map(s => ({ id: s.id, label: s.label, icon: s.icon, pct: s.max > 0 ? Math.round((s.score / s.max) * 100) : 0 }))
});

interface Props {
  words: Word[];
  onExit: () => void;
  /** داخل ExamHub: عنوان و ضربدر را خودِ هاب نشان می‌دهد؛ این‌جا تکرار نشود */
  embedded?: boolean;
}

/* ───────────────────── ساخت سؤال‌های هر بخش ─────────────────────
 * هر generator یک تابع pure است که دادهٔ خام را به ExamItem تبدیل می‌کند. */

/** بخش ۱ — جای‌خالی واژه: از مثال‌های واژگان کاربر (با cloze/ans موجود) */
function genCloze(words: Word[], n: number, strict: boolean): ExamItem[] {
  const pool = words.filter(w => w.cloze && w.ans && (w.ex || w.ex2));
  if (!pool.length) return [];
  return shuffle(pool).slice(0, n).map(w => ({
    q: w.cloze,
    a: w.ans,
    ex: strict ? undefined : `ترجمهٔ فارسی: ${w.fa || '—'}`
  }));
}

/** بخش ۲ — حالت و حرف اضافه: از CASEQ + EXTRA_CASEQ */
function genCase(n: number, strict: boolean): ExamItem[] {
  const pool = [...CASEQ, ...EXTRA_CASEQ];
  if (!pool.length) return [];
  return shuffle(pool).slice(0, n).map((c: CaseQuestion) => ({
    q: c.s,
    a: c.ans,
    ex: strict ? undefined : `${c.c} — ${c.r}\nترجمه: ${c.fa}`
  }));
}

/** بخش ۳ — فعل + حرف اضافه: از allVerbPreps */
function genVPrep(n: number, level: string, strict: boolean): ExamItem[] {
  const all = allVerbPreps().filter(v => v.prep); // فعل‌های گنتیوِ بدون حرف اضافه در «کدام حرف اضافه؟» نمی‌آیند
  // فیلتر سطح: فقط فعل‌های هم‌سطح یا پایین‌تر (سطح A1/A2 → A1–A2؛ B1 → همه تا B1؛ …)
  const lvlOrder = ['A1–A2', 'B1', 'B2', 'C1', 'C2'];
  const target = level === 'A1' || level === 'A2' ? 'A1–A2' : level;
  const tIdx = lvlOrder.indexOf(target);
  const pool = all.filter(v => {
    const vLvl = levelOf(v);
    const vIdx = lvlOrder.indexOf(vLvl);
    return vIdx >= 0 && vIdx <= tIdx;
  });
  if (!pool.length) return [];
  return shuffle(pool).slice(0, n).map((v: VP) => {
    const sp = splitEx(v.ex, v.prep);
    if (!sp) return {
      q: `${v.verb} _____ (${strict ? '' : (v.fa || '')})`,
      a: v.prep,
      ex: strict ? undefined : `ترجمه: ${v.fa}\nمثال: ${v.ex}`
    };
    return {
      q: sp[0] + '_____' + sp[2],
      a: v.prep,
      ex: strict ? undefined : `ترجمه: ${v.fa}\nحالت: ${v.kase}`
    };
  });
}

/** بخش ۴ — صرف صفت: از صفت‌های واژگان کاربر */
function genAdjDecl(words: Word[], n: number, level: string): ExamItem[] {
  const adjWords = words.filter(w => isAdjPos(w.pos) || (!w.pos && /^[a-zäöüß]+(?:er|en|el)$/i.test(w.de)));
  if (!adjWords.length) return [];
  const lvlNum = level === 'A1' || level === 'A2' ? 1 : level === 'B1' ? 1 : level === 'B2' ? 2 : 3;
  const items: ExamItem[] = [];
  const used = new Set<string>();
  for (let i = 0; i < n * 4 && items.length < n; i++) {
    const w = pick(adjWords);
    const srcs = adjSources(w, true);
    if (!srcs.length) continue;
    const src = pick(srcs);
    const spec = randomSpec(lvlNum);
    const item: AdjItem | null = buildAdjItem(src.base, spec);
    if (!item) continue;
    const key = specToString(spec) + '|' + src.base;
    if (used.has(key)) continue;
    used.add(key);
    items.push({
      q: item.sentence,
      a: item.answer,
      ex: `${item.caseLabel} — ${item.explanation}`
    });
  }
  return items;
}

/** بخش ۵ — آرتیکل: از اسم‌های واژگان کاربر */
function genArticle(words: Word[], n: number, strict: boolean): ExamItem[] {
  const nouns = words.filter(w => isNounPos(w.pos) || w.art);
  if (!nouns.length) return [];
  return shuffle(nouns).slice(0, n).map(w => ({
    q: `_____ ${w.de}`,
    a: w.art || '',
    ex: strict ? undefined : `ترجمه: ${w.fa || '—'}`
  }));
}

/* ───────────────────── Component ───────────────────── */

export const ComprehensiveExam: React.FC<Props> = ({ words, onExit, embedded }) => {
  const [phase, setPhase] = useState<'setup' | 'running' | 'between' | 'done'>('setup');
  const [level, setLevel] = useState('B1');
  const [strict, setStrict] = useState(false);
  const [sections, setSections] = useState<SectionResult[]>([]);
  const [secIdx, setSecIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [revealedAns, setRevealedAns] = useState<Record<number, boolean>>({});
  const [timer, setTimer] = useState(0);
  const [paused] = useState(false);
  const [arch, setArch] = useState<ExamRec[]>(loadArch);
  const [printOpen, setPrintOpen] = useState<ExamRec | null>(null);
  const { ask: askDel, dialog: delDialog } = useConfirm();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const entries = arch.map(toEntry);

  // تولید سؤال‌ها در شروع آزمون (پارامترها صریح‌اند تا «آزمون دوباره» بدون انتظار برای state کار کند)
  const buildSections = (lv: string = level, st: boolean = strict): SectionResult[] => {
    const isHigh = lv === 'B2' || lv === 'C1' || lv === 'C2';
    const specs: SectionSpec[] = isHigh
        ? [
            { id: 'cloze', label: 'جای‌خالی واژه', icon: '✍️', count: 6, minutes: 10 },
            { id: 'case', label: 'حرف اضافه + آرتیکل', icon: '🧩', count: 5, minutes: 10 },
            { id: 'vprep', label: 'فعل + حرف اضافه', icon: '🔗', count: 6, minutes: 10 },
            { id: 'adjdecl', label: 'صرف صفت', icon: '🧱', count: 6, minutes: 10 },
            { id: 'art', label: 'آرتیکل', icon: '🎨', count: 4, minutes: 6 }
          ]
        : [
            { id: 'cloze', label: 'جای‌خالی واژه', icon: '✍️', count: 5, minutes: 8 },
            { id: 'case', label: 'حرف اضافه + آرتیکل', icon: '🧩', count: 4, minutes: 8 },
            { id: 'vprep', label: 'فعل + حرف اضافه', icon: '🔗', count: 5, minutes: 8 },
            { id: 'adjdecl', label: 'صرف صفت', icon: '🧱', count: 4, minutes: 8 },
            { id: 'art', label: 'آرتیکل', icon: '🎨', count: 4, minutes: 5 }
          ];
    return specs.map(s => {
      let items: ExamItem[] = [];
      if (s.id === 'cloze') items = genCloze(words, s.count, st);
      else if (s.id === 'case') items = genCase(s.count, st);
      else if (s.id === 'vprep') items = genVPrep(s.count, lv, st);
      else if (s.id === 'adjdecl') items = genAdjDecl(words, s.count, lv);
      else if (s.id === 'art') items = genArticle(words, s.count, st);
      return { id: s.id, label: s.label, icon: s.icon, score: 0, max: items.length || 0, minutes: s.minutes, items };
    }).filter(s => s.items.length > 0);
  };

  /** اجرای یک مجموعه بخش آماده */
  const launch = (built: SectionResult[]) => {
    if (!built.length) { showToast('برای این سطح/واژگان سؤالی ساخته نشد — واژگان بیشتری اضافه کن.', true); return; }
    setSections(built); setSecIdx(0); setItemIdx(0); setTyped(''); setRevealedAns({});
    setTimer(built[0].minutes * 60);
    setPhase('running');
  };

  const start = () => launch(buildSections());

  // تایمر هر بخش
  useEffect(() => {
    if (phase !== 'running' || paused) {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      return;
    }
    timerRef.current = setInterval(() => {
      setTimer(t => {
        if (t <= 1) {
          if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
          // زمان تمام → بخش تمام شده
          finishSection();
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, paused, secIdx]);

  // فوکوس روی input هنگام شروع هر سؤال
  useEffect(() => { if (phase === 'running' && inputRef.current) inputRef.current.focus(); }, [phase, itemIdx, secIdx]);

  const cur = sections[secIdx];
  const curItem = cur?.items[itemIdx];

  const checkAnswer = () => {
    if (!cur || !curItem) return;
    const userAns = typed.trim().toLowerCase();
    const correctAns = String(curItem.a || '').trim().toLowerCase();
    const ok = userAns === correctAns;
    cur.items[itemIdx] = { ...curItem, user: typed.trim(), ok };
    cur.score = cur.items.filter(i => i.ok).length;
    setSections([...sections]);
    if (itemIdx + 1 >= cur.items.length) {
      finishSection();
    } else {
      setItemIdx(itemIdx + 1); setTyped(''); setRevealedAns({});
    }
  };

  const finishSection = () => {
    if (secIdx + 1 >= sections.length) {
      // آزمون تمام شد → نتیجه زیر «نوع آزمون + سطح» در آرشیو ذخیره می‌شود
      const avg = Math.round(sections.reduce((a, s) => a + (s.max > 0 ? (s.score / s.max) * 100 : 0), 0) / sections.length);
      const rec: ExamRec = {
        id: 'ce_' + Date.now(),
        ts: Date.now(),
        date: new Date().toLocaleDateString('de-AT'),
        level, strict,
        sections: sections.map(s => ({ ...s })),
        avg,
        passed: avg >= 60
      };
      const list = [rec, ...arch].slice(0, ARCH_MAX);
      setArch(list); saveArch(list);
      setPhase('done');
    } else {
      setPhase('between');
    }
  };

  const nextSection = () => {
    const next = secIdx + 1;
    setSecIdx(next); setItemIdx(0); setTyped(''); setRevealedAns({});
    setTimer(sections[next].minutes * 60);
    setPhase('running');
  };

  const abort = async () => {
    if (await askConfirm('رها کردن آزمون', 'آزمون نیمه‌کاره رها شود؟ نتیجه‌ای ذخیره نمی‌شود.', 'بله، رها شود')) {
      if (timerRef.current) clearInterval(timerRef.current);
      setPhase('setup');
    }
  };

  // فلش برگشت (یک صفحه به عقب) و پرینتر در سربرگ مشترک؛ بیرون از ExamHub دکمهٔ داخلی می‌ماند
  const hdrShared = useHeaderSpec({
    back: phase === 'setup' ? null : phase === 'done' ? () => setPhase('setup') : () => { void abort(); },
    print: phase === 'done' && arch[0] ? () => setPrintOpen(arch[0]) : null,
  });

  /** آزمون دوباره: همان نوع آزمون/سطح/حالت، با سؤال‌های تازه */
  const redo = async (id: string) => {
    const rec = arch.find(x => x.id === id);
    if (!rec) return;
    if (!await askDel('آزمون مجدد', `آزمون سطح ${rec.level}${rec.strict ? ' (بدون کمک)' : ''} با سؤال‌های تازه شروع شود؟`, 'شروع آزمون')) return;
    setLevel(rec.level); setStrict(rec.strict);
    launch(buildSections(rec.level, rec.strict));
  };

  /** آزمون دوباره با دقیقاً همان سؤال‌ها — برای سنجش پیشرفت روی یک مجموعهٔ ثابت */
  const redoSame = async (id: string) => {
    const rec = arch.find(x => x.id === id);
    if (!rec) return;
    if (!await askDel('همان سؤال‌ها', `آزمون سطح ${rec.level} با همان سؤال‌های قبلی دوباره شروع شود؟`, 'شروع آزمون')) return;
    const same: SectionResult[] = rec.sections.map(s => ({
      ...s,
      score: 0,
      items: s.items.map(i => ({ q: i.q, a: i.a, ex: i.ex }))
    }));
    setLevel(rec.level); setStrict(rec.strict);
    launch(same);
  };

  const removeArch = async (id: string) => {
    if (!await askDel('حذف آزمون', 'این آزمون از آرشیو حذف شود؟')) return;
    const next = arch.filter(x => x.id !== id);
    setArch(next); saveArch(next);
  };

  const fmtTime = (s: number): string => {
    const m = Math.floor(s / 60); const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  /** پیش‌نمایش چاپ آزمون ذخیره‌شده: سؤال‌ها + پاسخنامه + (در صورت وجود) مقایسه با آزمون قبلی همان سطح */
  const renderPrint = () => {
    if (!printOpen) return null;
    const e = toEntry(printOpen);
    const pv = findPrevious(entries, e);
    return (
      <PrintPreview
        open
        onClose={() => setPrintOpen(null)}
        title={<span>Vokabel- und Grammatiktest — {printOpen.level}{printOpen.strict ? ' (بدون کمک)' : ''}</span>}
        docTitle={`Vokabel- und Grammatiktest — ${printOpen.level}`}
        meta={<>{faDate(printOpen.ts)} • نمره: {toFa(printOpen.avg)}%</>}
        hint="برگهٔ A4 — سؤال‌ها در صفحهٔ پرسش، پاسخ‌نامهٔ کامل در صفحهٔ مستقل"
        questions={
          <div className="space-y-4">
            {printOpen.sections.map((s, si) => (
              <div key={s.id}>
                <div className="font-bold text-sm mb-1.5">{si + 1}. {s.icon} {s.label}</div>
                <ol className="space-y-2 list-decimal pr-5">
                  {s.items.map((it, ii) => (
                    <li key={ii} className="leading-7">
                      <div style={prG()} className="font-sans font-bold">{it.q}</div>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        }
        solutions={
          <div className="space-y-4">
            {printOpen.sections.map((s, si) => (
              <div key={s.id}>
                <div className="font-bold text-sm mb-1.5">{si + 1}. {s.icon} {s.label} — پاسخ‌ها ({toFa(s.score)}/{toFa(s.max)})</div>
                <ol className="space-y-2 list-decimal pr-5">
                  {s.items.map((it, ii) => (
                    <li key={ii} className="leading-7">
                      <div style={prG()} className="font-sans">
                        <b>پاسخ: </b><span className="font-bold text-primary">{it.a}</span>
                        {it.user && <span className="ml-2 text-2xs text-slate-500">— پاسخ شما: {it.user} {it.ok ? '✓' : '✗'}</span>}
                      </div>
                      {it.ex && <div style={prFa()} className="text-2xs text-slate-600 whitespace-pre-wrap mt-0.5">{it.ex}</div>}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        }
        extraPages={pv ? [{ title: 'Vergleich — مقایسه با آزمون قبلی', meta: <>Niveau {printOpen.level}</>, content: <PrintCompare older={pv} newer={e} /> }] : undefined}
      />
    );
  };

  /* ───────────────────── SETUP ───────────────────── */
  if (phase === 'setup') {
    return (
      <div className="space-y-3 text-right max-w-none mx-auto" dir="rtl">
        {!embedded && <ExerciseHeader title="🧪 آزمون واژگان و گرامر" onClose={onExit} />}
        <div className={card + ' space-y-4'}>
          <p className="text-xs text-muted leading-7">
            این آزمون از ۵ بخش ساخته می‌شود: جای‌خالی واژه • حرف اضافه + آرتیکل • فعل+حرف اضافه • صرف صفت • آرتیکل.
            هر بخش تایمر جدا دارد و در پایان نمرهٔ کل محاسبه می‌شود. نتیجهٔ هر دفعه زیر همان سطح ذخیره می‌شود و می‌توانی با دفعه‌های قبل مقایسه کنی.
          </p>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-bold mb-1">سطح</label>
              <LevelChips value={level} onChange={l => setLevel(l)} levels={levels} />
            </div>
            {/* بدون کمک */}
            <label className="flex items-center gap-2 cursor-pointer select-none p-3 rounded-xl border border-line bg-slate-50 dark:bg-sunken">
              <input type="checkbox" checked={strict} onChange={e => setStrict(e.target.checked)} className="w-4 h-4 accent-primary" />
              <span className="text-sm font-bold">🚫 بدون کمک (حالت آزمون واقعی)</span>
              <span className="text-2xs text-muted mr-auto">بدون ترجمهٔ فارسی، بدون پاپ‌آپ واژه، تایمر متوقف‌نشدنی</span>
            </label>
          </div>
          <button onClick={start} className="w-full bg-primary-solid text-white py-3.5 rounded-xl font-bold text-sm shadow-md">شروع آزمون 🚀</button>
        </div>

        <ExamArchive
          title="آزمون‌های قبلی"
          entries={entries}
          onPrint={id => setPrintOpen(arch.find(x => x.id === id) || null)}
          onRedo={id => void redo(id)}
          onRedoSame={id => void redoSame(id)}
          onDelete={id => void removeArch(id)}
        />
        {delDialog}
        {renderPrint()}
      </div>
    );
  }

  /* ───────────────────── BETWEEN (section summary) ───────────────────── */
  if (phase === 'between') {
    return (
      <div className="space-y-3 text-right max-w-none mx-auto" dir="rtl">
        <div className={card + ' text-center'}>
          <div className="text-4xl mb-2">✅</div>
          <div className="font-extrabold text-base">بخش «{cur.label}» تمام شد</div>
          <div className="mt-2 text-sm">امتیاز این بخش: <b dir="ltr" className="text-primary">{toFa(cur.score)} / {toFa(cur.max)}</b></div>
          <button onClick={nextSection} className="mt-4 w-full h-12 rounded-xl bg-primary-solid text-white font-bold text-sm">
            بخش بعد: {sections[secIdx + 1]?.icon} {sections[secIdx + 1]?.label} →
          </button>
        </div>
      </div>
    );
  }

  /* ───────────────────── DONE ───────────────────── */
  if (phase === 'done') {
    const last = arch[0];
    if (!last) return null;
    const lastEntry = toEntry(last);
    const prevEntry = findPrevious(entries, lastEntry);
    return (
      <div className="space-y-3 text-right max-w-none mx-auto" dir="rtl">
        <div className={card + ' text-center'}>
          <div className="text-5xl">{last.passed ? '🏆' : '💪'}</div>
          <div className="font-extrabold text-lg mt-2">آزمون به پایان رسید</div>
          <div className="mt-2 text-sm">نمرهٔ کل: <b dir="ltr" className={last.passed ? 'text-emerald-600' : 'text-rose-600'}>{toFa(last.avg)}%</b></div>
          <div className="mt-3 grid grid-cols-5 gap-1 text-center">
            {last.sections.map(s => (
              <div key={s.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2">
                <div className="text-base">{s.icon}</div>
                <div className="text-2xs font-bold mt-0.5" dir="ltr">{toFa(s.score)}/{toFa(s.max)}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            {!hdrShared && <button onClick={() => setPrintOpen(last)} className="flex-1 h-12 rounded-xl bg-primary-solid text-white font-bold text-sm flex items-center justify-center gap-2"><Printer size={16} /> چاپ با پاسخنامه</button>}
            <button onClick={() => setPhase('setup')} className="flex-1 h-12 rounded-xl bg-primary-solid text-white font-bold text-sm">آزمون دوباره</button>
          </div>
        </div>
        {prevEntry
          ? <ComparePanel older={prevEntry} newer={lastEntry} title="مقایسه با آزمون قبلی همین سطح" />
          : <p className="text-2xs text-muted leading-6 px-1">این اولین آزمون سطح {last.level} است؛ از دفعهٔ بعد مقایسه با این نتیجه اینجا نمایش داده می‌شود. نتیجه در «آزمون‌های قبلی» ذخیره شد.</p>}
        {renderPrint()}
      </div>
    );
  }

  /* ───────────────────── RUNNING ───────────────────── */
  if (!cur || !curItem) return null;
  return (
    <div className="space-y-3 text-right max-w-none mx-auto" dir="rtl">
      {/* نوار بالا: بخش + تایمر + خروج */}
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="px-3 py-1.5 rounded-xl bg-primary-solid text-white flex items-center gap-1.5">
          <span className="text-base">{cur.icon}</span> {cur.label}
        </span>
        <span className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 ${timer <= 30 ? 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`} dir="ltr">
          <TimerIcon size={14} /> {fmtTime(timer)}
        </span>
        <button onClick={abort} className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">خروج</button>
      </div>
      {/* پیشرفت */}
      <div className="flex justify-between text-xs font-bold text-muted">
        <span>سؤال {toFa(itemIdx + 1)} از {toFa(cur.items.length)}</span>
        <span>امتیاز: {toFa(cur.score)}</span>
      </div>
      <div className={card + ' space-y-3'}>
        <div className="text-xs font-bold text-primary">{cur.label} — بخش {toFa(secIdx + 1)} از {toFa(sections.length)}</div>
        {/* سؤال */}
        <div dir="ltr" className="font-sans text-base md:text-lg font-bold leading-8 bg-slate-50 dark:bg-sunken p-3 rounded-xl border border-line">
          {curItem.q}
        </div>
        {/* پاسخ کاربر */}
        <div>
          <label className="block text-xs font-bold mb-1">پاسخت را اینجا بنویس:</label>
          <input
            ref={inputRef}
            dir="ltr"
            value={typed}
            onChange={e => setTyped(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') checkAnswer(); }}
            placeholder="…"
            className="w-full bg-card dark:bg-sunken border-2 border-primary rounded-xl px-3 py-2.5 font-sans text-base outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button onClick={checkAnswer} disabled={!typed.trim()} className="flex-1 h-12 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-40">
            {itemIdx + 1 >= cur.items.length ? '✅ ثبت و پایان بخش' : '✅ ثبت و بعدی'}
          </button>
          {/* در حالت non-strict: دکمهٔ چشم برای دیدن پاسخ (در strict مخفی) */}
          {!strict && (
            <button
              onClick={() => setRevealedAns(s => ({ ...s, [itemIdx]: !s[itemIdx] }))}
              title="نمایش پاسخ (تنها در حالت عادی)"
              className="w-12 h-12 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 flex items-center justify-center"
            >
              {revealedAns[itemIdx] ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          )}
          {/* skip بدون امتیاز */}
          <button
            onClick={() => {
              cur.items[itemIdx] = { ...curItem, user: '(نپاسخ)', ok: false };
              cur.score = cur.items.filter(i => i.ok).length;
              setSections([...sections]);
              if (itemIdx + 1 >= cur.items.length) finishSection();
              else { setItemIdx(itemIdx + 1); setTyped(''); setRevealedAns({}); }
            }}
            className="w-12 h-12 rounded-xl border border-line bg-slate-50 dark:bg-slate-800 text-xs font-bold"
            title="رد شدن"
          >
            ⏭
          </button>
        </div>
        {/* نمایش پاسخ در حالت non-strict وقتی چشم باز شد */}
        {!strict && revealedAns[itemIdx] && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm">
            <b>پاسخ درست: </b><span dir="ltr" className="font-sans font-bold">{curItem.a}</span>
            {curItem.ex && <div className="mt-1 text-xs text-muted whitespace-pre-wrap">{curItem.ex}</div>}
          </div>
        )}
        {/* نوار پیشرفت سؤال‌ها */}
        <div className="flex flex-wrap gap-1 pt-1">
          {cur.items.map((it, i) => (
            <span key={i} className={`w-6 h-1.5 rounded-full ${i === itemIdx ? 'bg-primary-solid' : it.ok === true ? 'bg-emerald-500' : it.ok === false ? 'bg-red-400' : 'bg-slate-200 dark:bg-slate-700'}`} />
          ))}
        </div>
      </div>
    </div>
  );
};
