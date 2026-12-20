/**
 * KompositaTrainer.tsx — تمرین «Komposita» (واژه‌های مرکب + آرتیکل)، مطابق برگهٔ کتاب:
 *   «Bilden Sie sinnvolle Komposita und ergänzen Sie den Artikel» — یک بخش از واژه داده می‌شود (…vertrag / Freizeit…)،
 *   بخش دیگر و آرتیکل را بنویس. چند پاسخ درست ممکن است؛ هر پاسخ معتبرِ بانک قبول است.
 *
 * یک صفحه (بدون تب)، هم‌شکل بقیهٔ تمرین‌ها:
 *   سطح ← تعداد ← موضوع (فهرست آبشاری) ← «شروع با بانک آماده (بدون اینترنت)» / «ساخت آزمون جدید با معلم»
 *   و زیر آن «آزمون‌های ذخیره‌شده» (ادامه/مشاهده، آزمون دوباره، چاپ، حذف، آیکون ابر برای برگه‌های ساخته‌شده با معلم).
 * بررسی برای هر ردیف جداست: بانک تمرین ← لیست واژگان ← de.wiktionary ← (غلط تایپی؟) ← «وجود ندارد» + پیشنهاد کنترل با AI.
 * کنار دکمهٔ بررسی هر ردیف آیکون «چت با معلم» است.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExerciseHeader } from './ExerciseHeader';
import { IconBtn } from './IconBtn';
import { SearchInput } from './SearchInput';
import { Undo2, Lightbulb, MessageCircle, Eye, Sparkles, X as XIcon, SendHorizontal, ChevronDown } from 'lucide-react';
import { ArchivePanel, ArchiveRow, ArcBtn, CountChips, LevelChips, MiniChip, PrimaryBtn, PrintPreview, Section, TopicInput, faDate, prFa, prG, toFa, useConfirm } from './trainerUI';
import { card, chip, inp } from './ui';
import { showToast } from '../utils/feedback';
import { describeAiError, generateText, hasApiKey, unwrapChatText } from '../utils/aiProvider';
import { pushAiBank, fetchAiBank, aiBankMarkSeen, aiBankSeenIds, mergeAiBank, aiBankTrimOutbox } from '../utils/aiBank';
import type { Word } from '../types';
import { dictCandidates, dictTranslate, type DictHit } from '../utils/dictSuggest';
import { loadList, saveList, EXTRAS_EVENT } from '../utils/trainerKit';
import { copyText } from '../utils/clipboard';
import { recordPractice } from '../utils/practiceTracker';
import { KOMP_TOPICS } from '../data/kompositaBank';
import {
  ARTS, KOMP_EVENT, KOMP_HIST_KEY, KOMP_LEVELS,
  addUserItems, addVerifiedSol, allItems, buildKompPrompt, fits, generateKompItems, missingPart, parseKompImport,
  nk, nkLoose, resolveCompound, scoreOf, topicTitle, uid, uniqueItems, verifyCompound,
  type Art, type FoundIn, type KItem, type KPos, type KSol, type KVerdict, type VocabLite,
} from '../utils/komposita';

/* ───────────── مدل برگه ───────────── */
interface ChatMsg { role: 'user' | 'ai'; text: string }
interface Row {
  itemId: string; pos: KPos; given: string; topic: string; sols: KSol[];
  art?: string; typed?: string; verdict?: KVerdict; full?: string;
  hinted?: boolean; hint?: string; shown?: boolean; aiNote?: string;
  found?: FoundIn; suggest?: KSol; offline?: boolean; chat?: ChatMsg[];
}
interface Sheet {
  id: string; ts: number; title: string; ai: boolean; example: string;
  rows: Row[]; checked: boolean; score?: number;
  level?: string; topic?: string;
  /** کپی «آزمون دوباره» — در بانک مشترک ابری نیست */
  local?: boolean;
}
const BANK_SKILL = 'komp';
/** نسخهٔ تمیز برای بانک مشترک — بدون پاسخ‌ها، نمره و گفتگوها */
const toBank = (s: Sheet): Sheet => ({ ...s, checked: false, score: undefined, local: undefined, rows: s.rows.map(r => cleanRow(r)) });
const MAX_HIST = 30;
/** امضای برگه = مجموعهٔ ردیف‌هایش؛ برگهٔ هم‌امضا فقط یک بار (جدیدترین) در «ذخیره‌شده‌ها» می‌ماند */
const sheetSig = (s: Sheet): string => s.rows.map(r => r.itemId).sort().join('|');
const dedupe = (list: Sheet[]): Sheet[] => { const seen = new Set<string>(); return list.filter(s => { const k = sheetSig(s); if (seen.has(k)) return false; seen.add(k); return true; }); };
const loadHist = (): Sheet[] => dedupe(loadList<Sheet>(KOMP_HIST_KEY).filter(s => s && s.id && Array.isArray(s.rows)));
/** فقط وقتی واقعاً روی دیسک نوشته شد true می‌دهد (saveList در پر بودن حافظه بی‌صدا شکست می‌خورد) */
const writeHist = (arr: Sheet[]): boolean => {
  try {
    const json = JSON.stringify(arr);
    localStorage.setItem(KOMP_HIST_KEY, json);
    if (localStorage.getItem(KOMP_HIST_KEY) !== json) return false;
    try { window.dispatchEvent(new CustomEvent(EXTRAS_EVENT)); } catch { /* ignore */ }
    return true;
  } catch { return false; }
};
/** پیشرفتِ تمرین نباید گم شود: اگر حافظه پر بود، به‌ترتیب کش ابری را کم می‌کنیم، گفتگوها/یادداشت‌های برگه‌های قدیمی را سبک می‌کنیم و در آخر قدیمی‌ترین‌ها را کنار می‌گذاریم */
const saveHist = (h: Sheet[]): void => {
  let arr = h.slice(0, MAX_HIST);
  if (writeHist(arr)) return;
  aiBankTrimOutbox(12);
  if (writeHist(arr)) return;
  const slim = (s: Sheet): Sheet => ({ ...s, rows: s.rows.map(r => ({ ...r, chat: undefined, aiNote: undefined, hint: undefined })) });
  arr = arr.map((s, i) => (i < 3 ? s : slim(s)));
  if (writeHist(arr)) return;
  for (const n of [20, 12, 6]) { arr = arr.slice(0, n); if (writeHist(arr)) return; }
  try { showToast('حافظهٔ مرورگر پر است؛ آخرین برگه‌ها ذخیره نشد. از «پشتیبان‌گیری» نسخه بگیر و دادهٔ اضافه را پاک کن.'); } catch { /* ignore */ }
};

const shuffle = <T,>(a: T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const fmt = (n: number) => toFa(Number.isInteger(n) ? n : n.toFixed(1));
function cleanRow(r: Row): Row { return ({ itemId: r.itemId, pos: r.pos, given: r.given, topic: r.topic, sols: r.sols }); }
const rowFrom = (it: KItem): Row => ({ itemId: it.id, pos: it.pos, given: it.given, topic: it.topic, sols: it.sols });
const exampleFor = (topics: string[]): string => {
  const pool = topics.length ? KOMP_TOPICS.filter(t => topics.includes(t.id)) : KOMP_TOPICS;
  const t = pool.length ? pool[Math.floor(Math.random() * pool.length)] : KOMP_TOPICS[0];
  return t.ex;
};

const finalize = (rows: Row[]): { checked: boolean; score?: number } => {
  const done = rows.length > 0 && rows.every(r => r.verdict);
  return { checked: done, score: done ? rows.reduce((n, r) => n + scoreOf(r.verdict, r.hinted), 0) : undefined };
};
const QUICK_QS = ['چرا این آرتیکل؟', 'یک مثال دیگر بده', 'معنی این ترکیب چیست؟'];

const verdictCls = (v?: KVerdict): string =>
  v === 'ok' || v === 'close' ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30'
    : v === 'art' || v === 'unknown' || v === 'typo' ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/30'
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

const RowBtn: React.FC<{ title: string; onClick: () => void; children: React.ReactNode; primary?: boolean; active?: boolean; disabled?: boolean }> =
  ({ title, onClick, children, primary, active, disabled }) => (
    <button type="button" data-no-ico title={title} aria-label={title} onClick={onClick} disabled={disabled}
      className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center flex-shrink-0 transition active:scale-95 disabled:opacity-40 ${
        primary ? 'bg-primary-solid text-white border-transparent'
          : active ? 'border-primary text-primary bg-primary-soft'
            : 'border-line text-muted hover:text-primary hover:border-primary/50'}`}>
      {children}
    </button>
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
interface Props { onClose?: () => void; onOpenHelp?: () => void; /** لیست واژگان کاربر — برای بررسی خودکار ردیف‌ها */ words?: Word[] }

export const KompositaTrainer: React.FC<Props> = ({ onClose, onOpenHelp, words }) => {
  const { ask } = useConfirm();
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const h = () => setVer(v => v + 1);
    window.addEventListener(KOMP_EVENT, h);
    return () => window.removeEventListener(KOMP_EVENT, h);
  }, []);

  const vocab = useMemo<VocabLite[]>(() => (words || []).map(w => ({ de: w.de, art: w.art, fa: w.fa })), [words]);

  const [hist, setHist] = useState<Sheet[]>(() => loadHist());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [printSheet, setPrintSheet] = useState<Sheet | null>(null);

  /* همگام‌سازی با بانک مشترک ابری (بی‌صدا در خطا) — فقط برگه‌های ساخته‌شده با معلم */
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const seen = aiBankSeenIds(BANK_SKILL);
        const cloud = await fetchAiBank<Sheet>(BANK_SKILL);
        if (!alive) return;
        aiBankMarkSeen(BANK_SKILL, cloud.map(c => c.id));
        setHist(prev => {
          const merged = dedupe(mergeAiBank(prev, cloud, seen));
          if (merged.length > prev.length) { saveHist(merged); return merged.slice(0, MAX_HIST); }
          return prev;
        });
        const have = new Set(cloud.map(c => c.id));
        loadHist().filter(x => x.ai && !x.local && !have.has(x.id)).slice(0, 25)
          .forEach(x => pushAiBank(BANK_SKILL, x.id, toBank(x), { level: x.level, topic: x.topic, count: x.rows.length }));
      } catch { /* بی‌صدا */ }
    })();
    return () => { alive = false; };
  }, []);

  /* هر تغییر برگه → ذخیرهٔ خودکار در آرشیو */
  const upsert = (s: Sheet) => {
    setHist(h => { const n = dedupe([s, ...h.filter(x => x.id !== s.id)]); saveHist(n); return n.slice(0, MAX_HIST); });
  };
  const update = (fn: (s: Sheet) => Sheet) => {
    setSheet(cur => { if (!cur) return cur; const n = fn(cur); upsert(n); return n; });
  };
  const openSheet = (s: Sheet) => { setSheet(s); setChatIdx(null); window.scrollTo?.({ top: 0 }); };
  const startSheet = (rows: Row[], title: string, ai: boolean, example: string, extra: Partial<Sheet> = {}): Sheet => {
    const s: Sheet = { id: uid(), ts: Date.now(), title, ai, example, rows, checked: false, ...extra };
    upsert(s); setSheet(s); setChatIdx(null);
    window.scrollTo?.({ top: 0 });
    return s;
  };

  /* ───────── تنظیمات شروع ───────── */
  const [level, setLevel] = useState('B1');
  const [count, setCount] = useState(10);
  const [topicSel, setTopicSel] = useState('');           // '' = همه، id موضوع، یا '__custom'
  const [customTopic, setCustomTopic] = useState('');
  const [busy, setBusy] = useState(false);

  const items = useMemo(() => uniqueItems(allItems()), [ver]);
  const pool = useMemo(() => items.filter(it => !topicSel || topicSel === '__custom' || it.topic === topicSel), [items, topicSel]);
  const topicLabel = topicSel === '__custom' ? customTopic.trim() : topicSel ? topicTitle(topicSel).replace(/\s*\(.*\)/, '') : '';

  /* ───────── جستجوی واژه: همهٔ ترکیب‌ها از بانک، لیست واژگان و de.wiktionary ───────── */
  interface SHit { art: string; word: string; fa?: string; from: 'bank' | 'vocab' | 'wiki' }
  const [sq, setSq] = useState('');
  const [wiki, setWiki] = useState<DictHit[]>([]);
  const [wikiBusy, setWikiBusy] = useState(false);
  const searchQ = sq.trim();
  const sk = nk(searchQ);
  const localHits = useMemo<SHit[]>(() => {
    if (sk.length < 2) return [];
    const out = new Map<string, SHit>();
    const add = (h: SHit) => { const k = nk(h.word); if (k && !out.has(k)) out.set(k, h); else if (k && h.fa && !out.get(k)!.fa) out.get(k)!.fa = h.fa; };
    const match = (w: string, fa?: string) => nk(w).includes(sk) || (!!fa && /[\u0600-\u06FF]/.test(searchQ) && fa.includes(searchQ));
    items.forEach(it => it.sols.forEach(x => { if (match(x.word, x.fa)) add({ art: x.art, word: x.word, fa: x.fa, from: 'bank' }); }));
    vocab.forEach(w => {
      const art = String(w.art || '').toLowerCase();
      const word = String(w.de || '').replace(/^(der|die|das)\s+/i, '').trim();
      if (ARTS.includes(art as Art) && word && !/\s/.test(word) && match(word, w.fa)) add({ art, word: cap(word), fa: w.fa, from: 'vocab' });
    });
    return [...out.values()];
  }, [sk, searchQ, items, vocab]);
  const localKeys = useRef<Set<string>>(new Set());
  localKeys.current = new Set(localHits.map(h => nk(h.word)));
  useEffect(() => {
    setWiki([]);
    if (sk.length < 2 || /[\u0600-\u06FF]/.test(searchQ)) { setWikiBusy(false); return; }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setWikiBusy(true);
      try {
        const heads = await dictCandidates(searchQ, [], ctl.signal);
        const rest = heads.filter(h => nk(h) !== sk && !localKeys.current.has(nk(h))).slice(0, 24);
        const hits = rest.length ? await dictTranslate(rest) : [];
        if (!ctl.signal.aborted) setWiki(hits.filter(h => ARTS.includes(h.art as Art)));
      } catch { /* بی‌صدا */ }
      if (!ctl.signal.aborted) setWikiBusy(false);
    }, 400);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [searchQ]);
  const searchList = useMemo<SHit[]>(() => {
    const all = [...localHits, ...wiki.map(h => ({ art: h.art, word: cap(h.de), fa: h.fa, from: 'wiki' as const }))];
    const rank = (h: SHit) => { const w = nk(h.word); return w.startsWith(sk) ? 0 : w.endsWith(sk) ? 1 : 2; };
    return all.sort((a, b) => rank(a) - rank(b) || a.word.length - b.word.length || a.word.localeCompare(b.word, 'de'));
  }, [localHits, wiki, sk]);

  const startFromBank = () => {
    if (!pool.length) { showToast('در این انتخاب هیچ ردیفی در بانک نیست.'); return; }
    const chosen = shuffle(pool).slice(0, count);
    startSheet(chosen.map(rowFrom), `Komposita — ${topicLabel || 'ترکیبی'}`, false,
      exampleFor(topicSel && topicSel !== '__custom' ? [topicSel] : []), { topic: topicLabel });
  };

  const aiLevel = level === 'همه' ? 'A2–B2' : level;

  /** از ردیف‌های ساخته‌شده (AI یا ورود دستی) برگه می‌سازد: بانک ← برگه ← «ذخیره‌شده‌ها» ← بانک مشترک ابری */
  const startFromMade = (made: Omit<KItem, 'id' | 't'>[], title: string): number => {
    addUserItems(made);                               // ذخیره در بانک (برچسب AI)
    const fresh = uniqueItems(allItems());
    const rows: Row[] = [];
    const seen = new Set<string>();
    made.forEach(m => {
      const it = fresh.find(x => x.pos === m.pos && nk(x.given) === nk(m.given));
      if (it && !seen.has(it.id)) { seen.add(it.id); rows.push(rowFrom(it)); }
    });
    if (!rows.length) throw new Error('ذخیره نشد: حافظهٔ مرورگر پر است یا ردیف معتبری نبود.');
    const s = startSheet(rows, title, true, exampleFor([]), { level: aiLevel, topic: topicLabel });
    pushAiBank(BANK_SKILL, s.id, toBank(s), { level: aiLevel, topic: topicLabel, count: rows.length });
    return rows.length;
  };

  const startAi = async () => {
    if (!hasApiKey()) { showToast('برای ساخت آزمون با معلم اول کلید معلم را در تنظیمات وارد کن.'); return; }
    setBusy(true);
    try {
      const made = await generateKompItems(topicLabel, aiLevel, count);
      const n = startFromMade(made, `Komposita AI — ${topicLabel || 'ترکیبی'} (${aiLevel})`);
      showToast(n < count
        ? `فقط ${toFa(n)} از ${toFa(count)} ردیف معتبر ساخته شد؛ ذخیره شد ☁️ (دوباره بزن تا کامل شود)`
        : `${toFa(n)} ردیف ساخته و در بانک ذخیره شد ☁️`);
    } catch (e) { showToast(describeAiError(e)); }
    setBusy(false);
  };

  /* ───────── ورود دستی از هوش مصنوعی بیرونی ───────── */
  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const [copied, setCopied] = useState(false);
  const manualPrompt = useMemo(
    () => buildKompPrompt(topicLabel, aiLevel, count, uniqueItems(allItems()).map(i => i.given)),
    [topicLabel, aiLevel, count, ver],
  );
  const copyPrompt = async () => {
    const ok = await copyText(manualPrompt);
    setCopied(ok);
    showToast(ok ? 'پرامپت کپی شد؛ در هوش مصنوعی دلخواهت بچسبان.' : 'کپی نشد؛ متن را دستی انتخاب و کپی کن.');
    if (ok) setTimeout(() => setCopied(false), 2000);
  };
  const pasteManual = async () => {
    try { const t = await navigator.clipboard.readText(); if (t) setManualText(t); else showToast('کلیپ‌بورد خالی است.'); }
    catch { showToast('اجازهٔ چسباندن نیست؛ متن را دستی در کادر بچسبان.'); }
  };
  const [manualNote, setManualNote] = useState('');
  const importManual = () => {
    try {
      const rep = parseKompImport(manualText);
      const n = startFromMade(rep.items, `Komposita (دستی) — ${topicLabel || 'ترکیبی'} (${aiLevel})`);
      setManualText(''); setManualOpen(false); setManualNote('');
      showToast(rep.rejected.length
        ? `${toFa(n)} ردیف وارد شد؛ ${toFa(rep.rejected.length)} ردیف رد شد`
        : `${toFa(n)} ردیف وارد و در بانک ذخیره شد ☁️`);
    } catch (e) { setManualNote(e instanceof Error ? e.message : 'متن قابل‌خواندن نبود.'); showToast('ساخت از متن انجام نشد؛ توضیح زیر کادر است.'); }
  };

  /* ───────── کار با برگه ───────── */
  const setRow = (i: number, patch: Partial<Row>) =>
    update(s => {
      const rows = s.rows.map((r, k) => (k === i ? { ...r, ...patch } : r));
      return { ...s, rows, ...finalize(rows) };
    });
  /** ویرایش پاسخ: نتیجهٔ قبلیِ همین ردیف باطل می‌شود تا دوباره بررسی شود */
  const editRow = (i: number, patch: Partial<Row>) =>
    setRow(i, { ...patch, verdict: undefined, full: undefined, found: undefined, suggest: undefined, offline: undefined, aiNote: undefined });

  const hintFor = (i: number) => {
    const r = sheet!.rows[i];
    const sol = r.sols[0];
    if (!sol) return;
    const miss = missingPart(r.pos, r.given, sol.word);
    setRow(i, { hinted: true, hint: `${sol.art} · ${cap(miss).slice(0, 2)}…` });
  };

  /* بررسی یک ردیف (پشت پرده: بانک ← لیست واژگان ← de.wiktionary ← غلط تایپی) */
  const [busyRows, setBusyRows] = useState<Record<string, boolean>>({});
  const checkRow = async (i: number, snap?: Sheet) => {
    const cur = snap || sheet;
    if (!cur) return;
    const r = cur.rows[i];
    if (!r || r.shown) return;
    if (!(r.typed || '').trim()) { showToast('اول بخش جا‌افتاده را بنویس.'); return; }
    const key = `${cur.id}:${i}`;
    setBusyRows(b => ({ ...b, [key]: true }));
    try {
      const res = await resolveCompound(r, r.art || '', r.typed || '', vocab);
      let sols = r.sols;
      if (res.learn && fits(r.pos, r.given, res.learn.word) && !sols.some(x => nk(x.word) === nk(res.learn!.word))) {
        addVerifiedSol({ id: r.itemId }, res.learn);
        sols = [...sols, res.learn];
      }
      setRow(i, { verdict: res.verdict, full: res.full, found: res.found, suggest: res.suggest, offline: res.offline, sols, aiNote: undefined });
    } catch { showToast('بررسی انجام نشد؛ دوباره تلاش کن.'); }
    setBusyRows(b => { const n = { ...b }; delete n[key]; return n; });
  };

  const checkAll = async () => {
    const snap = sheet;
    if (!snap) return;
    for (let i = 0; i < snap.rows.length; i++) {
      const r = snap.rows[i];
      if (r.verdict || r.shown) continue;
      if (!(r.typed || '').trim()) { setRow(i, { verdict: 'bad', full: '' }); continue; }
      await checkRow(i, snap);
    }
    recordPractice(1);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const applySuggest = (i: number) => {
    const r = sheet?.rows[i];
    if (!r?.suggest) return;
    const patch = { art: r.suggest.art, typed: missingPart(r.pos, r.given, r.suggest.word) };
    const next: Sheet = { ...sheet!, rows: sheet!.rows.map((x, k) => (k === i ? { ...x, ...patch } : x)) };
    editRow(i, patch);
    void checkRow(i, next);
  };

  const verifyAi = async (i: number) => {
    if (!sheet) return;
    const r = sheet.rows[i];
    if (!r.full) return;
    if (!hasApiKey()) { showToast('برای کنترل با هوش مصنوعی کلید معلم لازم است.'); return; }
    setRow(i, { aiNote: '⏳ در حال کنترل با هوش مصنوعی…' });
    try {
      const res = await verifyCompound(cap(r.full));
      if (res.valid && res.art && fits(r.pos, r.given, r.full)) {
        const sol: KSol = { art: res.art, word: cap(r.full), ...(res.fa ? { fa: res.fa } : {}) };
        addVerifiedSol({ id: r.itemId }, sol);
        const sols = [...r.sols, sol];
        const v: KVerdict = !r.art || r.art !== sol.art ? 'art' : 'ok';
        setRow(i, { sols, verdict: v, found: undefined, aiNote: `🤖 معتبر است و به بانک اضافه شد${res.fa ? ' — ' + res.fa : ''}` });
      } else {
        setRow(i, { verdict: 'bad', aiNote: `🤖 ${res.why || 'این واژه معتبر نیست.'}` });
      }
    } catch (e) { setRow(i, { aiNote: describeAiError(e) }); }
  };

  const retake = (s: Sheet) => {
    // همان برگه در همان جا از نو شروع می‌شود (برگهٔ تازه‌ای ذخیره نمی‌شود)؛ فقط آخرین پاسخ‌ها نگه داشته می‌شود
    const n: Sheet = { ...s, ts: Date.now(), checked: false, score: undefined, rows: s.rows.map(cleanRow) };
    upsert(n); setSheet(n); setChatIdx(null); window.scrollTo?.({ top: 0 });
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

  /* ───────── چت با معلم (برای هر ردیف) ───────── */
  const [chatIdx, setChatIdx] = useState<number | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const buildChat = (r: Row, q: string, convo: ChatMsg[]): string => {
    const gl = r.pos === 'e' ? `…${r.given} (Grundwort am Ende)` : `${r.given}… (Bestimmungswort am Anfang)`;
    return `Du bist ein geduldiger Deutschlehrer für persischsprachige Lerner. Aufgabe: sinnvolle Komposita bilden und den Artikel ergänzen.
Vorgegeben: ${gl}. Mögliche richtige Lösungen: ${r.sols.slice(0, 6).map(x => `${x.art} ${x.word}`).join(', ')}.
Der Lerner schrieb: Artikel „${r.art || '—'}“, Wort „${r.typed || '—'}“${r.full ? ` → „${cap(r.full)}“` : ''}.
${convo.length ? 'Bisheriges Gespräch:\n' + convo.map(m => (m.role === 'user' ? 'Lerner: ' : 'Lehrer: ') + m.text).join('\n') + '\n' : ''}Frage des Lerners: ${q}
Antworte kurz und klar auf Persisch (Farsi); Fachbegriffe und Beispiele auf Deutsch. Nur Text, kein JSON.`;
  };
  const sendChat = async (i: number, text: string) => {
    if (!sheet || chatBusy) return;
    const q = text.trim();
    if (!q) return;
    if (!hasApiKey()) { showToast('برای چت با معلم کلید معلم را در تنظیمات وارد کن.'); return; }
    const r = sheet.rows[i];
    const hist0 = r.chat || [];
    setChatBusy(true); setChatDraft('');
    setRow(i, { chat: [...hist0, { role: 'user', text: q }] });
    try {
      const ans = unwrapChatText(await generateText(buildChat(r, q, hist0), { timeoutMs: 60000, retries: 1 }));
      setRow(i, { chat: [...hist0, { role: 'user', text: q }, { role: 'ai', text: ans.trim() }] });
    } catch (e) {
      showToast(describeAiError(e));
      setRow(i, { chat: hist0 });
      setChatDraft(q);
    }
    setChatBusy(false);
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

  /* ───────── رندر: برگه ───────── */
  const renderSheet = (s: Sheet) => {
    const n = s.rows.length;
    const answered = s.rows.filter(r => (r.typed || '').trim()).length;
    return (
      <div className="space-y-3">
        {s.checked && (
          <div className={`${card} text-center space-y-2`}>
            <div className="text-3xl">{(s.score ?? 0) >= n * 0.8 ? '🎉' : (s.score ?? 0) >= n * 0.5 ? '👍' : '💪'}</div>
            <div className="text-lg font-extrabold">{fmt(s.score ?? 0)} از {toFa(n)}</div>
            <p className="text-xs text-muted">نیم‌نمره: واژه درست ولی آرتیکل غلط/خالی، غلط تایپی، یا استفاده از سرنخ.</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button onClick={() => retake(s)} className={chip(false)}>🔁 دوباره همین برگه</button>
              <button onClick={() => setSheet(null)} className={chip(true)}>🧱 برگهٔ جدید</button>
            </div>
          </div>
        )}

        <div className={`${card} space-y-1`}>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-sm font-extrabold" dir="ltr">Bilden Sie sinnvolle Komposita und ergänzen Sie den Artikel:</div>
            {s.ai && <MiniChip tone="blue">🤖 AI</MiniChip>}
          </div>
          <div className="text-xs text-muted" dir="ltr">Beispiel: {s.example}</div>
          <div className="text-2xs text-muted">آرتیکل را انتخاب کن، بخش جا‌افتاده را بنویس و جلوی همان ردیف «بررسی» را بزن. پاسخ‌های درستِ متعدد ممکن است؛ هر واژهٔ مرکبِ معتبر قبول است.</div>
        </div>

        {s.rows.map((r, i) => {
          const checking = !!busyRows[`${s.id}:${i}`];
          const locked = r.shown || checking;
          const foundNote = r.found === 'wiki' ? 'در de.wiktionary پیدا شد و به بانک اضافه شد'
            : r.found === 'vocab' ? 'در لیست واژگان خودت بود'
              : r.found === 'bank' ? 'در بانک تمرین بود' : '';
          return (
            <div key={i} className={`rounded-xl border-2 p-2.5 space-y-2 ${r.verdict ? verdictCls(r.verdict) : 'border-line bg-card'}`}>
              <div className="flex items-center gap-2 flex-wrap" dir="ltr">
                <span className="text-xs font-extrabold text-muted w-6">{i + 1}.</span>
                <ArtPicker value={r.art} onChange={a => editRow(i, { art: a })} disabled={locked} />
                <span className="inline-flex items-baseline font-sans text-lg font-bold">
                  {r.pos === 's' && <span>{r.given}</span>}
                  <input
                    data-kin={i}
                    value={r.typed || ''}
                    disabled={locked}
                    onChange={e => editRow(i, { typed: e.target.value })}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if ((r.typed || '').trim()) void checkRow(i); focusNext(i); } }}
                    placeholder={r.hint || (r.shown ? '—' : '…')}
                    autoCapitalize="none" autoCorrect="off" spellCheck={false} dir="ltr"
                    className="w-36 sm:w-44 mx-1 bg-transparent border-b-2 border-slate-400 focus:border-primary outline-none text-center text-base font-bold px-1 py-0.5 disabled:opacity-80"
                  />
                  {r.pos === 'e' && <span>{r.given}</span>}
                </span>
              </div>

              {/* دکمه‌های همین ردیف: بررسی + چت با معلم کنار هم؛ سرنخ و نمایش پاسخ */}
              <div className="flex items-center gap-1.5" dir="ltr">
                <button type="button" data-no-ico title="بررسی این ردیف" onClick={() => void checkRow(i)} disabled={locked || !(r.typed || '').trim()}
                  className="h-9 px-4 rounded-xl bg-primary-solid text-white text-xs font-bold flex-shrink-0 transition active:scale-95 disabled:opacity-40">
                  {checking ? <span className="animate-pulse">…</span> : 'بررسی'}
                </button>
                <RowBtn title="چت با معلم دربارهٔ همین ردیف" active={chatIdx === i} onClick={() => setChatIdx(chatIdx === i ? null : i)}>
                  <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
                </RowBtn>
                <span className="inline-flex gap-1.5 ms-auto">
                  {!r.shown && <RowBtn title="سرنخ (نیم‌نمره)" onClick={() => hintFor(i)} disabled={checking || !!r.hinted}><Lightbulb size={18} strokeWidth={1.75} aria-hidden="true" /></RowBtn>}
                  {!r.shown && <RowBtn title="پاسخ را نشان بده" onClick={() => setRow(i, { shown: true, verdict: 'bad', full: '' })} disabled={checking}><Eye size={18} strokeWidth={1.75} aria-hidden="true" /></RowBtn>}
                </span>
              </div>

              {(r.verdict || r.shown) && (
                <div className="text-xs space-y-1.5 border-t border-line pt-2" dir="rtl">
                  {r.verdict === 'ok' && <div className="font-bold text-emerald-700 dark:text-emerald-300">✅ درست: <span dir="ltr">{r.art} {cap(r.full || '')}</span></div>}
                  {r.verdict === 'close' && <div className="font-bold text-emerald-700 dark:text-emerald-300">✅ درست (املای دقیق: <span dir="ltr">{r.sols.find(x => nkLoose(x.word) === nkLoose(r.full || ''))?.word || r.full}</span>)</div>}
                  {r.verdict === 'art' && <div className="font-bold text-amber-700 dark:text-amber-300">🟡 واژه درست است ولی آرتیکل {r.art ? `«${r.art}» ` : ''}غلط/خالی بود؛ آرتیکل درست: <span dir="ltr">{r.sols.find(x => nk(x.word) === nk(r.full || ''))?.art}</span></div>}
                  {r.verdict === 'typo' && r.suggest && (
                    <div className="space-y-1.5">
                      <div className="font-bold text-amber-700 dark:text-amber-300">✏️ «<span dir="ltr">{cap(r.full || '')}</span>» غلط تایپی دارد — منظورت <span dir="ltr">«{r.suggest.art} {r.suggest.word}»</span> بود؟</div>
                      <button onClick={() => applySuggest(i)} className="rounded-lg bg-primary-solid text-white px-3 py-1.5 font-bold">اصلاح و بررسی دوباره</button>
                    </div>
                  )}
                  {r.verdict === 'unknown' && (
                    <div className="space-y-1.5">
                      <div className="font-bold text-amber-700 dark:text-amber-300">❓ ترکیب «<span dir="ltr">{cap(r.full || '')}</span>» وجود ندارد — در بانک تمرین، لیست واژگان و de.wiktionary پیدا نشد.{r.offline ? ' (اتصال به de.wiktionary ممکن نبود.)' : ''}</div>
                      {!r.aiNote && (hasApiKey()
                        ? <button onClick={() => void verifyAi(i)} className="rounded-lg bg-primary-solid text-white px-3 py-1.5 font-bold inline-flex items-center gap-1.5"><Sparkles size={14} aria-hidden="true" /> کنترل با هوش مصنوعی</button>
                        : <div className="text-muted">برای کنترل با هوش مصنوعی کلید معلم را در تنظیمات وارد کن.</div>)}
                    </div>
                  )}
                  {r.verdict === 'bad' && !r.shown && (r.typed || '').trim() && <div className="font-bold text-rose-700 dark:text-rose-300">❌ «<span dir="ltr">{cap(r.full || r.typed || '')}</span>» درست نیست.</div>}
                  {r.verdict === 'bad' && !r.shown && !(r.typed || '').trim() && <div className="font-bold text-rose-700 dark:text-rose-300">❌ بی‌پاسخ</div>}
                  {foundNote && (r.verdict === 'ok' || r.verdict === 'close' || r.verdict === 'art') && <div className="text-muted">{foundNote}</div>}
                  {r.aiNote && <div className="text-muted">{r.aiNote}</div>}
                  <div className="text-muted">پاسخ‌های بانک:</div>
                  <SolList sols={r.sols} />
                </div>
              )}

              {chatIdx === i && (
                <div className="rounded-xl border border-primary/40 bg-primary-50/40 dark:bg-primary-950/20 p-2.5 space-y-2" dir="rtl">
                  <div className="flex items-center justify-between text-2xs font-bold text-muted">
                    <span>گفتگو با معلم دربارهٔ همین ردیف</span>
                    <button onClick={() => setChatIdx(null)} aria-label="بستن" className="w-6 h-6 rounded-lg bg-card/70 dark:bg-sunken flex items-center justify-center"><XIcon size={14} aria-hidden="true" /></button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-2">
                    {(r.chat || []).length === 0 && <p className="text-2xs text-muted">هر سؤالی دربارهٔ همین ردیف داری بپرس.</p>}
                    {(r.chat || []).map((m, k) => (
                      <div key={k} className={`text-xs leading-6 rounded-lg px-2.5 py-1.5 max-w-[88%] ${m.role === 'user' ? 'bg-primary-solid text-white ml-auto' : 'bg-card dark:bg-sunken border border-line'}`} style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
                    ))}
                    {chatBusy && <div className="text-2xs text-muted animate-pulse">معلم دارد می‌نویسد…</div>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {QUICK_QS.map(qq => (
                      <button key={qq} onClick={() => void sendChat(i, qq)} disabled={chatBusy} className="text-2xs bg-card dark:bg-sunken border border-line rounded-full px-2 py-0.5 disabled:opacity-40">{qq}</button>
                    ))}
                  </div>
                  <div className="flex items-end gap-1.5">
                    <textarea value={chatDraft} onChange={e => setChatDraft(e.target.value)} rows={4} placeholder="دربارهٔ همین ردیف بپرس…"
                      className="flex-1 min-w-0 border-2 border-primary/50 rounded-lg px-3 py-2 text-base bg-card dark:bg-sunken outline-none resize-y" />
                    <button onClick={() => void sendChat(i, chatDraft)} disabled={chatBusy || !chatDraft.trim()} aria-label="ارسال"
                      className="w-10 h-10 rounded-lg bg-primary-solid text-white flex items-center justify-center flex-shrink-0 disabled:opacity-40"><SendHorizontal size={18} aria-hidden="true" /></button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {!s.checked && (
          <div className="space-y-2 sticky bottom-2">
            <PrimaryBtn onClick={() => void checkAll()} label={`✅ بررسی همهٔ ردیف‌ها (${toFa(answered)} از ${toFa(n)} پر شده)`} />
          </div>
        )}
      </div>
    );
  };

  /* ───────── رندر: صفحهٔ شروع (هم‌شکل بقیهٔ تمرین‌ها) + آزمون‌های ذخیره‌شده ───────── */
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
          <div className="space-y-2">
            <SearchInput value={sq} onChange={setSq} placeholder="جستجوی واژه — همهٔ ترکیب‌هایش را با آرتیکل نشان می‌دهد (مثلاً Arbeit)" ariaLabel="جستجوی ترکیب‌ها" />
            {searchQ.length >= 2 && (
              <div className="rounded-xl border border-line max-h-80 overflow-y-auto divide-y divide-line bg-card">
                {searchList.map(h => (
                  <div key={h.word} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span dir="ltr" className="font-sans text-sm font-bold flex-shrink-0"><span className="text-primary">{h.art}</span> {h.word}</span>
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] text-muted flex-shrink-0" title={h.from === 'bank' ? 'بانک تمرین' : h.from === 'vocab' ? 'لیست واژگان' : 'de.wiktionary'}>{h.from === 'bank' ? '📘' : h.from === 'vocab' ? '📚' : '🌐'}</span>
                      <span dir="rtl" className="text-xs text-muted truncate">{h.fa || ''}</span>
                    </span>
                  </div>
                ))}
                {wikiBusy && <div className="px-3 py-2 text-2xs text-muted animate-pulse">در حال جستجو در de.wiktionary…</div>}
                {!wikiBusy && searchList.length === 0 && <div className="px-3 py-3 text-xs text-muted text-center">ترکیبی پیدا نشد.</div>}
              </div>
            )}
          </div>
          <Section n="۱" label="سطح" hint="برای ساخت با معلم">
            <LevelChips value={level} onChange={setLevel} levels={[...KOMP_LEVELS, 'همه']} />
          </Section>
          <Section n="۲" label="تعداد">
            <CountChips value={count} onChange={setCount} counts={[5, 8, 10, 12]} />
          </Section>
          <Section n="۳" label="موضوع">
            <select value={topicSel} onChange={e => setTopicSel(e.target.value)} className={inp} aria-label="موضوع">
              <option value="">همهٔ موضوع‌ها (ترکیبی)</option>
              {KOMP_TOPICS.map(t => <option key={t.id} value={t.id}>{t.icon} {t.title}</option>)}
              <option value="__custom">✍️ موضوع دلخواه (برای معلم)…</option>
            </select>
            {topicSel === '__custom' && (
              <div className="mt-2">
                <TopicInput value={customTopic} onChange={setCustomTopic}
                  chips={['Wohnen', 'Arbeit', 'Reisen', 'Gesundheit', 'Technik', 'Umwelt', 'Schule', 'Essen']}
                  placeholder="مثلاً: Wohnen, Büro … (خالی = ترکیبی)" />
              </div>
            )}
          </Section>
          <div className="text-2xs text-muted">{toFa(pool.length)} ردیف در بانک برای این انتخاب موجود است.</div>
          <button onClick={startFromBank} disabled={!pool.length} className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm shadow-sm active:scale-[.99] transition disabled:opacity-60">▶ شروع با بانک آماده (بدون اینترنت)</button>
          <PrimaryBtn onClick={() => void startAi()} busy={busy} busyLabel="⏳ معلم دارد آزمون می‌سازد…" label="🚀 ساخت آزمون جدید با معلم" />
          <div className="border border-line rounded-xl">
            <button className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold" aria-expanded={manualOpen} onClick={() => setManualOpen(v => !v)}>
              <span>ساخت دستی (هوش مصنوعی بیرونی)</span>
              <ChevronDown size={18} className={`transition ${manualOpen ? 'rotate-180' : ''}`} />
            </button>
            {manualOpen && (
              <div className="p-3 pt-0 space-y-2">
                <p className="text-2xs text-muted">پرامپت با همین سطح، تعداد و موضوع ساخته می‌شود. کپی کن، در هوش مصنوعی دلخواهت بزن و جواب را اینجا بچسبان.</p>
                <textarea readOnly dir="ltr" rows={4} aria-label="پرامپت" className={`${inp} font-mono text-2xs`} value={manualPrompt} onFocus={e => e.target.select()} />
                <button className="w-full bg-primary-solid text-white py-2.5 rounded-xl font-bold text-xs active:scale-[.99] transition" onClick={() => void copyPrompt()}>{copied ? '✓ کپی شد' : '📋 کپی پرامپت'}</button>
                <textarea dir="ltr" rows={5} aria-label="پاسخ هوش مصنوعی" className={`${inp} font-mono text-2xs`} value={manualText}
                  placeholder="[ { &quot;pos&quot;: &quot;e&quot;, &quot;given&quot;: &quot;vertrag&quot;, … } ]" onChange={e => setManualText(e.target.value)} />
                {manualNote && <p className="text-2xs text-red-600 leading-5" dir="auto">{manualNote}</p>}
                <div className="flex gap-2">
                  <button className="flex-1 border border-line rounded-xl py-2.5 text-xs font-bold active:scale-[.99] transition" onClick={() => void pasteManual()}>📥 چسباندن</button>
                  <button className="flex-1 border border-line rounded-xl py-2.5 text-xs font-bold active:scale-[.99] transition disabled:opacity-40" disabled={!manualText && !manualNote} onClick={() => { setManualText(''); setManualNote(''); }}>🗑 پاک کردن</button>
                  <button className="flex-1 bg-emerald-600 text-white rounded-xl py-2.5 text-xs font-bold active:scale-[.99] transition disabled:opacity-50" disabled={!manualText.trim()} onClick={importManual}>▶ ساخت آزمون</button>
                </div>
              </div>
            )}
          </div>
        </div>

        <ArchivePanel title="آزمون‌های ذخیره‌شدهٔ «Komposita»" count={hist.length}
          emptyText="هر برگه‌ای که شروع کنی خودکار اینجا ذخیره می‌شود و می‌توانی ادامه بدهی، دوباره بزنی یا چاپ کنی.">
          {hist.map(s => (
            <ArchiveRow key={s.id} shared={s.ai && !s.local}
              title={<span dir="auto">{s.title}</span>}
              onRowClick={() => openSheet(s)}
              chips={<>
                <MiniChip>{faDate(s.ts)}</MiniChip>
                <MiniChip>{toFa(s.rows.length)} ردیف</MiniChip>
                {s.checked ? <MiniChip tone="green">{fmt(s.score ?? 0)}/{toFa(s.rows.length)}</MiniChip> : <MiniChip>ناتمام</MiniChip>}
                {s.ai && <MiniChip tone="blue">🤖 معلم</MiniChip>}
              </>}>
              <ArcBtn icon={s.checked ? 'view' : 'open'} title={s.checked ? 'مشاهده' : 'ادامه'} onClick={() => openSheet(s)} />
              <ArcBtn icon="retake" title="آزمون دوباره (بدون پاسخ)" onClick={() => retake(s)} />
              <ArcBtn icon="print" title="چاپ A4" onClick={() => setPrintSheet(s)} />
              <ArcBtn icon="delete" title="حذف" onClick={() => del(s)} />
            </ArchiveRow>
          ))}
        </ArchivePanel>
      </div>
    );
  };

  return (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="🧱 Komposita — واژه‌های مرکب" onHelp={onOpenHelp}
        onClose={sheet ? undefined : onClose}
        tools={sheet ? <IconBtn onClick={() => { setSheet(null); setChatIdx(null); }} title="بازگشت به صفحهٔ شروع"><Undo2 size={18} className="text-red-500" /></IconBtn> : undefined} />
      {sheet ? (
        <>
          <div className="flex items-center justify-end">
            <ArcBtn icon="print" title="چاپ A4" onClick={() => setPrintSheet(sheet)} />
          </div>
          {renderSheet(sheet)}
        </>
      ) : renderSetup()}
      {printNode}
    </div>
  );
};
