/**
 * KompositaTrainer.tsx — تمرین «Komposita» (واژه‌های مرکب + آرتیکل)، مطابق برگهٔ کتاب:
 *   «Bilden Sie sinnvolle Komposita und ergänzen Sie den Artikel» — یک بخش از واژه داده می‌شود (…vertrag / Freizeit…)،
 *   بخش دیگر و آرتیکل را بنویس. چند پاسخ درست ممکن است؛ هر پاسخ معتبرِ بانک قبول است.
 *
 * سه تب:
 *   ✍️ تمرین  — برگهٔ N‌ردیفه از بانک (انتخاب منبع/موضوع/تعداد) یا «ساخت با هوش مصنوعی»؛ بررسی همه، سرنخ، نمایش پاسخ،
 *               بررسی پاسخِ نامشخص با AI (اگر معتبر بود به بانک اضافه می‌شود)، چاپ A4 (سؤال + پاسخنامه)
 *   🏦 بانک   — بانک داخلی (۱۱ برگهٔ کتاب) + افزوده‌های من + ساخته‌شده‌ها با AI؛ جستجو، افزودن دستی (با کمک AI)، حذف
 *   🗂 ذخیره‌شده‌ها — همهٔ برگه‌ها (از جمله ساخته‌شده با AI) خودکار ذخیره می‌شوند: ادامه/مشاهده، آزمون دوباره، چاپ، حذف
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExerciseHeader } from './ExerciseHeader';
import { ArchiveRow, ArcBtn, CountChips, LevelChips, MiniChip, PrimaryBtn, PrintPreview, Section, TopicInput, faDate, prFa, prG, toFa, useConfirm } from './trainerUI';
import { card, chip, inp } from './ui';
import { showToast } from '../utils/feedback';
import { describeAiError, hasApiKey } from '../utils/aiProvider';
import { loadList, saveList } from '../utils/trainerKit';
import { recordPractice } from '../utils/practiceTracker';
import { KOMP_TOPICS } from '../data/kompositaBank';
import {
  AI_TOPIC, ARTS, KOMP_EVENT, KOMP_HIST_KEY, KOMP_LEVELS, USER_TOPIC,
  addUserItems, addVerifiedSol, allItems, fits, generateKompItems, generateSolsFor, judge, missingPart,
  nk, nkLoose, parseSol, removeUserItem, scoreOf, topicTitle, uid, uniqueItems, verifyCompound,
  type Art, type KItem, type KPos, type KSol, type KVerdict,
} from '../utils/komposita';

/* ───────────── مدل برگه ───────────── */
interface Row {
  itemId: string; pos: KPos; given: string; topic: string; sols: KSol[];
  art?: string; typed?: string; verdict?: KVerdict; full?: string;
  hinted?: boolean; hint?: string; shown?: boolean; aiNote?: string;
}
interface Sheet {
  id: string; ts: number; title: string; ai: boolean; example: string;
  rows: Row[]; checked: boolean; score?: number;
}
const MAX_HIST = 30;
const loadHist = (): Sheet[] => loadList<Sheet>(KOMP_HIST_KEY).filter(s => s && s.id && Array.isArray(s.rows));
const saveHist = (h: Sheet[]) => saveList(KOMP_HIST_KEY, h.slice(0, MAX_HIST));

const shuffle = <T,>(a: T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const fmt = (n: number) => toFa(Number.isInteger(n) ? n : n.toFixed(1));
const cleanRow = (r: Row): Row => ({ itemId: r.itemId, pos: r.pos, given: r.given, topic: r.topic, sols: r.sols });
const rowFrom = (it: KItem): Row => ({ itemId: it.id, pos: it.pos, given: it.given, topic: it.topic, sols: it.sols });
const exampleFor = (topics: string[]): string => {
  const pool = topics.length ? KOMP_TOPICS.filter(t => topics.includes(t.id)) : KOMP_TOPICS;
  const t = pool.length ? pool[Math.floor(Math.random() * pool.length)] : KOMP_TOPICS[0];
  return t.ex;
};

const verdictCls = (v?: KVerdict): string =>
  v === 'ok' || v === 'close' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
    : v === 'art' || v === 'unknown' ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
      : v === 'bad' ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/30'
        : 'border-line bg-card';

const ArtPicker: React.FC<{ value?: string; onChange: (a: Art) => void; disabled?: boolean }> = ({ value, onChange, disabled }) => (
  <span className="inline-flex gap-1" dir="ltr">
    {ARTS.map(a => (
      <button key={a} type="button" disabled={disabled} onClick={() => onChange(a)} aria-pressed={value === a}
        className={`px-2 py-1.5 rounded-lg text-xs font-bold border transition disabled:opacity-70 ${value === a ? 'bg-primary-solid text-white border-transparent' : 'bg-slate-50 dark:bg-sunken border-line text-ink'}`}>
        {a}
      </button>
    ))}
  </span>
);

const SolList: React.FC<{ sols: KSol[]; limit?: number }> = ({ sols, limit = 6 }) => (
  <div className="flex flex-wrap gap-1.5" dir="ltr">
    {sols.slice(0, limit).map(s => (
      <span key={s.word} className="text-xs rounded-lg bg-white/70 dark:bg-slate-800/60 border border-line px-2 py-1 font-sans">
        <b>{s.art}</b> {s.word}{s.fa ? <span dir="rtl" className="text-muted"> — {s.fa}</span> : null}
      </span>
    ))}
  </div>
);

/* ───────────── کامپوننت اصلی ───────────── */
interface Props { onClose?: () => void; onOpenHelp?: () => void }
type Tab = 'practice' | 'bank' | 'saved';

export const KompositaTrainer: React.FC<Props> = ({ onClose, onOpenHelp }) => {
  const { ask } = useConfirm();
  const [tab, setTab] = useState<Tab>('practice');
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const h = () => setVer(v => v + 1);
    window.addEventListener(KOMP_EVENT, h);
    return () => window.removeEventListener(KOMP_EVENT, h);
  }, []);

  const [hist, setHist] = useState<Sheet[]>(() => loadHist());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [printSheet, setPrintSheet] = useState<Sheet | null>(null);

  /* هر تغییر برگه → ذخیرهٔ خودکار در آرشیو */
  const upsert = (s: Sheet) => {
    setHist(h => { const n = [s, ...h.filter(x => x.id !== s.id)]; saveHist(n); return n.slice(0, MAX_HIST); });
  };
  const update = (fn: (s: Sheet) => Sheet) => {
    setSheet(cur => { if (!cur) return cur; const n = fn(cur); upsert(n); return n; });
  };
  const openSheet = (s: Sheet) => { setSheet(s); setTab('practice'); };
  const startSheet = (rows: Row[], title: string, ai: boolean, example: string) => {
    const s: Sheet = { id: uid(), ts: Date.now(), title, ai, example, rows, checked: false };
    upsert(s); setSheet(s); setTab('practice');
    window.scrollTo?.({ top: 0 });
  };

  /* ───────── تنظیمات شروع ───────── */
  const [srcBank, setSrcBank] = useState(true);
  const [srcMine, setSrcMine] = useState(true);
  const [srcAi, setSrcAi] = useState(true);
  const [topics, setTopics] = useState<Set<string>>(() => new Set());
  const [count, setCount] = useState(10);
  const [aiTopic, setAiTopic] = useState('');
  const [aiLevel, setAiLevel] = useState('B1');
  const [aiCount, setAiCount] = useState(10);
  const [busy, setBusy] = useState(false);

  const items = useMemo(() => uniqueItems(allItems()), [ver]);
  const pool = useMemo(() => items.filter(it =>
    (it.src === 'seed' ? srcBank : it.src === 'user' ? srcMine : srcAi) &&
    (it.src !== 'seed' || topics.size === 0 || topics.has(it.topic))), [items, srcBank, srcMine, srcAi, topics]);

  const startFromBank = () => {
    if (!pool.length) { showToast('در این انتخاب هیچ ردیفی در بانک نیست.'); return; }
    const chosen = shuffle(pool).slice(0, count);
    const label = topics.size === 1 ? topicTitle([...topics][0]) : topics.size > 1 ? `${toFa(topics.size)} موضوع` : 'ترکیبی';
    startSheet(chosen.map(rowFrom), `Komposita — ${label}`, false, exampleFor([...topics]));
  };

  const startAi = async () => {
    if (!hasApiKey()) { showToast('برای ساخت با هوش مصنوعی اول کلید معلم را در تنظیمات وارد کن.'); return; }
    setBusy(true);
    try {
      const made = await generateKompItems(aiTopic.trim(), aiLevel, aiCount);
      addUserItems(made);                               // ذخیره در بانک (برچسب AI)
      const fresh = uniqueItems(allItems());
      const rows: Row[] = [];
      made.forEach(m => {
        const it = fresh.find(x => x.pos === m.pos && nk(x.given) === nk(m.given));
        if (it) rows.push(rowFrom(it));
      });
      if (!rows.length) throw new Error('ردیف معتبری ساخته نشد.');
      startSheet(rows, `Komposita AI — ${aiTopic.trim() || 'ترکیبی'} (${aiLevel})`, true, exampleFor([]));
      showToast(`${toFa(rows.length)} ردیف ساخته و در بانک ذخیره شد.`);
    } catch (e) { showToast(describeAiError(e)); }
    setBusy(false);
  };

  /* ───────── کار با برگه ───────── */
  const setRow = (i: number, patch: Partial<Row>) =>
    update(s => ({ ...s, rows: s.rows.map((r, k) => (k === i ? { ...r, ...patch } : r)) }));

  const hintFor = (i: number) => {
    const r = sheet!.rows[i];
    const sol = r.sols[0];
    if (!sol) return;
    const miss = missingPart(r.pos, r.given, sol.word);
    setRow(i, { hinted: true, hint: `${sol.art} · ${cap(miss).slice(0, 2)}…` });
  };

  const checkAll = () => {
    if (!sheet) return;
    const rows = sheet.rows.map(r => {
      if (r.shown) return { ...r, verdict: 'bad' as KVerdict, full: '' };
      const j = judge(r, r.art || '', r.typed || '');
      return { ...r, verdict: j.verdict, full: j.full };
    });
    const score = rows.reduce((n, r) => n + scoreOf(r.verdict, r.hinted), 0);
    const s: Sheet = { ...sheet, rows, checked: true, score };
    upsert(s); setSheet(s);
    recordPractice(1);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const verifyAi = async (i: number) => {
    if (!sheet) return;
    const r = sheet.rows[i];
    if (!r.full) return;
    if (!hasApiKey()) { showToast('برای بررسی با هوش مصنوعی کلید معلم لازم است.'); return; }
    setRow(i, { aiNote: '⏳ در حال بررسی…' });
    try {
      const res = await verifyCompound(cap(r.full));
      if (res.valid && res.art && fits(r.pos, r.given, r.full)) {
        const sol: KSol = { art: res.art, word: cap(r.full), ...(res.fa ? { fa: res.fa } : {}) };
        addVerifiedSol({ id: r.itemId }, sol);
        const sols = [...r.sols, sol];
        const j = judge({ pos: r.pos, given: r.given, sols }, r.art || '', r.typed || '');
        update(s => {
          const rows = s.rows.map((x, k) => (k === i ? { ...x, sols, verdict: j.verdict, aiNote: `🤖 معتبر است و به بانک اضافه شد${res.fa ? ' — ' + res.fa : ''}` } : x));
          return { ...s, rows, score: rows.reduce((n, y) => n + scoreOf(y.verdict, y.hinted), 0) };
        });
      } else {
        update(s => {
          const rows = s.rows.map((x, k) => (k === i ? { ...x, verdict: 'bad' as KVerdict, aiNote: `🤖 ${res.why || 'این واژه معتبر نیست.'}` } : x));
          return { ...s, rows, score: rows.reduce((n, y) => n + scoreOf(y.verdict, y.hinted), 0) };
        });
      }
    } catch (e) { setRow(i, { aiNote: describeAiError(e) }); }
  };

  const retake = (s: Sheet) => {
    const n: Sheet = { ...s, id: uid(), ts: Date.now(), checked: false, score: undefined, rows: s.rows.map(cleanRow) };
    upsert(n); setSheet(n); setTab('practice'); window.scrollTo?.({ top: 0 });
  };
  const del = async (s: Sheet) => {
    if (!(await ask('حذف برگه', 'این برگهٔ ذخیره‌شده حذف شود؟'))) return;
    setHist(h => { const n = h.filter(x => x.id !== s.id); saveHist(n); return n; });
    if (sheet?.id === s.id) setSheet(null);
  };

  const focusNext = (i: number) => {
    const el = document.querySelector<HTMLInputElement>(`[data-kin="${i + 1}"]`);
    if (el) el.focus(); else (document.activeElement as HTMLElement | null)?.blur?.();
  };

  /* ───────── چاپ ───────── */
  const printNode = (() => {
    const s = printSheet;
    if (!s) return null;
    const blank = (w: number) => <span style={{ display: 'inline-block', width: w, borderBottom: '1px solid #000', height: 16 }} />;
    const questions = (
      <>
        <p style={prG({ fontSize: 12, fontWeight: 700, marginBottom: 4 })}>Bilden Sie sinnvolle Komposita und ergänzen Sie den Artikel:</p>
        <p style={prG({ fontSize: 11, color: '#444', marginBottom: 12 })}>Beispiel: {s.example}</p>
        {s.rows.map((r, i) => (
          <div key={i} style={{ ...prG({ fontSize: 13, marginBottom: 12 }), breakInside: 'avoid', pageBreakInside: 'avoid', display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <span style={{ width: 24 }}>{i + 1}.</span>
            {blank(46)}
            {r.pos === 'e' ? <>{blank(150)}<b>{r.given}</b></> : <><b>{r.given}</b>{blank(150)}</>}
          </div>
        ))}
      </>
    );
    const solutions = (
      <>
        {s.rows.map((r, i) => (
          <div key={i} style={{ ...prG({ fontSize: 11.5, marginBottom: 6, lineHeight: 1.7 }), breakInside: 'avoid' }}>
            <b>{i + 1}.</b> {r.sols.map(x => `${x.art} ${x.word}`).join(' / ')}
          </div>
        ))}
        <p style={prFa({ fontSize: 10, color: '#555', marginTop: 8 })}>هر واژهٔ مرکب معتبر دیگری که با بخش داده‌شده ساخته شود هم درست است.</p>
      </>
    );
    return (
      <PrintPreview open onClose={() => setPrintSheet(null)}
        title={<span>🧱 Komposita — واژه‌های مرکب</span>}
        docTitle={`Komposita — ${s.rows.length} Zeilen`}
        meta={<>{toFa(s.rows.length)} ردیف · {faDate(s.ts)} · نام و تاریخ: ...........................</>}
        questions={questions} solutions={solutions} />
    );
  })();

  /* ───────── رندر: تب تمرین ───────── */
  const renderSheet = (s: Sheet) => {
    const n = s.rows.length;
    const answered = s.rows.filter(r => (r.typed || '').trim()).length;
    return (
      <div className="space-y-3">
        {s.checked && (
          <div className={`${card} text-center space-y-2`}>
            <div className="text-3xl">{(s.score ?? 0) >= n * 0.8 ? '🎉' : (s.score ?? 0) >= n * 0.5 ? '👍' : '💪'}</div>
            <div className="text-lg font-extrabold">{fmt(s.score ?? 0)} از {toFa(n)}</div>
            <p className="text-xs text-muted">نیم‌نمره: واژه درست ولی آرتیکل غلط/خالی، یا استفاده از سرنخ.</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button onClick={() => retake(s)} className={chip(false)}>🔁 دوباره همین برگه</button>
              <button onClick={() => setSheet(null)} className={chip(true)}>🧱 برگهٔ جدید</button>
              <button onClick={() => setPrintSheet(s)} className={chip(false)}>🖨 چاپ</button>
            </div>
          </div>
        )}

        <div className={`${card} space-y-1`}>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-sm font-extrabold" dir="ltr">Bilden Sie sinnvolle Komposita und ergänzen Sie den Artikel:</div>
            {s.ai && <MiniChip tone="blue">🤖 AI</MiniChip>}
          </div>
          <div className="text-xs text-muted" dir="ltr">Beispiel: {s.example}</div>
          <div className="text-2xs text-muted">آرتیکل را انتخاب کن و بخش جا‌افتاده را بنویس. پاسخ‌های درستِ متعدد ممکن است؛ هر واژهٔ مرکبِ معتبر قبول است.</div>
        </div>

        {s.rows.map((r, i) => {
          const locked = s.checked;
          return (
            <div key={i} className={`rounded-xl border-2 p-2.5 space-y-2 ${s.checked ? verdictCls(r.verdict) : 'border-line bg-card'}`}>
              <div className="flex items-center gap-2 flex-wrap" dir="ltr">
                <span className="text-xs font-extrabold text-muted w-6">{i + 1}.</span>
                <ArtPicker value={r.art} onChange={a => setRow(i, { art: a })} disabled={locked || r.shown} />
                <span className="inline-flex items-baseline font-sans text-lg font-bold">
                  {r.pos === 's' && <span>{r.given}</span>}
                  <input
                    data-kin={i}
                    value={r.typed || ''}
                    disabled={locked || r.shown}
                    onChange={e => setRow(i, { typed: e.target.value })}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); focusNext(i); } }}
                    placeholder={r.hint || (r.shown ? '—' : '…')}
                    autoCapitalize="none" autoCorrect="off" spellCheck={false} dir="ltr"
                    className="w-36 sm:w-44 mx-1 bg-transparent border-b-2 border-slate-400 focus:border-primary outline-none text-center text-base font-bold px-1 py-0.5 disabled:opacity-80"
                  />
                  {r.pos === 'e' && <span>{r.given}</span>}
                </span>
                {!locked && !r.shown && (
                  <span className="inline-flex gap-1 ms-auto">
                    <button type="button" onClick={() => hintFor(i)} className="text-2xs rounded-lg px-2 py-1 border border-line text-muted" title="سرنخ (نیم‌نمره)">💡</button>
                    <button type="button" onClick={() => setRow(i, { shown: true })} className="text-2xs rounded-lg px-2 py-1 border border-line text-muted" title="پاسخ را نشان بده">👁</button>
                  </span>
                )}
              </div>

              {(s.checked || r.shown) && (
                <div className="text-xs space-y-1.5 border-t border-line pt-2" dir="rtl">
                  {r.verdict === 'ok' && <div className="font-bold text-emerald-700 dark:text-emerald-300">✅ درست: <span dir="ltr">{r.art} {cap(r.full || '')}</span></div>}
                  {r.verdict === 'close' && <div className="font-bold text-emerald-700 dark:text-emerald-300">✅ درست (املای دقیق: <span dir="ltr">{r.sols.find(x => nkLoose(x.word) === nkLoose(r.full || ''))?.word || r.full}</span>)</div>}
                  {r.verdict === 'art' && <div className="font-bold text-amber-700 dark:text-amber-300">🟡 واژه درست است ولی آرتیکل {r.art ? `«${r.art}» ` : ''}غلط/خالی بود؛ آرتیکل درست: <span dir="ltr">{r.sols.find(x => nk(x.word) === nk(r.full || ''))?.art}</span></div>}
                  {r.verdict === 'unknown' && (
                    <div className="space-y-1">
                      <div className="font-bold text-amber-700 dark:text-amber-300">❓ «<span dir="ltr">{cap(r.full || '')}</span>» در بانک نیست — شاید درست باشد.</div>
                      {hasApiKey() && !r.aiNote && <button onClick={() => verifyAi(i)} className="rounded-lg bg-primary-solid text-white px-3 py-1.5 font-bold">🤖 بررسی با هوش مصنوعی</button>}
                    </div>
                  )}
                  {r.verdict === 'bad' && !r.shown && (r.typed || '').trim() && <div className="font-bold text-rose-700 dark:text-rose-300">❌ «<span dir="ltr">{cap(r.full || r.typed || '')}</span>» درست نیست.</div>}
                  {r.verdict === 'bad' && !r.shown && !(r.typed || '').trim() && <div className="font-bold text-rose-700 dark:text-rose-300">❌ بی‌پاسخ</div>}
                  {r.aiNote && <div className="text-muted">{r.aiNote}</div>}
                  <div className="text-muted">پاسخ‌های بانک:</div>
                  <SolList sols={r.sols} />
                </div>
              )}
            </div>
          );
        })}

        {!s.checked && (
          <div className="space-y-2 sticky bottom-2">
            <PrimaryBtn onClick={checkAll} label={`✅ بررسی همه (${toFa(answered)} از ${toFa(n)} پر شده)`} />
          </div>
        )}
      </div>
    );
  };

  const toggle = <T,>(set: Set<T>, v: T): Set<T> => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); return n; };

  const renderSetup = () => {
    const last = hist[0];
    const resumable = last && !last.checked ? last : null;
    return (
      <div className="space-y-4">
        {resumable && (
          <button onClick={() => openSheet(resumable)} className={`${card} w-full text-right flex items-center justify-between gap-2 border-primary/40`}>
            <span className="text-sm font-bold">▶ ادامهٔ برگهٔ ناتمام — {resumable.title}</span>
            <MiniChip>{toFa(resumable.rows.filter(r => (r.typed || '').trim()).length)}/{toFa(resumable.rows.length)}</MiniChip>
          </button>
        )}

        <div className={`${card} space-y-4`}>
          <div className="text-sm font-extrabold">🏦 برگه از بانک</div>
          <Section n="۱" label="منبع">
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setSrcBank(v => !v)} className={chip(srcBank)}>📘 بانک کتاب</button>
              <button onClick={() => setSrcMine(v => !v)} className={chip(srcMine)}>🧑 افزوده‌های من</button>
              <button onClick={() => setSrcAi(v => !v)} className={chip(srcAi)}>🤖 ساخته‌شده‌ها با AI</button>
            </div>
          </Section>
          <Section n="۲" label="موضوع (بانک کتاب)" hint={srcBank ? 'خالی = همه' : 'بانک کتاب خاموش است'} disabled={!srcBank}>
            <div className="flex flex-wrap gap-1.5">
              {KOMP_TOPICS.map(t => (
                <button key={t.id} onClick={() => setTopics(p => toggle(p, t.id))} className={chip(topics.has(t.id))}>{t.icon} {t.title.replace(/\s*\(.*\)/, '')}</button>
              ))}
            </div>
          </Section>
          <Section n="۳" label="تعداد ردیف">
            <CountChips value={count} onChange={setCount} counts={[5, 8, 10, 12]} />
          </Section>
          <div className="text-2xs text-muted">{toFa(pool.length)} ردیف در این انتخاب موجود است.</div>
          <PrimaryBtn onClick={startFromBank} label="🚀 شروع برگه" disabled={!pool.length} />
        </div>

        <div className={`${card} space-y-4`}>
          <div className="text-sm font-extrabold">✨ ساخت برگهٔ تازه با هوش مصنوعی</div>
          <p className="text-2xs text-muted">ردیف‌های ساخته‌شده در بانک (برچسب 🤖) و برگه در «ذخیره‌شده‌ها» نگه‌داری می‌شود.</p>
          <Section n="۱" label="موضوع (اختیاری)">
            <TopicInput value={aiTopic} onChange={setAiTopic}
              chips={['Wohnen', 'Arbeit', 'Reisen', 'Gesundheit', 'Technik', 'Umwelt', 'Schule', 'Essen']}
              placeholder="مثلاً: Wohnen, Büro … (خالی = ترکیبی)" />
          </Section>
          <Section n="۲" label="سطح">
            <LevelChips value={aiLevel} onChange={setAiLevel} levels={KOMP_LEVELS} />
          </Section>
          <Section n="۳" label="تعداد ردیف">
            <CountChips value={aiCount} onChange={setAiCount} counts={[5, 8, 10, 12]} />
          </Section>
          <PrimaryBtn onClick={startAi} busy={busy} label="✨ ساخت با هوش مصنوعی" busyLabel="⏳ هوش مصنوعی دارد برگه را می‌سازد…" />
        </div>
      </div>
    );
  };

  /* ───────── تب بانک ───────── */
  const [q, setQ] = useState('');
  const [bankSrc, setBankSrc] = useState<'all' | 'seed' | 'user' | 'ai'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [nPos, setNPos] = useState<KPos>('e');
  const [nGiven, setNGiven] = useState('');
  const [nSols, setNSols] = useState('');
  const [nBusy, setNBusy] = useState(false);

  const bankList = useMemo(() => {
    const k = nk(q);
    return items.filter(it =>
      (bankSrc === 'all' || it.src === bankSrc) &&
      (!k || nk(it.given).includes(k) || it.sols.some(s => nk(s.word).includes(k) || nk(s.fa || '').includes(k))));
  }, [items, q, bankSrc]);

  const fillWithAi = async () => {
    const g = nGiven.trim();
    if (!g) { showToast('اول بخش داده‌شده را بنویس.'); return; }
    if (!hasApiKey()) { showToast('برای این کار کلید معلم لازم است.'); return; }
    setNBusy(true);
    try {
      const sols = await generateSolsFor(nPos, g);
      setNSols(sols.map(s => `${s.art} ${s.word}`).join('\n'));
    } catch (e) { showToast(describeAiError(e)); }
    setNBusy(false);
  };
  const saveNew = () => {
    const g = nGiven.trim();
    if (!g || /\s/.test(g)) { showToast('بخش داده‌شده باید یک تکه (بدون فاصله) باشد.'); return; }
    const given = nPos === 's' ? cap(g) : g.charAt(0).toLowerCase() + g.slice(1);
    const sols: KSol[] = [];
    const bad: string[] = [];
    nSols.split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(line => {
      const p = parseSol(line);
      if (p && fits(nPos, given, p.word)) { if (!sols.some(x => nk(x.word) === nk(p.word))) sols.push(p); } else bad.push(line);
    });
    if (!sols.length) { showToast('هر پاسخ را در یک خط بنویس، مثل: der Mietvertrag (و باید با بخش داده‌شده بخواند).'); return; }
    const r = addUserItems([{ pos: nPos, given, topic: USER_TOPIC, sols, src: 'user' }]);
    showToast(r.added ? 'به بانک اضافه شد.' : r.merged ? 'این ردیف قبلاً بود؛ پاسخ‌های تازه به آن اضافه شد.' : 'چیز تازه‌ای برای افزودن نبود.');
    if (bad.length) showToast(`${toFa(bad.length)} خط نامعتبر نادیده گرفته شد.`);
    setNGiven(''); setNSols(''); setAddOpen(false);
  };

  const renderBank = () => (
    <div className="space-y-3">
      <div className={`${card} space-y-2`}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="جستجو: بخش واژه، واژهٔ مرکب یا معنی…" className={inp} dir="auto" />
        <div className="flex flex-wrap gap-1.5">
          {([['all', 'همه'], ['seed', '📘 کتاب'], ['user', '🧑 من'], ['ai', '🤖 AI']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setBankSrc(k)} className={chip(bankSrc === k)}>{l}</button>
          ))}
          <span className="text-2xs text-muted self-center ms-auto">{toFa(bankList.length)} ردیف</span>
        </div>
        <button onClick={() => setAddOpen(o => !o)} className={`${chip(addOpen)} w-full`}>{addOpen ? '✕ بستن فرم' : '➕ افزودن ردیف به بانک'}</button>
        {addOpen && (
          <div className="space-y-2 border-t border-line pt-2">
            <div className="flex gap-1.5">
              <button onClick={() => setNPos('e')} className={chip(nPos === 'e')}>داده‌شده = آخر واژه (…vertrag)</button>
              <button onClick={() => setNPos('s')} className={chip(nPos === 's')}>داده‌شده = اول واژه (Freizeit…)</button>
            </div>
            <input value={nGiven} onChange={e => setNGiven(e.target.value)} placeholder={nPos === 'e' ? 'مثلاً: vertrag' : 'مثلاً: Freizeit'} className={inp} dir="ltr" autoCapitalize="none" />
            <textarea value={nSols} onChange={e => setNSols(e.target.value)} rows={4} dir="ltr"
              placeholder={'هر پاسخ در یک خط، با آرتیکل:\nder Mietvertrag\nder Arbeitsvertrag'} className={`${inp} font-sans`} />
            <div className="flex gap-2">
              <button onClick={fillWithAi} disabled={nBusy} className={`${chip(false)} flex-1`}>{nBusy ? '⏳…' : '✨ پر کردن پاسخ‌ها با AI'}</button>
              <button onClick={saveNew} className={`${chip(true)} flex-1`}>💾 ذخیره در بانک</button>
            </div>
          </div>
        )}
      </div>

      {bankList.length === 0 && <p className="text-xs text-muted text-center py-6">چیزی پیدا نشد.</p>}
      {bankList.map(it => (
        <div key={it.id} className="rounded-xl border border-line bg-card p-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="font-sans text-base font-extrabold" dir="ltr">{it.pos === 'e' ? <>…<span className="text-primary">{it.given}</span></> : <><span className="text-primary">{it.given}</span>…</>}</div>
            <div className="flex items-center gap-1.5">
              <MiniChip tone={it.src === 'ai' ? 'blue' : it.src === 'user' ? 'green' : 'plain'}>
                {it.src === 'seed' ? topicTitle(it.topic).replace(/\s*\(.*\)/, '') : it.src === 'ai' ? '🤖 AI' : '🧑 من'}
              </MiniChip>
              {it.src !== 'seed' && (
                <ArcBtn icon="delete" title="حذف از بانک" onClick={async () => { if (await ask('حذف از بانک', 'این ردیف از بانک حذف شود؟')) removeUserItem(it.id); }} />
              )}
            </div>
          </div>
          <SolList sols={it.sols} limit={12} />
        </div>
      ))}
    </div>
  );

  /* ───────── تب ذخیره‌شده‌ها ───────── */
  const renderSaved = () => (
    <div className="space-y-2">
      {hist.length === 0 && <p className="text-xs text-muted text-center py-8">هنوز برگه‌ای ذخیره نشده است. هر برگه به‌محض شروع خودکار اینجا ذخیره می‌شود.</p>}
      {hist.map(s => (
        <ArchiveRow key={s.id}
          title={<span dir="auto">{s.title}</span>}
          onRowClick={() => openSheet(s)}
          chips={<>
            <MiniChip>{faDate(s.ts)}</MiniChip>
            <MiniChip>{toFa(s.rows.length)} ردیف</MiniChip>
            {s.checked ? <MiniChip tone="green">{fmt(s.score ?? 0)}/{toFa(s.rows.length)}</MiniChip> : <MiniChip>ناتمام</MiniChip>}
            {s.ai && <MiniChip tone="blue">🤖 AI</MiniChip>}
          </>}>
          <ArcBtn icon={s.checked ? 'view' : 'open'} title={s.checked ? 'مشاهده' : 'ادامه'} onClick={() => openSheet(s)} />
          <ArcBtn icon="retake" title="آزمون دوباره (بدون پاسخ)" onClick={() => retake(s)} />
          <ArcBtn icon="print" title="چاپ A4" onClick={() => setPrintSheet(s)} />
          <ArcBtn icon="delete" title="حذف" onClick={() => del(s)} />
        </ArchiveRow>
      ))}
    </div>
  );

  return (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="🧱 Komposita — واژه‌های مرکب" onClose={onClose} onHelp={onOpenHelp} />
      <div className="flex gap-1.5">
        {([['practice', '✍️ تمرین'], ['bank', '🏦 بانک'], ['saved', `🗂 ذخیره‌شده‌ها (${toFa(hist.length)})`]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`${chip(tab === k)} flex-1`}>{l}</button>
        ))}
      </div>
      {tab === 'practice' && (sheet ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => setSheet(null)} className="text-xs font-bold text-primary">← برگهٔ دیگر</button>
            <button onClick={() => setPrintSheet(sheet)} className="text-xs font-bold text-muted">🖨 چاپ</button>
          </div>
          {renderSheet(sheet)}
        </>
      ) : renderSetup())}
      {tab === 'bank' && renderBank()}
      {tab === 'saved' && renderSaved()}
      {printNode}
    </div>
  );
};
