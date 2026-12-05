/**
 * WordFamilyTrainer.tsx — تمرین «خانوادهٔ واژگان» (بازنویسی کامل).
 *
 * منطق: برای هر خانواده، سرشاخه (فعل مصدر) با معنی فارسی نشان داده می‌شود و اعضای دیگر خانواده
 * (فعل‌های هم‌ریشه، صفت، اسم) فقط با معنی فارسی‌شان پرسیده می‌شوند؛ کاربر شکل آلمانی را تایپ می‌کند.
 * اعضایی که معنی فارسی ندارند پرسیده نمی‌شوند (پاسخ‌ناپذیر) و فقط به‌عنوان زمینه نمایش داده می‌شوند.
 *
 * فیلتر دسته: فهرست کشویی با تیک چندتایی (مثل تمرین مترادف و متضاد)، مستقل از «دسته‌های فعال» تنظیمات.
 * اگر دسته‌ای انتخاب شود فقط اعضایی که در همان دسته‌اند پرسیده می‌شوند (بقیه فقط زمینه‌اند).
 * نتیجهٔ هر عضو که واژهٔ واقعیِ کتابخانه باشد در مرور فاصله‌دار ثبت می‌شود (عضو ghost ثبت نمی‌شود).
 *
 * اندازهٔ فونت: متن‌های آلمانی (کادر ورودی، تصحیح) هم‌اندازهٔ سرشاخه (text-2xl)،
 * متن‌های فارسی (معنی‌ها) هم‌اندازهٔ معنی سرشاخه (text-xl).
 */
import React, { useMemo, useRef, useState } from 'react';
import type { Word } from '../types';
import { buildWordFamilies, type FamilyMember, type WordFamily } from '../utils/wordFamily';
import { judgeTyped, type Verdict } from '../utils/synAnt';
import { fullWord } from '../utils/storage';
import { stripHeadAnnotation } from '../data/verbPrep';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a] text-slate-700 dark:text-slate-300'}`;
const toFa = (n: number) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const NONE = '';
const MAX_BLANKS = 6;

const shuffle = <T,>(a: T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

const ROLE_META: Record<'verb' | 'adj' | 'noun', { label: string; box: string; head: string }> = {
  verb: { label: 'فعل (Verb)', box: 'bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-900', head: 'text-blue-700 dark:text-blue-300' },
  adj: { label: 'صفت (Adjektiv)', box: 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-900', head: 'text-emerald-700 dark:text-emerald-300' },
  noun: { label: 'اسم (Nomen)', box: 'bg-purple-50/50 dark:bg-purple-950/20 border-purple-200/60 dark:border-purple-900', head: 'text-purple-700 dark:text-purple-300' }
};

/** پاسخ‌های قابل‌قبول یک عضو: با/بی پرانتز، با/بی sich و placeholderها، و (برای اسم) با آرتیکل */
const answersFor = (m: FamilyMember): string[] => {
  const raw = (m.word.de || '').trim();
  const out = new Set<string>();
  const add = (s: string) => { const t = s.replace(/\s+/g, ' ').trim(); if (t) out.add(t); };
  let bare = raw;
  try { bare = stripHeadAnnotation(raw) || raw; } catch { bare = raw; }
  const noParen = bare.replace(/\s*[（(][^)）]*[)）]?\s*/g, ' ');
  const noLead = noParen.replace(/^(?:sich|etw\.?|etwas|jdn\.?|jmdn\.?|jdm\.?|jmdm\.?)\s+/i, '');
  [raw, bare, noParen, noLead].forEach(add);
  if (m.role === 'noun' && m.word.art) {
    const base = noLead || raw;
    add(`${m.word.art} ${base}`);
  }
  return Array.from(out);
};

/** پاسخ نمایشی (برای نشان‌دادن جواب درست) */
const shownAnswer = (m: FamilyMember): string => (m.role === 'noun' ? fullWord(m.word) : (m.word.de || '').trim());

interface Slot {
  key: string;
  member: FamilyMember;
  answers: string[];
  fa: string;
}
interface Question {
  fam: WordFamily;
  slots: Slot[];
  /** اعضای نمایشی بدون سؤال (فاقد ترجمه یا خارج از دستهٔ انتخاب‌شده یا بیش از سقف جای‌خالی) */
  context: FamilyMember[];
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
}

export const WordFamilyTrainer: React.FC<Props> = ({ words, onRecord, onShowToast, onClose, onOpenHelp }) => {
  const [phase, setPhase] = useState<'setup' | 'quiz' | 'done'>('setup');
  const [count, setCount] = useState(10);
  const [catsOpen, setCatsOpen] = useState(false);
  const [unchecked, setUnchecked] = useState<Set<string>>(() => new Set());

  const families = useMemo(() => buildWordFamilies(words), [words]);

  /** اعضایی که می‌توانند سؤال شوند: غیر سر، دارای ترجمهٔ فارسی */
  const askable = (m: FamilyMember) => m.role !== 'head' && !!(m.fa || m.word.fa || '').trim() && !!(m.word.de || '').trim();
  const catOf = (m: FamilyMember) => m.word.cat || NONE;

  // دسته‌هایی که حداقل یک عضو قابل‌پرسش دارند — مستقل از «دسته‌های فعال» تنظیمات
  const catCounts = useMemo(() => {
    const map = new Map<string, number>();
    families.forEach(f => {
      const seen = new Set<string>();
      f.members.forEach(m => { if (askable(m)) seen.add(catOf(m)); });
      seen.forEach(c => map.set(c, (map.get(c) || 0) + 1));
    });
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fa'));
  }, [families]);

  const selCats = useMemo(
    () => (unchecked.size === 0 ? null : new Set(catCounts.map(c => c[0]).filter(c => !unchecked.has(c)))),
    [unchecked, catCounts]
  );
  const toggleCat = (c: string) => setUnchecked(prev => { const n = new Set(prev); if (n.has(c)) n.delete(c); else n.add(c); return n; });

  const buildQuestion = (fam: WordFamily): Question | null => {
    const eligible = fam.members.filter(m => askable(m) && (!selCats || selCats.has(catOf(m))));
    if (eligible.length === 0) return null;
    const chosen = eligible.length > MAX_BLANKS ? shuffle(eligible).slice(0, MAX_BLANKS) : eligible;
    const chosenKeys = new Set(chosen.map(memberKey));
    const slots: Slot[] = chosen.map(m => ({
      key: memberKey(m),
      member: m,
      answers: answersFor(m),
      fa: (m.fa || m.word.fa || '').trim()
    }));
    const context = fam.members.filter(m => m.role !== 'head' && !chosenKeys.has(memberKey(m)));
    return { fam, slots, context };
  };

  const pool = useMemo(
    () => families.filter(f => f.members.some(m => askable(m) && (!selCats || selCats.has(catOf(m))))),
    [families, selCats]
  );
  const totalBlanks = useMemo(
    () => pool.reduce((s, f) => s + Math.min(MAX_BLANKS, f.members.filter(m => askable(m) && (!selCats || selCats.has(catOf(m)))).length), 0),
    [pool, selCats]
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
    setPhase('quiz');
  };

  const check = () => {
    if (!cur || results) return;
    const res: Record<string, Result> = {};
    let ok = 0;
    let bad = 0;
    const newMissed: Missed[] = [];
    cur.slots.forEach(s => {
      const typed = (inputs[s.key] || '').trim();
      const j = typed ? judgeTyped(typed, { answers: s.answers } as any) : { verdict: 'bad' as Verdict, note: undefined };
      res[s.key] = { verdict: j.verdict, note: (j as any).note };
      if (j.verdict === 'ok' || j.verdict === 'close') ok++; else { bad++; newMissed.push({ head: cur.fam.head, fa: s.fa, answer: shownAnswer(s.member), typed }); }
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
  };

  const focusNext = (key: string) => {
    if (!cur) return;
    const i = cur.slots.findIndex(s => s.key === key);
    const nxt = cur.slots[i + 1];
    if (nxt) inputRefs.current[nxt.key]?.focus();
    else check();
  };

  const header = (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-extrabold text-base"><span>🔄</span><span>خانوادهٔ واژگان</span></div>
      <div className="flex items-center gap-2">
        {onOpenHelp && <button onClick={onOpenHelp} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-sm font-bold" title="راهنمای این تمرین">؟</button>}
        {onClose && <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-red-500 font-bold" title="خروج از تمرین">✕</button>}
      </div>
    </div>
  );

  // ───────── تنظیمات ─────────
  if (phase === 'setup') {
    const catLabel = !selCats ? `همه (${toFa(catCounts.length)})` : selCats.size === 0 ? 'هیچ‌کدام' : `${toFa(selCats.size)} از ${toFa(catCounts.length)}`;
    return (
      <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
        <div className={card + ' space-y-4'}>
          {header}
          <p className="text-xs leading-6 text-[#5d6676] dark:text-[#a3adbd]">
            سرشاخهٔ خانواده (فعل) با معنی نشان داده می‌شود و باید اعضای هم‌خانواده (فعل، صفت، اسم) را از روی معنی فارسی‌شان به آلمانی بنویسید.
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
                  <div className="text-[10px] text-[#5d6676] pt-1">فقط اعضایی که در دستهٔ انتخاب‌شده‌اند پرسیده می‌شوند؛ اعضای دیگر فقط برای زمینه نمایش داده می‌شوند.</div>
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
              : `شروع (${toFa(Math.min(count, pool.length))} خانواده از ${toFa(pool.length)} • ${toFa(totalBlanks)} جای‌خالی)`}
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
  const roles: Array<'verb' | 'adj' | 'noun'> = ['verb', 'adj', 'noun'];
  const slotsOfRole = (r: 'verb' | 'adj' | 'noun') => cur.slots.filter(s => s.member.role === r);
  const contextOfRole = (r: 'verb' | 'adj' | 'noun') => cur.context.filter(m => m.role === r);
  const verdictStyle = (v?: Verdict) =>
    v === 'ok' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
      : v === 'close' ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
        : v === 'bad' ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30'
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1b2029]';
  const hintFor = (s: Slot) => {
    const a = (s.answers[s.answers.length - 1] || '').replace(/^(der|die|das)\s+/i, '');
    return a ? `${a[0]}${'·'.repeat(Math.max(0, a.length - 1))} (${toFa(a.length)})` : '';
  };

  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
      <div className={card + ' space-y-4'}>
        {header}
        <div className="space-y-1.5">
          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className="bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] h-full transition-all duration-300" style={{ width: `${pct}%` }} />
          </div>
          <div className="flex items-center justify-between text-sm text-[#5d6676] dark:text-[#a3adbd]">
            <span className="font-medium">خانوادهٔ {toFa(idx + 1)} از {toFa(queue.length)}</span>
            <span>{toFa(score.ok)} ✓ • {toFa(score.bad)} ✗</span>
          </div>
        </div>

        <div className="flex items-center justify-between bg-slate-50 dark:bg-[#141923] p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-base font-bold text-teal-600 dark:text-teal-400 mb-1">سرشاخهٔ خانواده (Wortfamilie)</div>
            <div className="text-2xl font-extrabold font-sans" dir="ltr">{cur.fam.head}</div>
          </div>
          <div className="text-xl font-extrabold text-[#1f5fbf] dark:text-[#7fb0ff]">{cur.fam.headFa || ''}</div>
        </div>

        <div className="text-lg font-bold text-slate-500 px-1">معادل آلمانی هر معنی را بنویسید:</div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {roles.map(r => {
            const slots = slotsOfRole(r);
            const ctx = contextOfRole(r);
            if (slots.length === 0 && ctx.length === 0) return null;
            const meta = ROLE_META[r];
            return (
              <div key={r} className={`border rounded-2xl p-3 space-y-2 ${meta.box}`}>
                <div className={`text-xl font-bold border-b pb-1 border-slate-300/50 dark:border-slate-700 ${meta.head}`}>{meta.label}</div>
                <div className="space-y-2">
                  {slots.map(s => {
                    const res = results?.[s.key];
                    return (
                      <div key={s.key} className={`rounded-xl border p-2 space-y-1.5 ${verdictStyle(res?.verdict)}`}>
                        <div className="text-xl font-extrabold text-[#1f5fbf] dark:text-[#7fb0ff]">{s.fa}</div>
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
                          className="w-full bg-white dark:bg-[#141923] border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-2xl font-extrabold outline-none font-sans"
                        />
                        {hintOn && !results && <div className="text-xl text-amber-700 dark:text-amber-300 font-mono" dir="ltr">{hintFor(s)}</div>}
                        {res && (
                          <div className="text-2xl space-y-0.5" dir="ltr">
                            <div className={`font-extrabold font-sans ${res.verdict === 'bad' ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                              {res.verdict === 'ok' ? '✓ ' : res.verdict === 'close' ? '≈ ' : '✗ '}{shownAnswer(s.member)}
                            </div>
                            {res.note && <div className="text-xl text-amber-700 dark:text-amber-300" dir="rtl">{res.note}</div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {ctx.map(m => (
                    <div key={memberKey(m)} className="flex items-center justify-between gap-2 text-2xl bg-white/60 dark:bg-[#1b2029]/60 p-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 opacity-80" dir="ltr">
                      <span className="font-extrabold font-sans">{shownAnswer(m)}</span>
                      <span className="text-xl text-slate-500" dir="rtl">{m.fa || m.word.fa}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {!results ? (
          <div className="flex items-center gap-2">
            <button onClick={check} className="flex-1 bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl text-base font-bold shadow-xs">بررسی پاسخ</button>
            <button onClick={() => setHintOn(true)} disabled={hintOn} className={`px-3.5 py-3 rounded-xl text-base font-bold border transition ${hintOn ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'}`}>💡 سرنخ</button>
            <button onClick={check} className="px-3.5 py-3 rounded-xl text-base font-bold border bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700">نمی‌دانم</button>
          </div>
        ) : (
          <button onClick={next} className="w-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl font-bold text-base shadow-md">
            {idx + 1 >= queue.length ? 'پایان ✓' : 'خانوادهٔ بعدی ⬅'}
          </button>
        )}
      </div>
    </div>
  );
};

export default WordFamilyTrainer;
