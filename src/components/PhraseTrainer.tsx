/**
 * PhraseTrainer.tsx — تب «Redemittel»: بانک عبارت‌های Schreiben/Sprechen + Nomen-Verb-Verbindungen + Kollokationen
 * یادگیری (فهرست با ترجمه و مثال) + تمرین بازیابی فعال (جای‌خالی یا تایپ کل عبارت) با جعبه‌های لایتنر.
 * پیشرفت در localStorage (کلید PHRASE_SRS) ذخیره و همراه پشتیبان/همگام‌سازی می‌شود.
 */
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { PHRASES, CATS, KIND_LABEL, type Phrase, type PhraseKind } from '../data/phrasebank';
import { makeCloze, judgeCloze, judgeFull, grade, buildQueue, isLearned, isDue, plain, type PhraseRec, type Verdict } from '../utils/phrases';
import { loadList, saveList, PHRASE_SRS } from '../utils/trainerKit';
import { speak } from '../utils/audio';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a] text-slate-700 dark:text-slate-300'}`;
const USE_FA: Record<string, string> = { S: '✍️ نوشتاری', M: '🗣️ گفتاری', SM: '✍️🗣️ نوشتاری و گفتاری' };

export const PhraseTrainer: React.FC<{ onShowToast?: (m: string, e?: boolean) => void }> = () => {
  const [kind, setKind] = useState<PhraseKind>('redemittel');
  const [cat, setCat] = useState<string>('all');
  const [view, setView] = useState<'learn' | 'practice'>('learn');
  const [recs, setRecs] = useState<Record<string, PhraseRec>>(() => {
    const m: Record<string, PhraseRec> = {};
    loadList<PhraseRec>(PHRASE_SRS).forEach(r => { if (r?.id) m[r.id] = r; });
    return m;
  });
  const persist = (next: Record<string, PhraseRec>) => { setRecs(next); saveList(PHRASE_SRS, Object.values(next)); };

  const items = useMemo(() => PHRASES.filter(p => p.kind === kind && (cat === 'all' || p.cat === cat)), [kind, cat]);
  const stats = useMemo(() => {
    const all = PHRASES.filter(p => p.kind === kind);
    return { total: all.length, learned: all.filter(p => isLearned(recs[p.id])).length, due: all.filter(p => isDue(recs[p.id])).length };
  }, [kind, recs]);

  // ───────── جلسهٔ تمرین ─────────
  const [queue, setQueue] = useState<Phrase[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [full, setFull] = useState(false);
  const [sess, setSess] = useState({ ok: 0, bad: 0 });
  const requeued = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  const start = () => {
    requeued.current = new Set();
    setQueue(buildQueue(items, recs, 10));
    setIdx(0); setInput(''); setVerdict(null); setSess({ ok: 0, bad: 0 });
    setView('practice');
  };
  useEffect(() => { if (view === 'practice' && verdict === null) inputRef.current?.focus(); }, [idx, view, verdict]);

  const cur = queue[idx];
  const cloze = useMemo(() => (cur ? makeCloze(cur.de) : null), [cur]);

  const record = (p: Phrase, correct: boolean) => {
    persist({ ...recs, [p.id]: grade(recs[p.id], p.id, correct) });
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

  const catLabel = (p: Phrase) => CATS[p.kind].find(c => c.id === p.cat)?.label || '';
  const say = (t: string) => { try { void speak(plain(t)); } catch { /* ignore */ } };

  return (
    <div className="space-y-3 text-right" dir="rtl">
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] p-1 bg-slate-100 dark:bg-[#141923] rounded-xl border border-[#dde1ea] dark:border-[#333b4a]">
        {(Object.keys(KIND_LABEL) as PhraseKind[]).map(k => (
          <button key={k} onClick={() => { setKind(k); setCat('all'); setView('learn'); }}
            className={`flex-1 min-w-[96px] py-2 rounded-lg text-xs font-bold transition ${kind === k ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white shadow' : 'text-slate-700 dark:text-slate-300'}`}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>

      <div className={card + ' space-y-3'}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[12px] text-[#5d6676] dark:text-[#a3adbd] font-bold" dir="ltr">
            {stats.total} · ✅ {stats.learned} · 🔁 {stats.due} due
          </div>
          <div className="flex gap-1.5">
            <button onClick={() => setView('learn')} className={chip(view === 'learn')}>📖 یادگیری</button>
            <button onClick={start} className={chip(view === 'practice')}>🧠 تمرین</button>
          </div>
        </div>
        {CATS[kind].length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] pb-0.5">
            <button onClick={() => setCat('all')} className={chip(cat === 'all')}>همه</button>
            {CATS[kind].map(c => <button key={c.id} onClick={() => setCat(c.id)} className={chip(cat === c.id)}>{c.label}</button>)}
          </div>
        )}
      </div>

      {view === 'learn' && (
        <div className="space-y-2">
          {items.map(p => {
            const r = recs[p.id];
            return (
              <div key={p.id} className={card + ' !p-3 space-y-1'}>
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-[15px] leading-7 text-left flex-1" dir="ltr">{plain(p.de)}</div>
                  <button onClick={() => say(p.de)} aria-label="پخش" className="shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-sm">🔊</button>
                </div>
                <div className="text-[13px] leading-6 text-slate-700 dark:text-slate-300">{p.fa}</div>
                {p.ex && <div className="text-[12px] leading-6 text-[#5d6676] dark:text-[#a3adbd] text-left" dir="ltr">„{p.ex}“</div>}
                <div className="flex gap-1.5 text-[10px] font-bold text-[#5d6676] dark:text-[#a3adbd]">
                  {p.use && <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">{USE_FA[p.use]}</span>}
                  {r && isLearned(r) && <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700">✅ یاد گرفته</span>}
                  {r && !isLearned(r) && isDue(r) && <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700">🔁 سررسید</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'practice' && (
        <div className={card + ' space-y-4'}>
          {queue.length === 0 ? (
            <div className="text-center space-y-2 py-6"><div className="text-4xl">✅</div><div className="font-bold">برای این بخش چیزی سررسید نیست.</div><div className="text-xs text-[#5d6676]">فردا برگرد یا دستهٔ دیگری را انتخاب کن.</div></div>
          ) : !cur ? (
            <div className="text-center space-y-3 py-4">
              <div className="text-4xl">🎉</div>
              <div className="font-bold">جلسه تمام شد: {sess.ok} درست · {sess.bad} اشتباه</div>
              <div className="flex gap-2 justify-center"><button onClick={start} className="px-4 py-2 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold">ده کارت دیگر</button><button onClick={() => setView('learn')} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">بازگشت</button></div>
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
                  </div>
                  <div className="flex gap-2"><button onClick={() => say(cur.de)} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">🔊</button><button onClick={next} className="flex-1 py-2.5 rounded-xl bg-[#1f5fbf] text-white text-sm font-bold">بعدی ▶</button></div>
                </div>
              ) : (
                <div className="flex gap-2"><button onClick={giveUp} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">نمی‌دانم</button><button onClick={check} disabled={!input.trim()} className="flex-1 py-2.5 rounded-xl bg-[#1f5fbf] disabled:opacity-40 text-white text-sm font-bold">بررسی</button></div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
