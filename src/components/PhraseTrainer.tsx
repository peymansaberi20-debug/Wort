/**
 * PhraseTrainer.tsx — تب «Redemittel» (یکپارچه)
 *
 * چهار نوع، همه با یک مجموعهٔ کامل امکانات:
 *   Redemittel · Nomen-Verb · Kollokationen · Redewendungen (اصطلاحات؛ قبلاً در گرامر ← B2 Spezifisch)
 *
 * امکانات هر نوع:
 *   📖 یادگیری: جست‌وجو، فیلتر دسته (و سطح برای اصطلاحات)، «همه / یادگرفته‌ها / نوبت مرور»، 👁 نمایش/پنهان معنی،
 *      🔊 پخش، 💬 چت با معلم، ✏️ ویرایش، 🗑 حذف (با تأیید و قابل‌بازگردانی)، ➕ افزودن، 🖨 برگهٔ A4 (همان PrintPreview برنامه)
 *   🧠 تمرین: Redemittel/NV/Kolloc = جای‌خالی یا تایپ کل عبارت؛ Redewendungen = ۴گزینه‌ای یا تایپ معنی؛ همه با جعبه‌های لایتنر
 * ویرایش‌ها و عبارت‌های تازه در localStorage (PHRASE_USER) ذخیره و همراه پشتیبان/ابر می‌رود؛ بانک پایه دست‌نخورده است.
 * پیشرفت قبلی (PHRASE_SRS و wb_idioms_srs_v1) همان‌طور حفظ می‌شود.
 */
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Pencil, Trash2, Plus, Printer, Eye, EyeOff, X } from 'lucide-react';
import { CATS, KIND_LABEL, type Phrase, type PhraseKind } from '../data/phrasebank';
import { IDIOM_LEVELS } from '../data/idioms';
import { makeCloze, judgeCloze, judgeFull, grade, buildQueue, isLearned, isDue, plain, type PhraseRec, type Verdict } from '../utils/phrases';
import { loadList, saveList, PHRASE_SRS } from '../utils/trainerKit';
import {
  loadUserRecs, mergePhrases, addUserPhrase, updatePhrase, deletePhrase, restorePhrase, restoreAllDeleted,
  deletedCount, isCustom, isEditedBase, type UserRec
} from '../utils/phraseStore';
import { speak } from '../utils/audio';
import { generateWithGemini } from '../utils/ai';
import { hasApiKey } from '../utils/aiProvider';
import { CountChips, LevelChips, PrimaryBtn, PrintPreview, Section, toFa, useConfirm, prG, prFa } from './trainerUI';
import { PhraseEditor, type PhraseDraft } from './PhraseEditor';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a] text-slate-700 dark:text-slate-300'}`;
const inp = 'w-full bg-slate-50 dark:bg-[#141923] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1f5fbf]';
const USE_FA: Record<string, string> = { S: '✍️ نوشتاری', M: '🗣️ گفتاری', SM: '✍️🗣️ نوشتاری و گفتاری' };
const smallBtn = 'w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm flex items-center justify-center';
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/* ───────────── پیشرفت اصطلاحات (سازگار با IdiomTrainer قدیمی؛ پیشرفت قبلی حفظ می‌شود) ───────────── */
const DAY = 86400000;
const IDIOM_SRS_KEY = 'wb_idioms_srs_v1';
const IDIOM_STATS_KEY = 'wb_idioms_stats';
interface IdSrs { streak: number; lastReviewed: number; due: number; graduated: boolean }
interface IdSt { box: number; due: number; ok: number; bad: number }
const SRS_IVLS = [DAY, 3 * DAY, 7 * DAY, 14 * DAY];
const jload = <T,>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) || ''); return v ?? d; } catch { return d; } };
const jsave = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const loadIdSrs = (): Record<string, IdSrs> => jload(IDIOM_SRS_KEY, {});
const recordIdSrs = (id: string, ok: boolean): { srs: Record<string, IdSrs>; graduated: boolean } => {
  const m = loadIdSrs();
  const cur = m[id] || { streak: 0, lastReviewed: 0, due: 0, graduated: false };
  let streak: number; let due: number; let graduated = cur.graduated;
  if (ok) {
    streak = cur.streak + 1;
    due = Date.now() + SRS_IVLS[Math.min(streak - 1, SRS_IVLS.length - 1)];
    if (streak >= 3 && !cur.graduated) graduated = true;
  } else { streak = 0; due = Date.now() + 10 * 60 * 1000; graduated = false; }
  m[id] = { streak, lastReviewed: Date.now(), due, graduated };
  jsave(IDIOM_SRS_KEY, m);
  return { srs: m, graduated };
};
const resetIdSrs = (id: string) => {
  const m = loadIdSrs();
  m[id] = { streak: 0, lastReviewed: 0, due: 0, graduated: false };
  jsave(IDIOM_SRS_KEY, m);
  return m;
};

interface ChatMsg { role: 'user' | 'ai'; text: string }

/* ═══════════════════════════ تمرین Redemittel / NV / Kolloc ═══════════════════════════ */
const PhrasePractice: React.FC<{
  items: Phrase[];
  recs: Record<string, PhraseRec>;
  onGrade: (p: Phrase, ok: boolean) => void;
  onBack: () => void;
  catLabel: (p: Phrase) => string;
  say: (t: string) => void;
}> = ({ items, recs, onGrade, onBack, catLabel, say }) => {
  const requeued = useRef<Set<string>>(new Set());
  const [queue, setQueue] = useState<Phrase[]>(() => buildQueue(items, recs, 10));
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [full, setFull] = useState(false);
  const [sess, setSess] = useState({ ok: 0, bad: 0 });
  const inputRef = useRef<HTMLInputElement>(null);

  const restart = () => {
    requeued.current = new Set();
    setQueue(buildQueue(items, recs, 10)); setIdx(0); setInput(''); setVerdict(null); setSess({ ok: 0, bad: 0 });
  };
  useEffect(() => { if (verdict === null) inputRef.current?.focus(); }, [idx, verdict]);

  const cur = queue[idx];
  const cloze = useMemo(() => (cur ? makeCloze(cur.de) : null), [cur]);

  const record = (p: Phrase, correct: boolean) => {
    onGrade(p, correct);
    setSess(s => ({ ok: s.ok + (correct ? 1 : 0), bad: s.bad + (correct ? 0 : 1) }));
    if (!correct && !requeued.current.has(p.id)) { requeued.current.add(p.id); setQueue(q => [...q, p]); }
  };
  const check = () => {
    if (!cur || !cloze || verdict) return;
    const v = full ? judgeFull(input, cur.de) : judgeCloze(input, cloze, cur.de);
    setVerdict(v);
    record(cur, v !== 'bad');
  };
  const giveUp = () => { if (!cur || verdict) return; setVerdict('bad'); record(cur, false); };
  const next = () => { setIdx(i => i + 1); setInput(''); setVerdict(null); };

  return (
    <div className={card + ' space-y-4'}>
      {queue.length === 0 ? (
        <div className="text-center space-y-2 py-6"><div className="text-4xl">✅</div><div className="font-bold">برای این بخش چیزی سررسید نیست.</div><div className="text-xs text-[#5d6676]">فردا برگرد یا دستهٔ دیگری را انتخاب کن.</div>
          <button onClick={onBack} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">بازگشت</button></div>
      ) : !cur ? (
        <div className="text-center space-y-3 py-4">
          <div className="text-4xl">🎉</div>
          <div className="font-bold">جلسه تمام شد: {sess.ok} درست · {sess.bad} اشتباه</div>
          <div className="flex gap-2 justify-center"><button onClick={restart} className="px-4 py-2 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold">ده کارت دیگر</button><button onClick={onBack} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">بازگشت</button></div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between text-[11px] font-bold text-[#5d6676] dark:text-[#a3adbd]">
            <span dir="ltr">{Math.min(idx + 1, queue.length)} / {queue.length}</span>
            <span>{catLabel(cur)}{cur.use ? ` · ${USE_FA[cur.use]}` : ''}</span>
            <button onClick={() => { setFull(f => !f); setInput(''); }} className={chip(full)}>{full ? 'تایپ کامل' : 'جای‌خالی'}</button>
          </div>
          <div className="text-center text-[17px] font-bold leading-8">{cur.fa}</div>
          <div className="text-lg leading-10 text-left" dir="ltr">
            {full || !cloze ? (
              <input ref={inputRef} value={input} disabled={!!verdict} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (verdict ? next() : check())} placeholder="…" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                className="w-full bg-slate-50 dark:bg-[#141923] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-base" />
            ) : (
              <>
                <span>{cloze.before}</span>
                <input ref={inputRef} value={input} disabled={!!verdict} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (verdict ? next() : check())} placeholder={cloze.hint} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                  style={{ width: `${Math.max(7, cloze.answer.length + 2)}ch` }}
                  className="inline-block mx-1 bg-slate-50 dark:bg-[#141923] border-b-2 border-[#1f5fbf] rounded px-1 text-center text-base" />
                <span>{cloze.after}</span>
              </>
            )}
          </div>
          {verdict ? (
            <div className="space-y-2">
              <div className={`p-3 rounded-xl text-sm font-bold ${verdict === 'ok' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700' : verdict === 'close' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700' : 'bg-rose-50 dark:bg-rose-950/30 text-rose-700'}`}>
                {verdict === 'ok' ? '✅ درست' : verdict === 'close' ? '🟡 تقریباً درست (غلط املایی)' : '❌ اشتباه'}
                <div className="mt-1 text-left font-bold text-slate-900 dark:text-slate-100" dir="ltr">{plain(cur.de)}</div>
                {cur.ex && <div className="mt-1 text-left text-[12px] font-normal text-[#5d6676] dark:text-[#a3adbd]" dir="ltr">„{cur.ex}“</div>}
                {cur.exFa && <div className="mt-1 text-[12px] font-normal text-[#5d6676] dark:text-[#a3adbd]">{cur.exFa}</div>}
              </div>
              <div className="flex gap-2"><button onClick={() => say(cur.de)} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">🔊</button><button onClick={next} className="flex-1 py-2.5 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold">بعدی ▶</button></div>
            </div>
          ) : (
            <div className="flex gap-2"><button onClick={giveUp} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">نمی‌دانم</button><button onClick={check} disabled={!input.trim()} className="flex-1 py-2.5 rounded-xl bg-[#1f5fbf] disabled:opacity-40 text-white text-sm font-bold">بررسی</button></div>
          )}
        </>
      )}
    </div>
  );
};

/* ═══════════════════════════ تمرین Redewendungen (اصطلاحات) ═══════════════════════════ */
const IdiomPractice: React.FC<{
  all: Phrase[];
  srsMap: Record<string, IdSrs>;
  setSrsMap: (m: Record<string, IdSrs>) => void;
  onShowToast: (m: string, isErr?: boolean) => void;
  say: (t: string) => void;
}> = ({ all, srsMap, setSrsMap, onShowToast, say }) => {
  const [fCat, setFCat] = useState('');
  const [fLvl, setFLvl] = useState('');
  const [count, setCount] = useState(8);
  const [pMode, setPMode] = useState<'mc' | 'type'>('mc');
  const [queue, setQueue] = useState<Phrase[]>([]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'q' | 'res'>('q');
  const [typed, setTyped] = useState('');
  const [mcOptions, setMcOptions] = useState<string[]>([]);
  const [mcPick, setMcPick] = useState('');
  const [good, setGood] = useState<boolean | null>(null);
  const [sess, setSess] = useState<{ i: number; ok: number; bad: number } | null>(null);

  const cats = useMemo(() => Array.from(new Set(all.map(i => i.cat))), [all]);
  const filtered = useMemo(() => all.filter(i => (!fCat || i.cat === fCat) && (!fLvl || i.level === fLvl)), [all, fCat, fLvl]);
  const learned = useMemo(() => filtered.filter(i => !!srsMap[i.id]?.graduated), [filtered, srsMap]);
  const dueList = useMemo(() => {
    const now = Date.now();
    return filtered.filter(i => { const s = srsMap[i.id]; if (!s) return true; if (s.graduated) return false; return s.due <= now || s.streak < 3; });
  }, [filtered, srsMap]);

  const buildMc = (c: Phrase) => {
    const distractors = shuffle(all.filter(i => i.id !== c.id).map(i => i.fa).filter(Boolean)).slice(0, 3);
    setMcOptions(shuffle([c.fa, ...distractors]));
  };
  const startSession = () => {
    const now = Date.now();
    const pool = filtered.filter(i => { const s = srsMap[i.id]; if (s?.graduated) return false; if (!s) return true; return s.due <= now || s.streak < 3; });
    if (!pool.length) { onShowToast('اصطلاحی برای تمرین نیست — همهٔ اصطلاحات دانش‌آموخته‌اند.', true); return; }
    const chosen = shuffle(pool).slice(0, count);
    setQueue(chosen); setIdx(0); setSess({ i: 0, ok: 0, bad: 0 }); setPhase('q'); setTyped(''); setMcPick(''); setGood(null);
    if (pMode === 'mc') buildMc(chosen[0]);
  };
  const cur = queue[idx];

  const gradeAnswer = (i: Phrase, ok: boolean) => {
    const stats = jload<Record<string, IdSt>>(IDIOM_STATS_KEY, {});
    const s = { ...(stats[i.id] || { box: 0, due: 0, ok: 0, bad: 0 }) };
    if (ok) { s.ok++; s.box = Math.min(6, s.box + 1); s.due = Date.now() + [0, 1, 2, 4, 8, 16, 32][s.box] * DAY; }
    else { s.bad++; s.box = 0; s.due = Date.now(); }
    jsave(IDIOM_STATS_KEY, { ...stats, [i.id]: s });
    const r = recordIdSrs(i.id, ok); setSrsMap(r.srs);
    if (r.graduated) onShowToast(`🎓 اصطلاح «${i.de}» با ۳ پاسخ درست پیاپی دانش‌آموخته شد!`);
    if (sess) setSess({ ...sess, i: sess.i + 1, ok: sess.ok + (ok ? 1 : 0), bad: sess.bad + (ok ? 0 : 1) });
  };
  const checkMc = (choice: string) => {
    if (!cur || phase === 'res') return;
    setMcPick(choice);
    const ok = choice === cur.fa;
    setGood(ok); setPhase('res'); gradeAnswer(cur, ok);
  };
  const checkTyped = () => {
    if (!cur || phase === 'res' || !typed.trim()) return;
    const ok = typed.trim().toLowerCase() === cur.fa.trim().toLowerCase();
    setGood(ok); setPhase('res'); gradeAnswer(cur, ok);
  };
  const nextQ = () => {
    if (idx + 1 >= queue.length) {
      onShowToast(`تمرین به پایان رسید — ${toFa(sess?.ok || 0)}/${toFa(queue.length)} درست`);
      setQueue([]); setSess(null);
      return;
    }
    const ni = idx + 1;
    setIdx(ni); setPhase('q'); setTyped(''); setMcPick(''); setGood(null);
    if (pMode === 'mc') buildMc(queue[ni]);
  };

  return (
    <>
      <div className={card + ' space-y-3'}>
        <div className="grid grid-cols-3 gap-2 text-center mb-1">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 py-2"><div className="font-extrabold text-lg" dir="ltr">{toFa(filtered.length)}</div><div className="text-[11px]">اصطلاح در فیلتر</div></div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 py-2"><div className="font-extrabold text-lg text-emerald-700" dir="ltr">{toFa(learned.length)}</div><div className="text-[11px]">یاد گرفته</div></div>
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 py-2"><div className="font-extrabold text-lg text-amber-700" dir="ltr">{toFa(dueList.length)}</div><div className="text-[11px]">نوبت مرور</div></div>
        </div>
        <Section n="۱" label="سطح"><LevelChips value={fLvl} onChange={setFLvl} levels={IDIOM_LEVELS} /></Section>
        <Section n="۲" label="دسته">
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => setFCat('')} className={`text-[11px] rounded-full px-2.5 py-1 border ${!fCat ? 'bg-[#1f5fbf] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea]'}`}>همه</button>
            {cats.map(c => <button key={c} onClick={() => setFCat(c)} className={`text-[11px] rounded-full px-2.5 py-1 border ${fCat === c ? 'bg-[#1f5fbf] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea]'}`}>{c}</button>)}
          </div>
        </Section>
        <Section n="۳" label="نوع تمرین">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setPMode('mc')} className={`py-2 rounded-xl text-xs font-bold border ${pMode === 'mc' ? 'bg-[#1f5fbf] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea]'}`}>انتخاب از ۴ گزینه</button>
            <button onClick={() => setPMode('type')} className={`py-2 rounded-xl text-xs font-bold border ${pMode === 'type' ? 'bg-[#1f5fbf] text-white border-transparent' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea]'}`}>تایپ معنی فارسی</button>
          </div>
        </Section>
        <Section n="۴" label="تعداد"><CountChips value={count} onChange={setCount} counts={[5, 8, 10, 12]} /></Section>
        <PrimaryBtn onClick={startSession} label="🚀 شروع تمرین" />
      </div>

      {cur && sess && (
        <div className={card + ' space-y-3'}>
          <div className="flex justify-between text-xs font-bold text-[#5d6676]"><span>سؤال {toFa(idx + 1)} از {toFa(queue.length)}</span><span>درست: {toFa(sess.ok)} • غلط: {toFa(sess.bad)}</span></div>
          <div dir="ltr" className="text-xl md:text-2xl font-extrabold font-sans text-center py-4">{cur.de}</div>
          {cur.ex && <button onClick={() => say(cur.ex || cur.de)} className="mx-auto block text-base mb-3">🔊 پخش مثال</button>}
          {pMode === 'mc' ? (
            <div className="grid grid-cols-1 gap-2">
              {mcOptions.map(opt => (
                <button key={opt} onClick={() => checkMc(opt)} disabled={phase === 'res'}
                  className={`py-3 px-3 rounded-xl text-sm font-bold border text-right ${phase === 'res' && opt === cur.fa ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : phase === 'res' && opt === mcPick ? 'bg-rose-100 border-rose-300 text-rose-800' : 'bg-slate-50 dark:bg-[#141923] border-[#dde1ea] hover:border-[#1f5fbf]'}`}>
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <input dir="rtl" value={typed} onChange={e => setTyped(e.target.value)} disabled={phase === 'res'} onKeyDown={e => { if (e.key === 'Enter') checkTyped(); }} placeholder="معنی فارسی را بنویس…" className={inp + ' text-base'} />
              {phase !== 'res' && <button onClick={checkTyped} disabled={!typed.trim()} className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm disabled:opacity-40">✅ بررسی</button>}
            </div>
          )}
          {phase === 'res' && (
            <div className="space-y-2 mt-3">
              <div className={`p-3 md:p-4 rounded-xl text-sm md:text-base font-bold leading-7 ${good ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                {good ? '✅ درست!' : `❌ پاسخ درست: ${cur.fa}`}
              </div>
              {cur.ex && <div dir="ltr" className="text-sm leading-7 font-sans bg-slate-50 dark:bg-[#141923] p-2 rounded-xl">{cur.ex}</div>}
              {cur.exFa && <div className="text-xs text-[#5d6676] dark:text-[#a3adbd]">{cur.exFa}</div>}
              <button onClick={nextQ} className="w-full h-11 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white font-bold text-sm">{idx + 1 >= queue.length ? 'پایان' : 'بعدی ←'}</button>
            </div>
          )}
        </div>
      )}
    </>
  );
};

/* ═══════════════════════════ کامپوننت اصلی ═══════════════════════════ */
interface PhraseTrainerProps {
  onShowToast?: (m: string, e?: boolean) => void;
  /** نوع اولیه (برای مسیرهای قدیمی اصطلاحات) */
  initialKind?: PhraseKind;
  initialView?: 'learn' | 'practice';
}

export const PhraseTrainer: React.FC<PhraseTrainerProps> = ({ onShowToast, initialKind, initialView }) => {
  const toast = (m: string, e?: boolean) => { if (onShowToast) onShowToast(m, e); };
  const { ask, dialog } = useConfirm();

  const [userRecs, setUserRecs] = useState<UserRec[]>(() => loadUserRecs());
  const phrases = useMemo(() => mergePhrases(userRecs), [userRecs]);

  const [kind, setKind] = useState<PhraseKind>(initialKind || 'redemittel');
  const [cat, setCat] = useState<string>('all');
  const [view, setView] = useState<'learn' | 'practice'>(initialView || 'learn');
  const [search, setSearch] = useState('');
  const [lvl, setLvl] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'learned' | 'due'>('all');
  const [hideMeaning, setHideMeaning] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [editor, setEditor] = useState<{ phrase?: Phrase } | null>(null);
  const [printOpen, setPrintOpen] = useState(false);

  // پیشرفت: عبارت‌ها (PHRASE_SRS) و اصطلاحات (wb_idioms_srs_v1)
  const [recs, setRecs] = useState<Record<string, PhraseRec>>(() => {
    const m: Record<string, PhraseRec> = {};
    loadList<PhraseRec>(PHRASE_SRS).forEach(r => { if (r?.id) m[r.id] = r; });
    return m;
  });
  const [idSrs, setIdSrs] = useState<Record<string, IdSrs>>(() => loadIdSrs());
  const onGrade = (p: Phrase, ok: boolean) => {
    setRecs(prev => {
      const next = { ...prev, [p.id]: grade(prev[p.id], p.id, ok) };
      saveList(PHRASE_SRS, Object.values(next));
      return next;
    });
  };

  // چت با معلم
  const [chatId, setChatId] = useState<string | null>(null);
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  const isIdiom = kind === 'idiom';
  const kindItems = useMemo(() => phrases.filter(p => p.kind === kind), [phrases, kind]);
  const catLabel = (p: Phrase) => (CATS[p.kind] || []).find(c => c.id === p.cat)?.label || (p.kind === 'idiom' ? p.cat : '');
  const say = (t: string) => { try { void speak(plain(t)); } catch { /* ignore */ } };

  const learnedOf = (p: Phrase): boolean => (p.kind === 'idiom' ? !!idSrs[p.id]?.graduated : isLearned(recs[p.id]));
  const dueOf = (p: Phrase): boolean => {
    if (p.kind === 'idiom') { const s = idSrs[p.id]; if (!s) return true; if (s.graduated) return false; return s.due <= Date.now() || s.streak < 3; }
    return isDue(recs[p.id]);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return kindItems.filter(p => {
      if (cat !== 'all' && p.cat !== cat) return false;
      if (isIdiom && lvl && p.level !== lvl) return false;
      if (!q) return true;
      return plain(p.de).toLowerCase().includes(q) || p.fa.includes(search.trim()) || (p.ex || '').toLowerCase().includes(q) || (p.literal || '').includes(search.trim());
    });
  }, [kindItems, cat, lvl, search, isIdiom]);

  const learnedList = useMemo(() => filtered.filter(learnedOf), [filtered, recs, idSrs]);
  const dueList = useMemo(() => filtered.filter(dueOf), [filtered, recs, idSrs]);
  const displayList = listFilter === 'learned' ? learnedList : listFilter === 'due' ? dueList : filtered;
  const gone = deletedCount(userRecs, kind);

  /* ── ویرایش / حذف / افزودن ── */
  const saveEditor = (d: PhraseDraft) => {
    if (editor?.phrase) {
      setUserRecs(updatePhrase(editor.phrase.id, d));
      toast('تغییرات ذخیره شد.');
    } else {
      const r = addUserPhrase({ kind, ...d });
      setUserRecs(r.recs);
      toast('عبارت افزوده شد.');
    }
    setEditor(null);
  };
  const remove = async (p: Phrase) => {
    const custom = isCustom(p.id);
    const ok = await ask(
      'حذف عبارت',
      custom ? `«${plain(p.de)}» برای همیشه حذف شود؟` : `«${plain(p.de)}» از فهرست حذف شود؟ (از «بازگردانی حذف‌شده‌ها» می‌توانی برش گردانی.)`
    );
    if (!ok) return;
    setUserRecs(deletePhrase(p.id));
    toast('حذف شد.');
  };
  const restoreOne = (p: Phrase) => { setUserRecs(restorePhrase(p.id)); toast('به حالت اصلی برگشت.'); };
  const restoreDeleted = () => { setUserRecs(restoreAllDeleted(kind)); toast('عبارت‌های حذف‌شده برگردانده شد.'); };

  /* ── چت با معلم ── */
  const chatPhrase = chatId ? phrases.find(p => p.id === chatId) : undefined;
  const sendChat = async () => {
    if (!chatPhrase || chatBusy) return;
    const q = chatDraft.trim();
    if (!q) return;
    if (!hasApiKey()) { toast('هوش مصنوعی در تنظیمات فعال نیست.', true); return; }
    setChatMsgs(m => [...m, { role: 'user', text: q }]);
    setChatDraft(''); setChatBusy(true);
    try {
      const sys = `تو معلم آلمانی هستی. دربارهٔ ${KIND_LABEL[chatPhrase.kind]} «${plain(chatPhrase.de)}» (به‌معنی: ${chatPhrase.fa}) که در آزمون B2/C1 مهم است، توضیح بده. پاسخ فارسی، کوتاه (۲–۵ جمله)، با مثال آلمانی.`;
      const out = await generateWithGemini(`${sys}\n\nپرسش: ${q}`, { timeoutMs: 60000, retries: 1 });
      setChatMsgs(m => [...m, { role: 'ai', text: String(out || '').trim() }]);
    } catch (e: any) {
      setChatMsgs(m => [...m, { role: 'ai', text: 'خطا: ' + (e?.message || 'پاسخ دریافت نشد.') }]);
    } finally { setChatBusy(false); }
  };

  /* ── برگهٔ A4 (همان PrintPreview برنامه) ── */
  const printTitle = `${KIND_LABEL[kind]} — ${cat === 'all' ? 'همهٔ دسته‌ها' : (CATS[kind] || []).find(c => c.id === cat)?.label || cat}${isIdiom && lvl ? ` (${lvl})` : ''}`;
  const printQuestions = isIdiom ? (
    <ol className="space-y-3">
      {displayList.map((i, n) => (
        <li key={i.id}>
          <div style={prG()} className="font-bold font-sans">{n + 1}. {plain(i.de)}</div>
          {i.literal && <div style={prFa()} className="text-sm text-slate-600">{i.literal}</div>}
        </li>
      ))}
    </ol>
  ) : (
    <ol className="space-y-3">
      {displayList.map((p, n) => (
        <li key={p.id}>
          <div style={prFa()} className="font-bold">{n + 1}. {p.fa}</div>
          <div style={prG()} className="text-slate-400 tracking-widest">…………………………………………………………</div>
        </li>
      ))}
    </ol>
  );
  const printSolutions = isIdiom ? (
    <ol className="space-y-3">
      {displayList.map((i, n) => (
        <li key={i.id}>
          <div style={prG()} className="font-bold font-sans">{n + 1}. {plain(i.de)}</div>
          <div style={prFa()} className="text-sm">معنی: <b>{i.fa}</b></div>
          {i.ex && <div style={prG()} className="text-xs italic">{i.ex}</div>}
          {i.exFa && <div style={prFa()} className="text-xs text-slate-500">{i.exFa}</div>}
        </li>
      ))}
    </ol>
  ) : (
    <ol className="space-y-3">
      {displayList.map((p, n) => (
        <li key={p.id}>
          <div style={prG()} className="font-bold font-sans">{n + 1}. {plain(p.de)}</div>
          <div style={prFa()} className="text-sm">{p.fa}</div>
          {p.ex && <div style={prG()} className="text-xs italic">„{p.ex}“</div>}
          {p.exFa && <div style={prFa()} className="text-xs text-slate-500">{p.exFa}</div>}
        </li>
      ))}
    </ol>
  );

  const startPractice = () => setView('practice');

  return (
    <div className="space-y-3 text-right" dir="rtl">
      {/* انتخاب نوع */}
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] p-1 bg-slate-100 dark:bg-[#141923] rounded-xl border border-[#dde1ea] dark:border-[#333b4a]">
        {(Object.keys(KIND_LABEL) as PhraseKind[]).map(k => (
          <button key={k} onClick={() => { setKind(k); setCat('all'); setLvl(''); setSearch(''); setListFilter('all'); setView('learn'); }}
            className={`flex-1 min-w-[96px] py-2 rounded-lg text-xs font-bold transition ${kind === k ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white shadow' : 'text-slate-700 dark:text-slate-300'}`}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <div className={card + ' space-y-3'}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[12px] text-[#5d6676] dark:text-[#a3adbd] font-bold" dir="ltr">
            {toFa(kindItems.length)} · ✅ {toFa(kindItems.filter(learnedOf).length)} · 🔁 {toFa(kindItems.filter(dueOf).length)} due
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setView('learn')} className={chip(view === 'learn')}>📖 یادگیری</button>
            <button onClick={startPractice} className={chip(view === 'practice')}>🧠 تمرین</button>
          </div>
        </div>
        {view === 'learn' && (CATS[kind] || []).length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] pb-0.5">
            <button onClick={() => setCat('all')} className={chip(cat === 'all')}>همه</button>
            {(CATS[kind] || []).map(c => <button key={c.id} onClick={() => setCat(c.id)} className={chip(cat === c.id)}>{c.label}</button>)}
          </div>
        )}
      </div>

      {/* ───────── یادگیری ───────── */}
      {view === 'learn' && (
        <>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'all' as const, label: 'همه', icon: '📚', count: filtered.length },
              { id: 'learned' as const, label: 'یادگرفته‌ها', icon: '🎓', count: learnedList.length },
              { id: 'due' as const, label: 'نوبت مرور', icon: '🔁', count: dueList.length }
            ]).map(opt => (
              <button key={opt.id} onClick={() => setListFilter(opt.id)}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition flex flex-col items-center gap-0.5 ${listFilter === opt.id ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white border-transparent shadow' : 'bg-white dark:bg-[#1b2029] border-[#dde1ea] dark:border-[#333b4a] text-[#5d6676] dark:text-[#a3adbd]'}`}>
                <span className="text-base leading-none">{opt.icon}</span>
                <span>{opt.label}</span>
                <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${listFilter === opt.id ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-[#5d6676]'}`}>{toFa(opt.count)}</span>
              </button>
            ))}
          </div>

          <div className={card + ' !p-3 space-y-2'}>
            <input dir="rtl" className={inp} placeholder="جست‌وجو (آلمانی، فارسی یا مثال)…" value={search} onChange={e => setSearch(e.target.value)} />
            {isIdiom && (
              <select className={inp} value={lvl} onChange={e => setLvl(e.target.value)}>
                <option value="">همهٔ سطوح</option>
                {IDIOM_LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            )}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <b className="text-sm">{toFa(displayList.length)} مورد</b>
              <div className="flex items-center gap-1.5">
                <button onClick={() => { setHideMeaning(h => !h); setRevealed(new Set()); }}
                  title={hideMeaning ? 'نمایش معنی‌ها' : 'پنهان‌کردن معنی‌ها (برای مرور)'}
                  className={`h-9 px-2.5 rounded-lg border text-xs font-bold flex items-center gap-1 ${hideMeaning ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 text-amber-700' : 'border-[#dde1ea] dark:border-[#333b4a]'}`}>
                  {hideMeaning ? <EyeOff size={14} /> : <Eye size={14} />} معنی
                </button>
                <button onClick={() => setEditor({})} title="افزودن عبارت تازه" className="h-9 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"><Plus size={14} /> افزودن</button>
                <button onClick={() => setPrintOpen(true)} disabled={!displayList.length} title="برگهٔ A4" className="w-9 h-9 rounded-lg bg-[#1f5fbf] text-white flex items-center justify-center disabled:opacity-40"><Printer size={15} /></button>
              </div>
            </div>
            {gone > 0 && (
              <button onClick={restoreDeleted} className="text-[11px] font-bold text-[#1f5fbf] dark:text-[#7fb0ff] underline">↩ بازگردانی {toFa(gone)} عبارت حذف‌شده</button>
            )}
          </div>

          <div className="space-y-2">
            {displayList.length === 0 ? (
              <div className={card + ' text-center text-xs text-[#5d6676] py-6'}>موردی با این فیلتر پیدا نشد.</div>
            ) : displayList.map(p => {
              const shown = !hideMeaning || revealed.has(p.id);
              const learned = learnedOf(p);
              const edited = isEditedBase(userRecs, p.id);
              const custom = isCustom(p.id);
              return (
                <div key={p.id} className={card + ' !p-3 space-y-1'}>
                  <div className="font-bold text-[15px] leading-7 text-left" dir="ltr">{plain(p.de)}</div>
                  {shown && (
                    <>
                      <div className="text-[13px] leading-6 text-slate-700 dark:text-slate-300">{p.fa}</div>
                      {p.literal && p.literal !== p.fa && <div className="text-[11px] text-[#5d6676] dark:text-[#a3adbd]">ترجمهٔ تحت‌اللفظی: {p.literal}</div>}
                      {p.ex && <div className="text-[12px] leading-6 text-[#5d6676] dark:text-[#a3adbd] text-left" dir="ltr">„{p.ex}“</div>}
                      {p.exFa && <div className="text-[11px] text-[#5d6676] dark:text-[#a3adbd]">{p.exFa}</div>}
                    </>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex gap-1.5 flex-wrap text-[10px] font-bold text-[#5d6676] dark:text-[#a3adbd]">
                      {p.use && <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">{USE_FA[p.use]}</span>}
                      {p.level && <span className={`px-2 py-0.5 rounded-full ${p.level === 'C1' ? 'bg-purple-100 text-purple-800' : p.level === 'B2' ? 'bg-violet-100 text-violet-800' : 'bg-blue-100 text-blue-800'}`}>{p.level}</span>}
                      {isIdiom && catLabel(p) && <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">{catLabel(p)}</span>}
                      {learned && <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700">✅ یاد گرفته</span>}
                      {!learned && !isIdiom && dueOf(p) && <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700">🔁 سررسید</span>}
                      {custom && <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700">✍️ من</span>}
                      {edited && <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700">ویرایش‌شده</span>}
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {hideMeaning && (
                        <button onClick={() => setRevealed(prev => { const n = new Set(prev); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} className={smallBtn} aria-label="نمایش/پنهان معنی">
                          {shown ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      )}
                      <button onClick={() => say(p.de)} aria-label="پخش" className={smallBtn}>🔊</button>
                      <button onClick={() => { setChatId(p.id); setChatMsgs([]); setChatDraft(''); }} aria-label="چت با معلم" className={smallBtn}>💬</button>
                      <button onClick={() => setEditor({ phrase: p })} aria-label="ویرایش" className={smallBtn}><Pencil size={14} /></button>
                      <button onClick={() => void remove(p)} aria-label="حذف" className={smallBtn + ' text-red-600'}><Trash2 size={14} /></button>
                      {edited && <button onClick={() => restoreOne(p)} aria-label="بازگشت به اصل" title="بازگشت به حالت اصلی" className={smallBtn + ' text-[11px] font-bold'}>↩</button>}
                      {isIdiom && learned && (
                        <button onClick={() => { setIdSrs(resetIdSrs(p.id)); toast(`«${p.de}» به صف تمرین بازگشت.`); }} className="text-[10px] font-bold px-2 h-8 rounded-lg border border-[#1f5fbf]/40 text-[#1f5fbf]" title="بازگشت به صف تمرین">🔁</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ───────── تمرین ───────── */}
      {view === 'practice' && (
        isIdiom ? (
          <IdiomPractice all={kindItems} srsMap={idSrs} setSrsMap={setIdSrs} onShowToast={toast} say={say} />
        ) : (
          <PhrasePractice key={kind + ':' + cat} items={filtered} recs={recs} onGrade={onGrade} onBack={() => setView('learn')} catLabel={catLabel} say={say} />
        )
      )}

      {/* ویرایشگر */}
      {editor && (
        <PhraseEditor
          kind={kind}
          initial={editor.phrase}
          defaultCat={cat}
          onSave={saveEditor}
          onClose={() => setEditor(null)}
        />
      )}

      {/* چت با معلم */}
      {chatPhrase && (
        <div className="fixed inset-0 z-[1000] bg-black/50 flex items-center justify-center p-3" onClick={e => { if (e.target === e.currentTarget) setChatId(null); }}>
          <div className="bg-white dark:bg-[#1b2029] rounded-2xl border border-[#dde1ea] dark:border-[#333b4a] w-full max-w-md max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-3 border-b border-[#dde1ea] dark:border-[#333b4a]">
              <b className="text-sm" dir="ltr">💬 {plain(chatPhrase.de)}</b>
              <button onClick={() => setChatId(null)} className="text-red-500" aria-label="بستن"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2 text-sm">
              {chatMsgs.length === 0 && <p className="text-xs text-[#5d6676]">پرسشت را دربارهٔ این عبارت بنویس — معلم تو پاسخ می‌دهد.</p>}
              {chatMsgs.map((m, i) => <div key={i} className={`p-2 rounded-xl text-xs leading-6 ${m.role === 'user' ? 'bg-[#1f5fbf] text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{m.text}</div>)}
              {chatBusy && <div className="text-xs text-[#5d6676]">🤖 در حال پاسخ…</div>}
            </div>
            <div className="p-3 border-t border-[#dde1ea] dark:border-[#333b4a] flex gap-2">
              <input dir="rtl" value={chatDraft} onChange={e => setChatDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') void sendChat(); }} placeholder="پرسش…" className={inp + ' flex-1'} />
              <button onClick={() => void sendChat()} disabled={chatBusy || !chatDraft.trim()} className="px-4 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold disabled:opacity-40">ارسال</button>
            </div>
          </div>
        </div>
      )}

      {/* پرینت — همان سیستم چاپ یکدست برنامه */}
      {printOpen && (
        <PrintPreview
          open
          onClose={() => setPrintOpen(false)}
          title={<span>{printTitle}</span>}
          docTitle={KIND_LABEL[kind]}
          meta={<>{toFa(displayList.length)} مورد</>}
          questions={printQuestions}
          solutions={printSolutions}
        />
      )}

      {dialog}
    </div>
  );
};
