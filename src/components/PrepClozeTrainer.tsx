/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * PrepClozeTrainer.tsx — «متن جای‌خالی حروف اضافه» (Präpositionen-Lückentext)
 *
 * ▌ایدهٔ تمرین: متن پیوسته با جای‌خالی حرف اضافه، ادغام (zum/zur/im…)، da(r)-/wo(r)- و آرتیکل بعد از حرف اضافه.
 *   هر جای خالی یک «دستهٔ گرامری» دارد (حالت ثابت، مکان، دوحالته، زمان، فعل/اسم/صفت + حرف اضافه، Genitiv …)
 *   تا بعد از بررسی بدانی دقیقاً در کدام دسته ضعیفی.
 * ▌بانک آفلاین: ۱۸ متن (PC_BANK) — بدون اینترنت و بدون کلید کار می‌کند؛ ✨ «ساخت جدید» با هوش مصنوعی متن تازه می‌سازد
 *   و در «تمرین‌های ذخیره‌شده» (آرشیو همین تمرین) و بانک مشترک ابری نگه می‌دارد.
 * ▌پرامپت آمادهٔ ساخت (قابل کپی برای هر AI) + وارد کردن خروجی آن (JSON یا متن نشانه‌گذاری‌شده).
 */
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { AppSettings } from '../types';
import { speak } from '../utils/audio';
import { generateText, hasApiKey, describeAiError } from '../utils/aiProvider';
import { copyText } from '../utils/clipboard';
import { addErrors } from '../utils/errorBook';
import { showToast } from '../utils/feedback';
import { pushAiBank, fetchAiBank, aiBankMarkSeen, aiBankSeenIds, mergeAiBank } from '../utils/aiBank';
import { buildPrepClozePrompt, parsePrepClozeReply, PC_STYLES, PC_TOPIC_CHIPS } from '../utils/prepClozePrompts';
import {
  PC_BANK, PC_LEVELS, PC_TAGS, PC_TAG_INFO, parsePc, pcGaps, pcPlain, pcSentence, isPcCorrect, pcNearHint,
  type PcTag, type PcText,
} from '../data/prepClozeData';
import type { Lvl } from '../data/konnektorenData';
import {
  ArchivePanel, ArchiveRow, ArcBtn, CountChips, LevelChips, MiniChip, PrimaryBtn, PrintPreview, Section, TopicInput,
  prFa, prG, toFa, useConfirm, faDate,
} from './trainerUI';
import { ModalBackdrop } from './ModalBackdrop';
import { useGramHeader } from './GameTab';
import { InlineTeacherChat } from './InlineTeacherChat';

const HKEY = 'wb_prepcloze_archive_v1';
const SEEN_KEY = 'wb_prepcloze_seen_v1';
const BANK_SKILL = 'prepcloze';

type Src = 'ai' | 'bank' | 'import';
type Mode = 'type' | 'bank';

interface Attempt {
  id: string; ts: number; lvl: Lvl; title: string; titleFa: string; fa: string; topic: string;
  src: Src; markup: string; mode: Mode;
  answers: Record<number, string>;
  results?: Record<number, boolean>;
  done: boolean;
}

const uid = () => `pc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const loadHist = (): Attempt[] => { try { const h = JSON.parse(localStorage.getItem(HKEY) || '[]'); return Array.isArray(h) ? h : []; } catch { return []; } };
const saveHist = (h: Attempt[]) => { try { localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 60))); } catch { /* ignore */ } };
const loadSeen = (): string[] => { try { const s = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); return Array.isArray(s) ? s : []; } catch { return []; } };
const saveSeen = (s: string[]) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch { /* ignore */ } };
const aiReady = (): boolean => { try { return !!hasApiKey(); } catch { return false; } };
const lvlIdx = (l: string) => PC_LEVELS.indexOf(l as Lvl);
const toBank = (a: Attempt): Partial<Attempt> => ({ id: a.id, ts: a.ts, lvl: a.lvl, title: a.title, titleFa: a.titleFa, fa: a.fa, topic: a.topic, src: 'ai', markup: a.markup, mode: 'type', done: false });

/** بُر زدن پایدار (با دانهٔ رشته) تا چیپ‌های بانک کلمه با هر رندر جابه‌جا نشوند */
function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const DISTRACTORS = ['an', 'auf', 'aus', 'bei', 'durch', 'für', 'gegen', 'in', 'mit', 'nach', 'ohne', 'über', 'um', 'unter', 'von', 'vor', 'zu', 'zwischen', 'seit', 'während', 'wegen', 'trotz'];

interface Props {
  settings?: AppSettings;
  onClose?: () => void;
  onShowToast?: (m: string, err?: boolean) => void;
  onQuickAddWord?: unknown;
  words?: unknown;
  onViewWord?: unknown;
}

export const PrepClozeTrainer: React.FC<Props> = ({ settings }) => {
  const [screen, setScreen] = useState<'config' | 'play'>('config');
  const [lvl, setLvl] = useState<Lvl>('B1');
  const [count, setCount] = useState(12);
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('free');
  const [tags, setTags] = useState<PcTag[]>([]);
  const [mode, setMode] = useState<Mode>('type');
  const [busy, setBusy] = useState(false);
  const [ex, setEx] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [results, setResults] = useState<Record<number, boolean> | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [history, setHistory] = useState<Attempt[]>(loadHist);
  const [bankLvl, setBankLvl] = useState<string>('all');
  const [printTarget, setPrintTarget] = useState<Attempt | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [why, setWhy] = useState<Record<number, string>>({});
  const [whyBusy, setWhyBusy] = useState<number | null>(null);
  const { ask } = useConfirm();
  const inputs = useRef<Record<number, HTMLInputElement | null>>({});

  const segs = useMemo(() => (ex ? parsePc(ex.markup) : []), [ex]);
  const gaps = useMemo(() => pcGaps(segs), [segs]);
  const checked = results !== null;

  /* ── آرشیو ── */
  const persist = (e: Attempt, a: Record<number, string>, r: Record<number, boolean> | null, done: boolean) => {
    const item: Attempt = { ...e, answers: a, results: r || undefined, done };
    const next = [item, ...loadHist().filter(x => x.id !== e.id)];
    saveHist(next); setHistory(next);
  };
  const removeFromHist = (id: string) => { const n = loadHist().filter(x => x.id !== id); saveHist(n); setHistory(n); };

  // همگام‌سازی با بانک مشترک ابری (بی‌صدا در خطا)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const seen = aiBankSeenIds(BANK_SKILL);
        const cloud = await fetchAiBank<Attempt>(BANK_SKILL);
        if (!alive) return;
        aiBankMarkSeen(BANK_SKILL, cloud.map(c => c.id));
        setHistory(prev => {
          const merged = mergeAiBank(prev, cloud, seen);
          if (merged !== prev && merged.length > prev.length) { saveHist(merged); return merged; }
          return prev;
        });
        const have = new Set(cloud.map(c => c.id));
        loadHist().filter(x => x.src === 'ai' && !have.has(x.id)).slice(0, 25)
          .forEach(x => pushAiBank(BANK_SKILL, x.id, toBank(x), { level: x.lvl, topic: x.topic, count: pcGaps(parsePc(x.markup)).length }));
      } catch { /* بی‌صدا */ }
    })();
    return () => { alive = false; };
  }, []);

  /* ── شروع تمرین ── */
  const start = (e: Attempt, a: Record<number, string> = {}, r: Record<number, boolean> | null = null) => {
    setEx(e); setAnswers(a); setResults(r); setSel(null); setWhy({});
    setScreen('play');
    persist(e, a, r, !!r);
    window.scrollTo?.({ top: 0 });
  };

  const fromText = (t: PcText, src: Src): Attempt => ({
    id: uid(), ts: Date.now(), lvl: t.lvl, title: t.title, titleFa: t.titleFa, fa: t.fa, topic: t.topic,
    src, markup: t.markup, mode, answers: {}, done: false,
  });

  /* ── ساخت: بانک آفلاین ── */
  const textTags = (t: PcText) => new Set(pcGaps(parsePc(t.markup)).map(g => g.tag));
  const generateBank = () => {
    let seen = loadSeen();
    let pool = PC_BANK.filter(t => !seen.includes(t.id));
    if (!pool.length) { seen = []; pool = PC_BANK; }
    const score = (t: PcText) => {
      const ts = textTags(t);
      const overlap = tags.length ? tags.filter(x => ts.has(x)).length : 0;
      const topicHit = topic.trim() && (t.topic.toLowerCase().includes(topic.trim().toLowerCase()) || t.title.toLowerCase().includes(topic.trim().toLowerCase())) ? 3 : 0;
      return Math.abs(lvlIdx(t.lvl) - lvlIdx(lvl)) * 10 - overlap * 2 - topicHit + Math.random();
    };
    const pick = [...pool].sort((a, b) => score(a) - score(b))[0];
    saveSeen([...seen, pick.id]);
    start(fromText(pick, 'bank'));
    showToast(`متن آماده: «${pick.titleFa || pick.title}»`);
  };

  /* ── ساخت: هوش مصنوعی ── */
  const generateAI = async () => {
    if (!aiReady()) { showToast('معلم در تنظیمات برنامه فعال نیست — از «بانک آفلاین» یا «کپی پرامپت» استفاده کن.', true); return; }
    setBusy(true);
    try {
      const avoid = [...history, ...PC_BANK].map(h => h.title).slice(0, 14);
      const raw = await generateText(buildPrepClozePrompt({ lvl, count, topic, style, tags, avoid }), { json: true, timeoutMs: 90000, retries: 1 });
      const p = parsePrepClozeReply(raw, Math.max(4, count - 4));
      const e: Attempt = { id: uid(), ts: Date.now(), lvl, title: p.title, titleFa: p.titleFa, fa: p.fa, topic: topic.trim(), src: 'ai', markup: p.markup, mode, answers: {}, done: false };
      pushAiBank(BANK_SKILL, e.id, toBank(e), { level: lvl, topic: e.topic, count: pcGaps(parsePc(p.markup)).length });
      start(e);
      showToast(`متن ساخته و در آرشیو ذخیره شد — ${toFa(pcGaps(parsePc(p.markup)).length)} جای خالی`);
    } catch (err) {
      showToast('ساخت ناموفق: ' + describeAiError(err), true);
    } finally { setBusy(false); }
  };

  const copyPrompt = async () => {
    const ok = await copyText(buildPrepClozePrompt({ lvl, count, topic, style, tags, avoid: history.map(h => h.title).slice(0, 12) }));
    showToast(ok ? 'پرامپت کپی شد — در هر هوش مصنوعی بچسبان، سپس خروجی را با «وارد کردن» بیاور.' : 'کپی انجام نشد.', !ok);
  };

  const doImport = () => {
    try {
      const p = parsePrepClozeReply(importText, 4);
      const e: Attempt = { id: uid(), ts: Date.now(), lvl, title: p.title, titleFa: p.titleFa, fa: p.fa, topic: topic.trim(), src: 'import', markup: p.markup, mode, answers: {}, done: false };
      setImportOpen(false); setImportText('');
      start(e);
      showToast('متن وارد و در آرشیو ذخیره شد.');
    } catch (err) {
      showToast('وارد کردن ناموفق: ' + (err instanceof Error ? err.message : 'قالب نامعتبر'), true);
    }
  };

  /* ── پاسخ‌دادن ── */
  const setAns = (no: number, v: string) => {
    const next = { ...answers, [no]: v };
    setAnswers(next);
    if (ex) persist(ex, next, null, false);
  };

  const usedCount = (w: string) => Object.entries(answers).filter(([k, v]) => v && v.toLowerCase() === w.toLowerCase() && Number(k) !== sel).length;
  const chips = useMemo(() => {
    if (!ex) return [] as string[];
    const base = gaps.map(g => g.ans);
    const extra = seededShuffle(DISTRACTORS.filter(d => !base.some(b => b.toLowerCase() === d)), ex.id).slice(0, 3);
    return seededShuffle([...base, ...extra], ex.id + 'c');
  }, [ex, gaps]);
  const chipAvail = (w: string) => chips.filter(c => c === w).length - usedCount(w);

  const check = () => {
    if (!ex) return;
    const r: Record<number, boolean> = {};
    gaps.forEach(g => { r[g.no] = isPcCorrect(answers[g.no] || '', g); });
    setResults(r); setSel(null);
    persist(ex, answers, r, true);
    const ok = Object.values(r).filter(Boolean).length;
    showToast(`${toFa(ok)} از ${toFa(gaps.length)} درست${ok === gaps.length ? ' 🎉' : ''}`);
  };

  const retake = (a: Attempt) => start({ ...a, id: uid(), ts: Date.now(), answers: {}, results: undefined, done: false });
  const reopen = (a: Attempt) => {
    const r = a.results && Object.keys(a.results).length ? a.results : null;
    start(a, a.answers || {}, r);
  };

  const tagStats = useMemo(() => {
    if (!results) return [] as { tag: PcTag; ok: number; n: number }[];
    const m = new Map<PcTag, { ok: number; n: number }>();
    gaps.forEach(g => { const c = m.get(g.tag) || { ok: 0, n: 0 }; c.n++; if (results[g.no]) c.ok++; m.set(g.tag, c); });
    return [...m.entries()].map(([tag, v]) => ({ tag, ...v })).sort((a, b) => (a.ok / a.n) - (b.ok / b.n));
  }, [results, gaps]);

  const saveMistakes = () => {
    if (!results) return;
    const items = gaps.filter(g => !results[g.no] && (answers[g.no] || '').trim()).map(g => ({
      original: pcSentence(segs, g.no, (answers[g.no] || '').trim()),
      corrected: pcSentence(segs, g.no, g.ans),
      type: 'حرف اضافه — ' + PC_TAG_INFO[g.tag].fa,
      why: g.note || PC_TAG_INFO[g.tag].rule,
      src: 'Präpositionen-Lückentext',
    }));
    const n = addErrors(items);
    showToast(n ? `${toFa(n)} جملهٔ غلط به دفتر خطاها اضافه شد.` : 'مورد تازه‌ای برای افزودن نبود.');
  };

  const explainAI = async (no: number) => {
    const g = gaps.find(x => x.no === no);
    if (!g || !ex) return;
    if (!aiReady()) { showToast('معلم در تنظیمات برنامه فعال نیست.', true); return; }
    setWhyBusy(no);
    try {
      const sent = pcSentence(segs, no, '___');
      const out = await generateText(`تو معلم آلمانی برای فارسی‌زبانان هستی. جمله: «${sent}» — پاسخ درست: «${g.ans}». شاگرد نوشت: «${answers[no] || '(خالی)'}». در حداکثر ۴ جملهٔ فارسی ساده توضیح بده چرا پاسخ درست همین است (حالت دستوری و قاعده)، و یک مثال آلمانی کوتاه با ترجمه بیاور.`, { timeoutMs: 45000, retries: 1 });
      setWhy(w => ({ ...w, [no]: out.trim() }));
    } catch (err) { showToast(describeAiError(err), true); } finally { setWhyBusy(null); }
  };

  const doSpeak = (text: string) => {
    try { speak(text, { rate: settings?.rate, vreg: settings?.vreg, voiceName: settings?.voice }); }
    catch { try { const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; speechSynthesis.speak(u); } catch { /* ignore */ } }
  };

  /* ── چاپ ── */
  const pEx = printTarget || ex;
  const pSegs = useMemo(() => (pEx ? parsePc(pEx.markup) : []), [pEx]);
  const pGaps = useMemo(() => pcGaps(pSegs), [pSegs]);
  const pChips = useMemo(() => (pEx && pEx.mode === 'bank' ? seededShuffle([...pGaps.map(g => g.ans), ...seededShuffle(DISTRACTORS.filter(d => !pGaps.some(g => g.ans.toLowerCase() === d)), pEx.id).slice(0, 3)], pEx.id + 'c') : []), [pEx, pGaps]);
  const [printOpen, setPrintOpen] = useState(false);

  const printQuestions = pEx ? (
    <>
      <p style={prFa({ fontSize: 11, color: '#333', marginBottom: 8 })}>حرف اضافه، ادغام یا آرتیکل مناسب را در جای خالی بنویس: <b>Ergänzen Sie die passenden Präpositionen!</b></p>
      {pChips.length > 0 && (
        <p dir="ltr" style={prG({ fontSize: 11.5, border: '1px solid #999', borderRadius: 6, padding: '6px 10px', marginBottom: 10 })}>{pChips.join('  ·  ')}</p>
      )}
      <p dir="ltr" style={prG({ fontSize: 12.5, lineHeight: 2.2, whiteSpace: 'pre-wrap' })}>
        {pSegs.map(s => (s.t === 'txt' ? s.x : ` ______(${s.no}) `)).join('')}
      </p>
    </>
  ) : null;
  const printSolutions = pEx ? (
    <>
      <ol dir="ltr" style={{ margin: 0, paddingInlineStart: 22, listStyle: 'decimal', textAlign: 'left' }}>
        {pGaps.map(g => (
          <li key={g.no} style={{ fontSize: 11.5, marginBottom: 6, lineHeight: 1.7, breakInside: 'avoid' }}>
            <b style={prG()}>{[g.ans, ...g.alts].join(' / ')}</b>
            <div style={prFa({ color: '#444', fontSize: 10 })}>[{PC_TAG_INFO[g.tag].fa}] {g.note || PC_TAG_INFO[g.tag].rule}</div>
          </li>
        ))}
      </ol>
      <p style={prFa({ fontWeight: 700, marginTop: 12, fontSize: 11 })}>متن کامل و درست:</p>
      <p dir="ltr" style={prG({ fontSize: 11.5, lineHeight: 2, color: '#333', whiteSpace: 'pre-wrap' })}>{pcPlain(pSegs, true)}</p>
    </>
  ) : null;
  const printPreview = pEx ? (
    <PrintPreview
      open={printOpen}
      onClose={() => { setPrintOpen(false); setPrintTarget(null); }}
      title={<span dir="ltr" style={{ fontFamily: 'Georgia, serif' }}>{pEx.title}</span>}
      docTitle={`Präpositionen — ${pEx.title}`}
      meta={<>{pEx.titleFa ? `${pEx.titleFa} · ` : ''}{pEx.lvl} · {faDate(pEx.ts)} · نام و تاریخ: ...........................</>}
      questions={printQuestions}
      solutions={printSolutions}
    />
  ) : null;
  const openPrint = (a: Attempt | null) => { setPrintTarget(a); setPrintOpen(true); };

  // سربرگ تمرین: فلش برگشت → صفحهٔ شروع (تنظیمات، بانک آفلاین و آرشیو)؛ پرینتر → برگهٔ همین متن
  useGramHeader({
    back: screen !== 'config' && ex ? () => setScreen('config') : null,
    print: screen !== 'config' && ex ? () => openPrint(null) : null,
  });

  const toggleTag = (t: PcTag) => setTags(s => (s.includes(t) ? s.filter(x => x !== t) : [...s, t]));

  /* ═══════════════ صفحهٔ تنظیم ═══════════════ */
  if (screen === 'config' || !ex) {
    const bankList = PC_BANK.filter(t => bankLvl === 'all' || t.lvl === bankLvl);
    return (
      <div dir="rtl" className="space-y-3">
        {printPreview}
        <div className="bg-card border border-line rounded-2xl p-4 space-y-4 shadow-sm">
          <div>
            <h2 className="text-base font-extrabold text-ink">📝 متن جای‌خالی حروف اضافه</h2>
            <p className="text-xs text-muted mt-1 leading-5">مثل تمرین کتاب: متن پیوسته با جاهای خالیِ حرف اضافه، ادغام (zum/zur/im) و آرتیکل. بعد از بررسی می‌بینی در کدام دستهٔ گرامری ضعیفی.</p>
          </div>
          <Section n="۱" label="سطح"><LevelChips value={lvl} onChange={l => setLvl(l as Lvl)} levels={PC_LEVELS as string[]} /></Section>
          <Section n="۲" label="تعداد جای خالی (برای ساخت با معلم)"><CountChips value={count} onChange={setCount} counts={[8, 12, 16, 20]} /></Section>
          <Section n="۳" label="تمرکز گرامری" hint="خالی = همه">
            <div className="flex flex-wrap gap-1.5">
              {PC_TAGS.map(t => (
                <button key={t} onClick={() => toggleTag(t)} className={`text-2xs rounded-full px-2.5 py-1 border transition ${tags.includes(t) ? 'bg-primary-solid text-white border-transparent' : 'bg-slate-50 dark:bg-sunken border-line text-slate-700 dark:text-slate-200'}`}>{PC_TAG_INFO[t].fa}</button>
              ))}
            </div>
          </Section>
          <Section n="۴" label="نوع متن">
            <select value={style} onChange={e => setStyle(e.target.value)} aria-label="نوع متن" className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3.5 py-2.5 text-sm font-bold outline-none focus:border-primary">
              {PC_STYLES.map(s => <option key={s.id} value={s.id}>{s.fa}</option>)}
            </select>
          </Section>
          <Section n="۵" label="موضوع (اختیاری)"><TopicInput value={topic} onChange={setTopic} chips={PC_TOPIC_CHIPS} placeholder="مثلاً: Umzug, Bewerbung, Klima …" /></Section>
          <Section n="۶" label="حالت پاسخ">
            <div className="flex gap-2">
              {([['type', '⌨️ تایپی'], ['bank', '🧩 با بانک کلمه']] as [Mode, string][]).map(([m, l]) => (
                <button key={m} onClick={() => setMode(m)} className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${mode === m ? 'bg-primary-solid text-white border-transparent' : 'bg-slate-50 dark:bg-sunken border-line text-slate-700 dark:text-slate-200'}`}>{l}</button>
              ))}
            </div>
          </Section>

          <PrimaryBtn onClick={generateAI} busy={busy} busyLabel="⏳ معلم دارد متن می‌سازد…" label="✨ ساخت جدید با هوش مصنوعی" />
          <div className="grid grid-cols-3 gap-2">
            <button onClick={generateBank} className="py-2.5 rounded-xl text-xs font-extrabold border-2 border-primary text-primary bg-card dark:bg-sunken">📦 از بانک آفلاین</button>
            <button onClick={copyPrompt} className="py-2.5 rounded-xl text-xs font-extrabold border border-line text-ink bg-card dark:bg-sunken">📋 کپی پرامپت</button>
            <button onClick={() => setImportOpen(true)} className="py-2.5 rounded-xl text-xs font-extrabold border border-line text-ink bg-card dark:bg-sunken">📥 وارد کردن</button>
          </div>
        </div>

        {/* بانک آفلاین */}
        <ArchivePanel title="بانک آفلاین (بدون اینترنت)" count={PC_BANK.length}>
          <div className="flex gap-1.5 flex-wrap pb-1">
            {['all', ...PC_LEVELS].map(l => (
              <button key={l} onClick={() => setBankLvl(l)} className={`text-2xs rounded-full px-2.5 py-1 border ${bankLvl === l ? 'bg-primary-solid text-white border-transparent' : 'border-line text-muted'}`}>{l === 'all' ? 'همه' : l}</button>
            ))}
          </div>
          {bankList.map(t => (
            <ArchiveRow key={t.id} onRowClick={() => start(fromText(t, 'bank'))}
              title={<span dir="ltr" className="text-sm font-bold">{t.title}</span>}
              chips={<><MiniChip tone="blue">{t.lvl}</MiniChip><MiniChip>{t.topic}</MiniChip><MiniChip>{toFa(pcGaps(parsePc(t.markup)).length)} جای خالی</MiniChip></>}>
              <ArcBtn icon="open" title="شروع این متن" onClick={() => start(fromText(t, 'bank'))} />
              <ArcBtn icon="print" title="چاپ A4 — سؤال و پاسخنامه" onClick={() => openPrint(fromText(t, 'bank'))} />
            </ArchiveRow>
          ))}
        </ArchivePanel>

        {/* آرشیو همین تمرین */}
        <ArchivePanel title="تمرین‌های ذخیره‌شده" count={history.length} emptyText="هنوز تمرینی ذخیره نشده — هر متنِ ساخته‌شده خودکار این‌جا می‌آید.">
          {history.map(a => {
            const tot = pcGaps(parsePc(a.markup)).length;
            const okN = a.results ? Object.values(a.results).filter(Boolean).length : 0;
            return (
              <ArchiveRow key={a.id} shared={a.src === 'ai'} onRowClick={() => reopen(a)}
                title={<span dir="ltr" className="text-sm font-bold">{a.title}</span>}
                chips={<>
                  <MiniChip tone="blue">{a.lvl}</MiniChip>
                  <MiniChip>{a.src === 'ai' ? '✨ معلم' : a.src === 'import' ? '📥 واردشده' : '📦 بانک'}</MiniChip>
                  <MiniChip>{faDate(a.ts)}</MiniChip>
                  {a.done && a.results ? <MiniChip tone="green">{toFa(okN)}/{toFa(tot)} درست ✓</MiniChip> : <MiniChip>ناتمام</MiniChip>}
                </>}>
                <ArcBtn icon="open" title="بازگشایی" onClick={() => reopen(a)} />
                <ArcBtn icon="retake" title="آزمون دوباره (بدون پاسخ)" onClick={() => retake(a)} />
                <ArcBtn icon="print" title="چاپ A4 — سؤال و پاسخنامه" onClick={() => openPrint(a)} />
                <ArcBtn icon="delete" title="حذف" onClick={async () => { if (await ask('حذف تمرین', `«${a.title}» برای همیشه حذف می‌شود. مطمئن هستی؟`)) removeFromHist(a.id); }} />
              </ArchiveRow>
            );
          })}
        </ArchivePanel>

        {importOpen && (
          <ModalBackdrop className="flex items-center justify-center bg-black/40 px-4" onClose={() => setImportOpen(false)}>
            <div dir="rtl" className="w-full max-w-md rounded-2xl bg-card dark:bg-sunken border border-line shadow-lg p-4 space-y-3" onClick={e => e.stopPropagation()}>
              <p className="text-sm font-extrabold text-ink">📥 وارد کردن خروجی هوش مصنوعی</p>
              <p className="text-xs text-muted leading-5">JSON خروجی پرامپت، یا فقط متنی که جای‌خالی‌ها را به شکل <span dir="ltr">{'{{mit;mod;mit + Dativ}}'}</span> دارد، را بچسبان.</p>
              <textarea value={importText} onChange={e => setImportText(e.target.value)} dir="ltr" rows={9} placeholder='{"title":"…","titleFa":"…","fa":"…","text":"Ich fahre {{mit;mod}} dem Bus …"}' className="w-full border-2 border-line rounded-xl px-3 py-2 text-xs bg-card dark:bg-page outline-none focus:border-primary" />
              <div className="flex gap-2">
                <button onClick={doImport} disabled={!importText.trim()} className="flex-1 py-2.5 rounded-xl text-sm font-extrabold text-white bg-primary-solid disabled:opacity-50">ذخیره و شروع</button>
                <button onClick={() => setImportOpen(false)} className="px-4 py-2.5 rounded-xl text-sm font-bold border border-line text-muted">بستن</button>
              </div>
            </div>
          </ModalBackdrop>
        )}
      </div>
    );
  }

  /* ═══════════════ صفحهٔ تمرین ═══════════════ */
  const answered = gaps.filter(g => (answers[g.no] || '').trim()).length;
  const okN = results ? Object.values(results).filter(Boolean).length : 0;
  const bankMode = ex.mode === 'bank';

  const gapEl = (g: (typeof gaps)[number]) => {
    const val = answers[g.no] || '';
    if (checked && results) {
      const ok = results[g.no];
      return (
        <span key={`g${g.no}`} className="inline-flex flex-col items-center align-middle mx-0.5 leading-tight">
          <span className={`px-1.5 rounded-lg border-b-2 text-base font-bold ${ok ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'border-red-500/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 line-through'}`}>{val || '—'}</span>
          {!ok && <span className="text-2xs font-bold text-emerald-700 dark:text-emerald-300">{g.ans}</span>}
        </span>
      );
    }
    if (bankMode) {
      return (
        <button key={`g${g.no}`} onClick={() => setSel(sel === g.no ? null : g.no)}
          className={`inline-block min-w-[64px] mx-0.5 px-2 rounded-lg border-b-2 text-base font-bold text-center align-middle transition ${sel === g.no ? 'border-primary bg-primary/10 text-primary' : 'border-primary/40 bg-primary/5 text-primary'}`}>
          {val || <span className="text-2xs text-muted">{toFa(g.no)}</span>}
        </button>
      );
    }
    return (
      <input key={`g${g.no}`} ref={el => { inputs.current[g.no] = el; }} value={val} dir="ltr"
        onChange={e => setAns(g.no, e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); inputs.current[g.no + 1]?.focus(); } }}
        placeholder={toFa(g.no)} autoCapitalize="none" autoCorrect="off" spellCheck={false}
        style={{ width: `${Math.max(6, g.ans.length + 3)}ch` }}
        className="mx-0.5 px-1.5 py-0.5 text-base font-bold text-center align-middle border-b-2 border-primary/50 bg-primary/5 text-primary rounded-lg outline-none focus:border-primary" />
    );
  };

  const fillChip = (w: string) => {
    const target = sel ?? gaps.find(g => !(answers[g.no] || '').trim())?.no ?? null;
    if (target === null) return;
    setAns(target, w);
    const nxt = gaps.find(g => g.no > target && !(answers[g.no] || '').trim());
    setSel(nxt ? nxt.no : null);
  };

  return (
    <div dir="rtl" className="space-y-3">
      {printPreview}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h2 dir="ltr" className="text-base font-extrabold text-ink truncate text-right">{ex.title}</h2>
          {ex.titleFa && checked && <p className="text-xs text-muted mt-0.5">{ex.titleFa}</p>}
          <div className="flex gap-1.5 mt-1 flex-wrap">
            <MiniChip tone="blue">{ex.lvl}</MiniChip>
            {ex.topic && <MiniChip>{ex.topic}</MiniChip>}
            <MiniChip>{ex.src === 'ai' ? '✨ معلم' : ex.src === 'import' ? '📥 واردشده' : '📦 بانک آفلاین'}</MiniChip>
          </div>
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => doSpeak(pcPlain(segs, checked))} title="خواندن متن" className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-line text-muted">🔊</button>
          <button onClick={() => setScreen('config')} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-line text-muted">ساخت جدید / آرشیو</button>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-card dark:bg-sunken px-3 py-2 flex items-center justify-between text-sm">
        <span className="text-muted font-bold">{checked ? `نتیجه: ${toFa(okN)} از ${toFa(gaps.length)} درست ${okN === gaps.length ? '🎉' : ''}` : `پاسخ‌داده‌شده: ${toFa(answered)} از ${toFa(gaps.length)}`}</span>
        {checked && <div className="h-2 w-28 rounded-full bg-slate-100 dark:bg-page overflow-hidden"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round((okN / Math.max(1, gaps.length)) * 100)}%` }} /></div>}
      </div>

      {bankMode && !checked && (
        <div className="rounded-xl border border-line bg-card dark:bg-sunken p-2.5">
          <p className="text-2xs text-muted mb-1.5">یک جای خالی را انتخاب کن (یا مستقیم روی کلمه بزن) — هر کلمه به همان تعدادِ لازم قابل استفاده است. چند کلمهٔ اضافه هم هست.</p>
          <div dir="ltr" className="flex flex-wrap gap-1.5">
            {Array.from(new Set(chips)).map(w => {
              const left = chipAvail(w);
              return <button key={w} disabled={left <= 0} onClick={() => fillChip(w)} className="px-2.5 py-1 rounded-lg text-sm font-bold border border-line bg-slate-50 dark:bg-page text-ink disabled:opacity-35">{w}{chips.filter(c => c === w).length > 1 ? <sup className="ml-0.5 text-2xs text-muted">×{left}</sup> : null}</button>;
            })}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-card dark:bg-sunken px-4 py-4 shadow-sm" dir="ltr" style={{ textAlign: 'left' }}>
        <p className="text-lg leading-[2.6] text-ink" style={{ textAlign: 'left' }}>
          {segs.map((s, i) => (s.t === 'txt' ? <span key={`t${i}`}>{s.x}</span> : gapEl(s)))}
        </p>
      </div>

      {!checked ? (
        <div className="flex gap-2">
          <button onClick={check} disabled={answered === 0} className="flex-1 py-3 rounded-xl text-sm font-extrabold text-white bg-primary-solid disabled:opacity-50">✔️ بررسی</button>
          <button onClick={() => { setAnswers({}); setSel(null); persist(ex, {}, null, false); }} className="px-4 py-3 rounded-xl text-sm font-bold border border-line text-muted">پاک‌کردن</button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* تحلیل دسته‌ها */}
          <div className="bg-card border border-line rounded-2xl p-3 space-y-1.5">
            <p className="text-xs font-extrabold text-ink">📊 عملکرد به تفکیک دستهٔ گرامری (ضعیف‌ترین اول)</p>
            {tagStats.map(t => (
              <div key={t.tag} className="flex items-center gap-2 text-xs">
                <span className="w-36 shrink-0 font-bold text-ink truncate">{PC_TAG_INFO[t.tag].fa}</span>
                <div className="h-2 flex-1 rounded-full bg-slate-100 dark:bg-page overflow-hidden"><div className={`h-full rounded-full ${t.ok === t.n ? 'bg-emerald-500' : t.ok === 0 ? 'bg-red-500' : 'bg-amber-500'}`} style={{ width: `${Math.round((t.ok / t.n) * 100)}%` }} /></div>
                <span className="text-muted w-10 text-left" dir="ltr">{t.ok}/{t.n}</span>
              </div>
            ))}
          </div>

          {/* ایرادها */}
          {gaps.some(g => !results![g.no]) && (
            <div className="bg-card border border-line rounded-2xl p-3 space-y-2">
              <p className="text-xs font-extrabold text-ink">❌ ایرادها و قاعده</p>
              {gaps.filter(g => !results![g.no]).map(g => {
                const given = (answers[g.no] || '').trim();
                const near = given ? pcNearHint(given, g) : '';
                return (
                  <div key={g.no} className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-2.5 space-y-1">
                    <p dir="ltr" className="text-left text-sm text-ink">({g.no}) {pcSentence(segs, g.no, `【${g.ans}】`)}</p>
                    <p className="text-xs"><span className="font-bold text-red-600">نوشتی:</span> <span dir="ltr">{given || '—'}</span> <span className="font-bold text-emerald-700 mr-2">درست:</span> <span dir="ltr">{[g.ans, ...g.alts].join(' / ')}</span></p>
                    {near && <p className="text-xs text-amber-700 dark:text-amber-300">💡 {near}</p>}
                    <p className="text-xs text-muted leading-5"><b>[{PC_TAG_INFO[g.tag].fa}]</b> {g.note || PC_TAG_INFO[g.tag].rule}</p>
                    {why[g.no] ? (
                      <div className="space-y-2">
                        <p className="text-xs text-ink leading-6 whitespace-pre-wrap bg-card rounded-lg p-2 border border-line">{why[g.no]}</p>
                        <InlineTeacherChat
                          hint="دربارهٔ همین جای خالی بپرس: چرا این حالت/آرتیکل، تفاوت با حرف اضافهٔ دیگر، مثال بیشتر…"
                          context={`جملهٔ تمرین: «${pcSentence(segs, g.no, '___')}»\nپاسخ درست: «${[g.ans, ...g.alts].join(' / ')}»\nپاسخ زبان‌آموز: «${given || '(خالی)'}»\nقاعده: ${g.note || PC_TAG_INFO[g.tag].rule}\nتوضیح قبلی معلم: ${why[g.no]}`}
                        />
                      </div>
                    )
                      : <button onClick={() => explainAI(g.no)} disabled={whyBusy === g.no} className="text-2xs font-bold text-primary disabled:opacity-50">{whyBusy === g.no ? '⏳ …' : '🧠 چرا؟ (توضیح معلم)'}</button>}
                  </div>
                );
              })}
            </div>
          )}

          {ex.fa && (
            <div className="bg-card border border-line rounded-2xl p-3">
              <p className="text-xs font-extrabold text-ink mb-1">🇮🇷 ترجمهٔ فارسی</p>
              <p className="text-sm text-muted leading-7">{ex.fa}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => retake(ex)} className="py-2.5 rounded-xl text-xs font-extrabold border-2 border-primary text-primary bg-card dark:bg-sunken">🔁 آزمون دوباره</button>
            <button onClick={() => setScreen('config')} className="py-2.5 rounded-xl text-xs font-extrabold text-white bg-primary-solid">✨ ساخت جدید</button>
            <button onClick={saveMistakes} disabled={okN === gaps.length} className="col-span-2 py-2.5 rounded-xl text-xs font-bold border border-line text-ink bg-card dark:bg-sunken disabled:opacity-40">📓 غلط‌ها ← دفتر خطاها</button>
          </div>
        </div>
      )}
    </div>
  );
};
