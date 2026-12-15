import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, Printer } from 'lucide-react';
import {
  PREP_CASES, PREP_MNEMONICS, PrepEntry, PrepKase, kaseName,
  allPrepCases, deletePrepCase, loadPrepCustom, loadPrepDeleted, loadPrepEdits,
  removePrepEdit, restorePrepCase, savePrepCustom, upsertPrepEdit,
} from '../data/prepCases';
import { LEVELS, VP, splitEx } from '../data/verbPrep';
import { speak } from '../utils/audio';
import { generateWithGemini, parseAI } from '../utils/ai';
import { describeAiError, generateText, hasApiKey } from '../utils/aiProvider';
import { getExplain, saveExplain } from '../utils/aiCache';
import { PrintPreview, toFa, useConfirm } from './trainerUI';
import { PageOverlay } from './PageOverlay';
import { VerbPhrase } from './VerbPhrase';
import { VPP_PRINT_CSS } from './VerbPrep';

import { EyeOffG, EyeOn } from './EyeGlyph';
import { greetFirst } from '../utils/userName';
/**
 * تب آموزشی «جدول حروف اضافه و حالت‌ها» زیر دستهٔ حروف اضافه (کنار «یادگیری فعل‌ها»).
 * همان جدول داخلی (data/prepCases.ts) که علامت +A/+D/+G را در واژگان کنار حروف اضافه می‌گذارد
 * اینجا به‌صورت آموزشی نمایش داده می‌شود: فیلتر حالت و سطح، جستجوی آلمانی/فارسی، مثال، و حالت خودآزمایی با چشم.
 *
 * درخواست کاربر (هم‌سطح «یادگیری فعل‌ها»):
 *   - دکمهٔ چاپ: هر فیلتر (حالت/سطح/جستجو) که روی صفحه است همان لیست در پیش‌نمایش A4 مشترک چاپ می‌شود
 *   - افزودن حرف اضافهٔ جدید (هوش مصنوعی / دستی / گروهی) + بازیابی حذف‌شده‌ها
 *   - ویرایش ✏️، حذف 🗑️ و چت با معلم 💬 برای همهٔ حروف اضافه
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

const KASES: PrepKase[] = ['A', 'D', 'G', 'A/D'];
const printKase = (k: PrepKase) => (k === 'A' ? '+Akk' : k === 'D' ? '+Dat' : k === 'G' ? '+Gen' : '+Akk/Dat');
const KASE_ORDER: Record<string, number> = { A: 0, D: 1, G: 2, 'A/D': 3 };

const card = 'bg-card border border-line rounded-2xl p-4 space-y-3';
const inp = 'w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-primary';

const toVP = (e: PrepEntry): VP => ({ id: `${e.prep}|prep`, verb: e.prep, prep: '', kase: e.kase, fa: e.fa, ex: e.ex });

const aiReady = (): boolean => { try { return !!hasApiKey(); } catch { return false; } };

interface ChatMsg { role: 'user' | 'ai'; text: string }
const QUICK_QS = ['چرا این حالت؟', 'یک مثال دیگر بده', 'تفاوت با حرف اضافهٔ هم‌معنی؟', 'چطور یادش بگیرم؟'];

interface EditForm { prep: string; kase: PrepKase; lvl: string; fa: string; ex: string; exFa: string; ex2: string; ex2Fa: string; note: string }
const emptyForm = (lvl = 'B1'): EditForm => ({ prep: '', kase: 'A', lvl, fa: '', ex: '', exFa: '', ex2: '', ex2Fa: '', note: '' });
const formOf = (e: PrepEntry): EditForm => ({ prep: e.prep, kase: e.kase, lvl: e.lvl, fa: e.fa, ex: e.ex, exFa: e.exFa || '', ex2: e.ex2 || '', ex2Fa: e.ex2Fa || '', note: e.note || '' });

/** فرم → ردیف جدول؛ در صورت نامعتبر بودن، متن خطا برمی‌گرداند */
const entryFromForm = (f: EditForm): PrepEntry | string => {
  const prep = f.prep.trim().toLowerCase();
  if (!/^[a-zäöüß]+(?:-[a-zäöüß]+)*$/.test(prep)) return 'حرف اضافه باید یک واژهٔ آلمانی تک‌کلمه‌ای باشد (مثل während).';
  if (!KASES.includes(f.kase)) return 'حالت دستوری را انتخاب کن.';
  const fa = f.fa.trim(); const ex = f.ex.trim();
  if (!fa || !ex) return 'معنی فارسی و جملهٔ مثال لازم است.';
  if (!splitEx(ex, prep)) return 'جملهٔ مثال باید همان حرف اضافه را به‌صورت واژهٔ جدا داشته باشد.';
  const e: PrepEntry = { prep, kase: f.kase, fa, ex, exFa: f.exFa.trim(), lvl: f.lvl || 'B1' };
  if (f.kase === 'A/D' && f.ex2.trim()) { e.ex2 = f.ex2.trim(); e.ex2Fa = f.ex2Fa.trim(); }
  if (f.note.trim()) e.note = f.note.trim();
  return e;
};

/** یک شیء خام (خروجی AI یا خط گروهی) → ردیف معتبر یا null */
const entryFromRaw = (o: any, lvl: string): PrepEntry | null => {
  const r = entryFromForm({
    prep: String(o?.prep || ''), kase: String(o?.kase || '').toUpperCase().replace(/\s/g, '') as PrepKase, lvl,
    fa: String(o?.fa || ''), ex: String(o?.ex || ''), exFa: String(o?.exFa || ''),
    ex2: String(o?.ex2 || ''), ex2Fa: String(o?.ex2Fa || ''), note: String(o?.note || ''),
  });
  return typeof r === 'string' ? null : r;
};

export const PrepCaseTable: React.FC<{ onShowToast?: (m: string, e?: boolean) => void }> = ({ onShowToast }) => {
  const toast = (m: string, err?: boolean) => { if (onShowToast) onShowToast(m, err); };
  const [kf, setKf] = useState<KFilter>('all');
  const [lvl, setLvl] = useState('');
  const [search, setSearch] = useState('');
  const [hideCase, setHideCase] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  // داده‌های کاربر: افزوده‌ها / ویرایش ردیف‌های پایه / حذف‌شده‌ها
  const [custom, setCustom] = useState<PrepEntry[]>(() => loadPrepCustom());
  const [edits, setEdits] = useState<Record<string, PrepEntry>>(() => loadPrepEdits());
  const [deletedIds, setDeletedIds] = useState<string[]>(() => loadPrepDeleted());
  const delSet = useMemo(() => new Set(deletedIds), [deletedIds]);
  // custom/edits/deletedIds فقط برای بازرسم‌کردن‌اند؛ منبع حقیقت همان allPrepCases() است
  const all = useMemo(() => allPrepCases(), [custom, edits, deletedIds]);
  const deletedList = useMemo(() => PREP_CASES.filter(e => delSet.has(e.prep)).map(e => edits[e.prep] || e), [delSet, edits]);
  const byPrep = useMemo(() => new Map(all.map(e => [e.prep, e])), [all]);

  const [addOpen, setAddOpen] = useState(false);
  const [addLvl, setAddLvl] = useState('B1');
  const [f, setF] = useState<EditForm>(() => emptyForm());
  const [bulk, setBulk] = useState('');
  const [aiKase, setAiKase] = useState<PrepKase>('G');
  const [aiBusy, setAiBusy] = useState(false);
  const [editOrig, setEditOrig] = useState<PrepEntry | null>(null);
  const [editF, setEditF] = useState<EditForm>(() => emptyForm());
  const { ask, dialog } = useConfirm();

  // چت با معلم
  const [chatId, setChatId] = useState<string | null>(null);
  const [chats, setChats] = useState<Record<string, ChatMsg[]>>({});
  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (chatId !== null) setTimeout(() => chatEndRef.current?.scrollIntoView({ block: 'end' }), 120); }, [chatId, chats]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: all.length, A: 0, D: 0, G: 0, 'A/D': 0 };
    for (const e of all) c[e.kase]++;
    return c;
  }, [all]);

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all
      .filter(e => kf === 'all' || e.kase === kf)
      .filter(e => !lvl || e.lvl === lvl)
      .filter(e => !q || e.prep.includes(q) || e.fa.includes(search.trim()) || e.ex.toLowerCase().includes(q))
      .slice()
      .sort((a, b) => a.prep.localeCompare(b.prep, 'de'));
  }, [all, kf, lvl, search]);

  const mnemo = kf === 'all' ? null : PREP_MNEMONICS.find(m => m.kase === kf) || null;

  const toggleReveal = (p: string) =>
    setRevealed(prev => { const n = new Set(prev); if (n.has(p)) n.delete(p); else n.add(p); return n; });

  /* ───────── چاپ (درخواست کاربر): همان فهرستی که با فیلتر فعلی دیده می‌شود ───────── */
  const [printOpen, setPrintOpen] = useState(false);
  useEffect(() => {
    if (!printOpen) return;
    const off = () => setPrintOpen(false);
    window.addEventListener('afterprint', off);
    return () => window.removeEventListener('afterprint', off);
  }, [printOpen]);
  const printGroups = useMemo(() => {
    const map = new Map<PrepKase, PrepEntry[]>();
    for (const e of list) { const arr = map.get(e.kase); if (arr) arr.push(e); else map.set(e.kase, [e]); }
    return [...map.entries()]
      .sort((a, b) => (KASE_ORDER[a[0]] ?? 9) - (KASE_ORDER[b[0]] ?? 9))
      .map(([k, es]) => [k, [...es].sort((a, b) => a.prep.localeCompare(b.prep, 'de'))] as [PrepKase, PrepEntry[]]);
  }, [list]);
  const printDate = useMemo(() => { try { return new Date().toLocaleDateString('fa-IR'); } catch { return ''; } }, []);
  const printMeta = useMemo(() => [
    kf === 'all' ? 'همهٔ حالت‌ها' : kaseName(kf),
    lvl || 'همهٔ سطح‌ها',
    search.trim() ? `جستجو: «${search.trim()}»` : '',
  ].filter(Boolean).join(' • '), [kf, lvl, search]);

  /* ───────── افزودن / ویرایش / حذف ───────── */
  /** تداخل نام با ردیف دیگر (فعال یا حذف‌شدهٔ پایه) */
  const clash = (prep: string, selfOrig?: string): string | null => {
    if (all.some(e => e.prep === prep && (e.editOf || e.prep) !== selfOrig && e.prep !== selfOrig)) return 'این حرف اضافه از قبل در جدول هست.';
    if (delSet.has(prep) && prep !== selfOrig) return 'این حرف اضافه در فهرست «حذف‌شده‌ها» هست — از پاپ‌آپ افزودن بازیابی‌اش کن.';
    return null;
  };

  const addCustom = (items: PrepEntry[]): number => {
    const seen = new Set<string>();
    const fresh: PrepEntry[] = [];
    for (const it of items) {
      if (seen.has(it.prep) || clash(it.prep)) continue;
      seen.add(it.prep); fresh.push({ ...it, custom: true });
    }
    if (!fresh.length) { toast('همهٔ این حروف اضافه از قبل در جدول هستند.', true); return 0; }
    const nc = [...custom, ...fresh]; setCustom(nc); savePrepCustom(nc);
    toast(`${fresh.length} حرف اضافه اضافه شد.`);
    return fresh.length;
  };

  const addOne = () => {
    const r = entryFromForm({ ...f, lvl: addLvl });
    if (typeof r === 'string') { toast(r, true); return; }
    const c = clash(r.prep); if (c) { toast(c, true); return; }
    if (addCustom([r])) setF(emptyForm(addLvl));
  };

  const addBulk = () => {
    const items = bulk.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const [prep, kase, fa, ex, exFa, ex2, ex2Fa] = l.split('|').map(x => (x || '').trim());
      return entryFromRaw({ prep, kase, fa, ex, exFa, ex2, ex2Fa }, addLvl);
    }).filter((x): x is PrepEntry => !!x);
    if (!items.length) { toast('هیچ خط معتبری پیدا نشد.', true); return; }
    addCustom(items); setBulk('');
  };

  const askAi = async () => {
    if (aiBusy) return;
    if (!aiReady()) { toast('هوش مصنوعی در تنظیمات برنامه فعال نیست.', true); return; }
    setAiBusy(true);
    const have = all.map(e => e.prep).join(', ');
    const caseTxt = aiKase === 'A/D' ? 'two-way (Wechselpräpositionen, Akkusativ or Dativ)' : kaseName(aiKase);
    const prompt = `List 8 more German prepositions (CEFR level ${addLvl === 'A1–A2' ? 'A2' : addLvl}) governing ${caseTxt} that are NOT in this list: ${have}. Return ONLY a JSON array: [{"prep":"lowercase single word","kase":"A or D or G or A/D","fa":"short Persian meaning","ex":"simple German example sentence that contains the preposition as a separate word","exFa":"Persian translation of the example","ex2":"only for A/D: second example with Dativ (Wo?)","ex2Fa":"Persian translation of ex2"}]`;
    try {
      const arr = parseAI(await generateWithGemini(prompt, { timeoutMs: 60000, retries: 1 })) as any[];
      const items = arr.map(o => entryFromRaw(o, addLvl)).filter((x): x is PrepEntry => !!x);
      if (!items.length) throw new Error('پاسخ نامعتبر بود.');
      addCustom(items);
    } catch (e) { toast(describeAiError(e), true); }
    finally { setAiBusy(false); }
  };

  const openEdit = (e: PrepEntry) => { setEditF(formOf(e)); setEditOrig(e); };
  const origOf = (e: PrepEntry): string => e.editOf || e.prep;
  const saveEdit = () => {
    if (!editOrig) return;
    const r = entryFromForm(editF);
    if (typeof r === 'string') { toast(r, true); return; }
    const orig = origOf(editOrig);
    const c = clash(r.prep, editOrig.custom ? editOrig.prep : orig); if (c) { toast(c, true); return; }
    if (editOrig.custom) {
      const nc = custom.map(x => (x.prep === editOrig.prep ? { ...r, custom: true } : x));
      setCustom(nc); savePrepCustom(nc);
      toast('حرف اضافه ویرایش شد.');
    } else {
      setEdits(upsertPrepEdit(orig, r));
      toast('حرف اضافه ویرایش شد — بازگشت به نسخهٔ اصلی از داخل همین پاپ‌آپ ممکن است.');
    }
    setEditOrig(null);
  };
  const delPrep = async (e: PrepEntry) => {
    if (e.custom) {
      if (await ask('حذف حرف اضافه', `«${e.prep}» برای همیشه از جدول تو حذف می‌شود. مطمئن هستی؟`)) {
        const nc = custom.filter(c => c.prep !== e.prep); setCustom(nc); savePrepCustom(nc);
        toast('حرف اضافه حذف شد.');
      }
    } else if (await ask('حذف حرف اضافه', `«${e.prep}» از جدول پنهان می‌شود؛ دیتاست پایه دست‌نخورده می‌ماند و هر وقت بخواهی از «افزودن حرف اضافهٔ جدید» بازیابی‌اش می‌کنی. مطمئن هستی؟`)) {
      setDeletedIds(deletePrepCase(origOf(e)));
      toast('حرف اضافه حذف شد — از بخش «افزودن حرف اضافهٔ جدید» قابل بازیابی است.');
    }
  };
  const restoreOne = (orig: string) => { setDeletedIds(restorePrepCase(orig)); toast('حرف اضافه بازیابی شد.'); };
  const restoreAll = () => {
    let ids = deletedIds;
    for (const e of deletedList) ids = restorePrepCase(origOf(e));
    setDeletedIds(ids); toast('همهٔ حروف اضافهٔ حذف‌شده بازیابی شدند.');
  };

  /* ───────── چت با معلم ───────── */
  const sendChat = async (override?: string) => {
    if (!chatId || chatBusy) return;
    const q0 = (override || chatDraft).trim();
    if (!q0) return;
    const e = byPrep.get(chatId);
    if (!e) return;
    const hist = chats[chatId] || [];
    const shared = QUICK_QS.includes(q0) && !hist.some(m => m.role === 'user' && m.text === q0);
    const parts = [e.prep, e.kase, e.fa, e.ex, e.lvl, q0];
    setChats(c => ({ ...c, [chatId]: [...(c[chatId] || []), { role: 'user', text: q0 }] }));
    setChatDraft(''); setChatBusy(true);
    try {
      const sys = `تو معلم صبور آلمانی برای فارسی‌زبانان هستی؛ موضوع: «حروف اضافه و حالت دستوری (Präpositionen und Kasus)».
حرف اضافهٔ مورد بحث: «${e.prep} + ${kaseName(e.kase)}» (${e.fa}) — مثال: «${e.ex}» — سطح: ${e.lvl}.${e.kase === 'A/D' ? '\nقاعده: Wohin? (حرکت) → Akkusativ · Wo? (مکان/وضعیت) → Dativ.' : ''}
پاسخ‌ها: فارسی، کوتاه (۲–۵ جمله)، با مثال آلمانی وقتی کمک می‌کند.`;
      const convo = shared ? '' : hist.map(m => (m.role === 'user' ? 'دانش‌آموز: ' : 'معلم: ') + m.text).join('\n');
      const saved = shared ? await getExplain('pcq', parts) : null;
      if (!saved && !aiReady()) throw new Error('هوش مصنوعی در تنظیمات برنامه فعال نیست.');
      const out = saved || await generateText(`${sys}\n\n${convo ? 'گفتگوی تاکنون:\n' + convo + '\n\n' : ''}پرسش تازهٔ دانش‌آموز: ${q0}`, { timeoutMs: 60000, retries: 1 });
      if (shared && !saved) saveExplain('pcq', parts, out.trim());
      setChats(c => ({ ...c, [chatId]: [...(c[chatId] || []), { role: 'ai', text: greetFirst(out.trim(), hist) }] }));
    } catch (err) {
      setChats(c => ({ ...c, [chatId]: [...(c[chatId] || []), { role: 'ai', text: '⚠️ ' + describeAiError(err) }] }));
    } finally { setChatBusy(false); setTimeout(() => chatEndRef.current?.scrollIntoView({ block: 'end' }), 100); }
  };

  const chipBase = 'px-3 py-1.5 rounded-full text-xs font-bold border';
  const chipOn = 'bg-primary-solid text-white border-primary';
  const chipOff = 'bg-card dark:bg-card border-line dark:border-line';

  const KaseSel = (value: PrepKase, onChange: (k: PrepKase) => void) => (
    <select className={inp} value={value} onChange={e => onChange(e.target.value as PrepKase)}>
      <option value="A">Akkusativ</option><option value="D">Dativ</option><option value="G">Genitiv</option><option value="A/D">Akkusativ/Dativ</option>
    </select>
  );

  /** فیلدهای مشترک فرم افزودن و ویرایش */
  const FormFields = (v: EditForm, set: (x: EditForm) => void, withLvl: boolean) => (
    <>
      <div className={`grid gap-2 ${withLvl ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <input dir="ltr" className={inp} placeholder="Präposition (z. B. während)" value={v.prep} onChange={e => set({ ...v, prep: e.target.value })} />
        {KaseSel(v.kase, k => set({ ...v, kase: k }))}
        {withLvl && <select className={inp} value={v.lvl} onChange={e => set({ ...v, lvl: e.target.value })}>{LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</select>}
      </div>
      <input className={inp} placeholder="معنی فارسی" value={v.fa} onChange={e => set({ ...v, fa: e.target.value })} />
      <input dir="ltr" className={inp} placeholder={v.kase === 'A/D' ? 'Beispielsatz mit Akkusativ (Wohin?)' : 'Beispielsatz (mit der Präposition)'} value={v.ex} onChange={e => set({ ...v, ex: e.target.value })} />
      <input className={inp} placeholder="ترجمهٔ فارسی مثال" value={v.exFa} onChange={e => set({ ...v, exFa: e.target.value })} />
      {v.kase === 'A/D' && (
        <>
          <input dir="ltr" className={inp} placeholder="Beispielsatz mit Dativ (Wo?) — اختیاری" value={v.ex2} onChange={e => set({ ...v, ex2: e.target.value })} />
          <input className={inp} placeholder="ترجمهٔ فارسی مثال دوم" value={v.ex2Fa} onChange={e => set({ ...v, ex2Fa: e.target.value })} />
        </>
      )}
      <input className={inp} placeholder="نکتهٔ کوتاه فارسی — اختیاری" value={v.note} onChange={e => set({ ...v, note: e.target.value })} />
    </>
  );

  return (
    <div className="space-y-3 text-right max-w-3xl mx-auto">
      {/* راهنمای کوتاه: علامت در واژگان چطور دیده می‌شود */}
      <div className="bg-card border border-line rounded-2xl p-3 text-xs leading-6">
        <b className="block text-sm mb-1">📐 حرف اضافه + حالت دستوری</b>
        هر حرف اضافه‌ای که در کتابخانه‌ات داری، در واژگان، پروفایل و فلش‌کارت مثل فعل‌ها علامت حالت می‌گیرد:{' '}
        <span dir="ltr" className="inline-flex gap-3 font-sans align-middle">
          {(['für', 'mit', 'während', 'an'] as const).map(p => {
            const e = byPrep.get(p);
            return e ? <VerbPhrase key={p} vp={toVP(e)} className="text-base" /> : null;
          })}
        </span>
      </div>

      {/* فیلتر حالت */}
      <div className="grid grid-cols-5 gap-1.5">
        {FILTERS.map(fl => (
          <button
            key={fl.id}
            onClick={() => setKf(fl.id)}
            className={`py-2 px-1 rounded-xl text-2xs font-bold border transition flex flex-col items-center gap-0.5 ${kf === fl.id ? 'bg-primary-solid text-white border-transparent shadow-sm' : 'bg-card dark:bg-card border-line text-muted dark:text-muted'}`}
          >
            <span className="text-base leading-none">{fl.icon}</span>
            <span dir="ltr" className="font-sans">{fl.label}</span>
            <span className={`text-2xs font-extrabold px-1.5 py-0.5 rounded-full ${kf === fl.id ? 'bg-card/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-muted dark:text-muted'}`}>{toFa(counts[fl.id])}</span>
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
        {hideCase ? <><EyeOn /> نمایش دوبارهٔ حالت‌ها</> : <><EyeOffG /> خودآزمایی: حالت‌ها را بپوشان و حدس بزن</>}
      </button>

      <div className="bg-card border border-line rounded-2xl p-3 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-1">
          <b className="text-base">حروف اضافه <span className="text-xs font-normal text-muted">({toFa(list.length)})</span></b>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-2xs text-muted">مرتب بر اساس الفبای آلمانی</span>
            {/* برگهٔ A4 با همان فیلتر/جستجویی که دیده می‌شود */}
            <button
              onClick={() => setPrintOpen(true)}
              disabled={!list.length}
              title="برگهٔ A4 فهرست حروف اضافه با معنی فارسی و جملهٔ مثال"
              aria-label="برگهٔ A4 فهرست حروف اضافه"
              className="w-9 h-9 rounded-lg bg-primary-solid text-white flex items-center justify-center flex-shrink-0 active:scale-[.97] transition disabled:opacity-40"
            ><Printer size={15} /></button>
          </div>
        </div>
        {list.length === 0 && <div className="text-sm text-muted py-3 text-center">حرف اضافه‌ای با این فیلتر/جستجو پیدا نشد.</div>}
        {list.map(e => {
          const shown = !hideCase || revealed.has(e.prep);
          const dual = e.kase === 'A/D';
          return (
            <div key={e.prep} className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1.5">
              {/* خط ۱: آیکن‌ها + سطح و حالت دستوری کامل */}
              <div dir="ltr" className="flex items-center gap-1.5 flex-wrap">
                <button onClick={() => delPrep(e)} className="text-base opacity-80 hover:opacity-100" aria-label="حذف حرف اضافه" title={e.custom ? 'حذف (با تأییدیه)' : 'حذف از جدول (قابل بازیابی)'}>🗑️</button>
                <button onClick={() => openEdit(e)} className="text-base opacity-80 hover:opacity-100" aria-label="ویرایش حرف اضافه" title="ویرایش حرف اضافه">✏️</button>
                <button onClick={() => setChatId(e.prep)} className="text-base" aria-label="گفتگو با معلم" title="گفتگو با معلم">💬</button>
                <button onClick={() => speak(e.ex)} disabled={!shown} title={!shown ? 'بعد از دیدن پاسخ فعال می‌شود' : 'پخش'} className="text-base disabled:opacity-25 disabled:cursor-not-allowed" aria-label="پخش">🔊</button>
                {hideCase && (
                  <button onClick={() => toggleReveal(e.prep)} title={shown ? 'پنهان‌کردن' : 'نمایش حالت'} aria-label={shown ? 'پنهان‌کردن' : 'نمایش حالت'} className="w-7 h-7 rounded-lg border border-line bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
                    {shown ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                )}
                <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-primary-100 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300 font-sans">{e.lvl}</span>
                {shown && <span className={`text-2xs font-bold px-2 py-0.5 rounded-full font-sans ${kCol(e.kase)}`}>{kaseName(e.kase)}</span>}
                {!e.custom && edits[origOf(e)] && <span dir="rtl" className="text-2xs font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">ویرایش‌شده</span>}
                {e.custom && <span dir="rtl" className="text-2xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">افزودهٔ من</span>}
              </div>
              {/* خط ۲: چپ = حرف اضافه + حالت (A / D / G)، راست = معنی فارسی */}
              <div dir="ltr" className="flex items-start justify-between gap-3">
                <div className="text-left flex-shrink-0">
                  {shown
                    ? <VerbPhrase vp={toVP(e)} className="text-lg" />
                    : <span dir="ltr" className="font-sans"><b className="font-extrabold text-lg">{e.prep}</b> <span className="text-slate-400 text-xs font-bold">+ ؟</span></span>}
                </div>
                <div dir="rtl" className="text-sm text-right leading-6 min-w-0">{e.fa}</div>
              </div>
              {shown && (
                <>
                  {/* خط ۳: مثال آلمانی (چپ) — خط ۴: ترجمهٔ فارسی (راست) */}
                  <div dir="ltr" className="text-sm leading-7 text-left">
                    {dual && <span className="vp-case-a text-2xs font-bold mr-1.5">A · Wohin?</span>}
                    {e.ex}
                  </div>
                  {e.exFa && <div dir="rtl" className="text-xs text-muted text-right leading-6">{e.exFa}</div>}
                  {dual && e.ex2 && (
                    <>
                      <div dir="ltr" className="text-sm leading-7 text-left">
                        <span className="vp-case-d text-2xs font-bold mr-1.5">D · Wo?</span>
                        {e.ex2}
                      </div>
                      {e.ex2Fa && <div dir="rtl" className="text-xs text-muted text-right leading-6">{e.ex2Fa}</div>}
                    </>
                  )}
                  {e.note && <div className="text-2xs text-muted text-right leading-5">💡 {e.note}</div>}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* افزودن حرف اضافه — مثل «افزودن فعل جدید» */}
      <button
        onClick={() => setAddOpen(true)}
        className="w-full py-3 rounded-xl border-2 border-dashed border-primary/50 text-primary text-sm font-bold hover:bg-primary/5 active:scale-[.99] transition"
      >
        ➕ افزودن حرف اضافهٔ جدید
        <span className="block text-2xs font-medium mt-0.5 opacity-80">ساخت با هوش مصنوعی، افزودن دستی یا گروهی — با بستن، به همین‌جا برمی‌گردی</span>
      </button>

      {/* ---------------- ADD ---------------- */}
      {addOpen && (
        <PageOverlay icon="➕" title="افزودن حرف اضافهٔ جدید" subtitle="با بستن، دقیقاً به همان جای قبلی برمی‌گردی" onClose={() => setAddOpen(false)}>
          <div className="space-y-3">
            <div className={card + ' !p-3 flex items-center gap-3'}>
              <span className="text-xs font-bold flex-shrink-0">سطح حروف اضافهٔ افزوده:</span>
              <select value={addLvl} onChange={e => setAddLvl(e.target.value)} className={inp}>{LEVELS.map(l => <option key={l} value={l}>{l}</option>)}</select>
            </div>
            <div className={card}>
              <div className="font-extrabold text-sm">🤖 ساخت حروف اضافهٔ بیشتر با هوش مصنوعی</div>
              <p className="text-xs text-muted">برای حالت انتخاب‌شده ۸ حرف اضافهٔ جدید (که در جدول نیست) ساخته و اضافه می‌شود.</p>
              <div className="flex gap-2"><div className="flex-1">{KaseSel(aiKase, setAiKase)}</div><button onClick={askAi} disabled={aiBusy} className="px-4 h-10 rounded-xl bg-primary-solid text-white font-bold text-xs disabled:opacity-40">{aiBusy ? '⏳ …' : 'بساز'}</button></div>
            </div>
            <div className={card}>
              <div className="font-extrabold text-sm">✍️ افزودن یک حرف اضافه</div>
              {FormFields(f, setF, false)}
              <button onClick={addOne} className="w-full h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm">افزودن</button>
            </div>
            <div className={card}>
              <div className="font-extrabold text-sm">📋 افزودن گروهی (هر خط یک حرف اضافه)</div>
              <p className="text-2xs text-muted" dir="ltr">prep|A or D or G or A/D|فارسی|Beispielsatz|ترجمهٔ مثال|(A/D: ex2|ترجمه)</p>
              <textarea dir="ltr" rows={4} className={inp} value={bulk} onChange={e => setBulk(e.target.value)} placeholder="wegen|G|به‌خاطرِ|Wegen des Regens bleiben wir zu Hause.|به‌خاطر باران در خانه می‌مانیم." />
              <button onClick={addBulk} className="w-full h-11 rounded-xl border border-primary text-primary dark:text-primary-300 font-bold text-sm">افزودن همه</button>
            </div>
            {custom.length > 0 && (
              <div className={card}>
                <div className="font-extrabold text-sm">حروف اضافهٔ افزودهٔ من ({toFa(custom.length)})</div>
                {custom.map(e => (
                  <div key={e.prep} className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2">
                    <div className="min-w-0 text-sm"><b dir="ltr" className="font-sans">{e.prep}</b> <span className={`text-2xs px-1.5 rounded-full ${kCol(e.kase)}`}>{kaseName(e.kase)}</span> <span className="text-2xs text-slate-500">{e.lvl}</span><div className="truncate text-xs text-muted">{e.fa}</div></div>
                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button onClick={() => openEdit({ ...e, custom: true })} className="text-base px-1" title="ویرایش" aria-label="ویرایش">✏️</button>
                      <button onClick={() => delPrep({ ...e, custom: true })} className="text-red-500 text-xl px-1" title="حذف (با تأییدیه)">✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {deletedList.length > 0 && (
              <div className={card}>
                <div className="flex items-center justify-between gap-2">
                  <div className="font-extrabold text-sm">حروف اضافهٔ حذف‌شده ({toFa(deletedList.length)})</div>
                  <button onClick={restoreAll} className="text-2xs font-bold text-primary px-2 py-1 rounded-lg border border-primary/40">↺ بازیابی همه</button>
                </div>
                <p className="text-2xs text-muted">این ردیف‌ها از جدول پایه پنهان شده‌اند و با «بازیابی» برمی‌گردند.</p>
                {deletedList.map(e => (
                  <div key={origOf(e)} className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2">
                    <div className="min-w-0 text-sm"><b dir="ltr" className="font-sans">{e.prep}</b> <span className={`text-2xs px-1.5 rounded-full ${kCol(e.kase)}`}>{kaseName(e.kase)}</span>{edits[origOf(e)] && <span className="text-2xs font-bold px-1.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">ویرایش‌شده</span>}<div className="truncate text-xs text-muted">{e.fa}</div></div>
                    <button onClick={() => restoreOne(origOf(e))} className="text-primary font-bold text-xs px-2 py-1.5 rounded-lg border border-primary/40 flex-shrink-0 active:scale-[.97] transition">↺ بازیابی</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </PageOverlay>
      )}

      {/* ---------------- EDIT ---------------- */}
      {editOrig && (
        <PageOverlay icon="✏️" title="ویرایش حرف اضافه" subtitle="تغییرها فوراً در جدول، چاپ و علامت حالتِ واژگان اعمال می‌شود" onClose={() => setEditOrig(null)}>
          <div className={card}>
            <div className="font-extrabold text-sm">ویرایش «<span dir="ltr" className="font-sans">{editOrig.prep}</span>»</div>
            {editOrig.custom
              ? <p className="text-2xs text-muted">این حرف اضافه جزو افزوده‌های خودت است و مستقیم ویرایش می‌شود.</p>
              : <p className="text-2xs text-muted">این ردیف از دیتاست پایهٔ برنامه است؛ ویرایش به‌صورت نسخهٔ جایگزین ذخیره می‌شود و بازگشت به نسخهٔ اصلی از دکمهٔ پایین همین پاپ‌آپ ممکن است.</p>}
            {FormFields(editF, setEditF, true)}
            <p className="text-2xs text-muted">جملهٔ مثال باید همان حرف اضافه را به‌صورت واژهٔ جدا داشته باشد.</p>
            <div className="flex gap-2">
              <button onClick={saveEdit} className="flex-1 h-11 rounded-xl bg-emerald-600 text-white font-bold text-sm active:scale-[.99] transition">💾 ذخیرهٔ تغییرها</button>
              <button onClick={() => setEditOrig(null)} className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-600 font-bold text-sm">انصراف</button>
            </div>
            {!editOrig.custom && (
              <button
                onClick={() => { setEdits(removePrepEdit(origOf(editOrig))); toast('نسخهٔ اصلی دیتاست بازگردانده شد.'); setEditOrig(null); }}
                disabled={!edits[origOf(editOrig)]}
                className="w-full h-10 rounded-xl border border-primary/40 text-primary text-xs font-bold disabled:opacity-40"
                title={edits[origOf(editOrig)] ? 'لغو ویرایش و بازگشت به دادهٔ اصلی دیتاست' : 'این حرف اضافه هنوز ویرایش نشده'}
              >↺ بازگردانی به نسخهٔ اصلی دیتاست</button>
            )}
          </div>
        </PageOverlay>
      )}

      {/* ---------------- چت با معلم ---------------- */}
      {chatId !== null && createPortal(
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/40" onClick={() => setChatId(null)}>
          <div dir="rtl" className="w-full sm:max-w-md bg-card rounded-t-2xl sm:rounded-2xl shadow-lg border border-line max-h-[78vh] flex flex-col" onClick={e => e.stopPropagation()}>
            {(() => {
              const e = byPrep.get(chatId);
              if (!e) return null;
              const msgs = chats[chatId] || [];
              return (
                <>
                  <div className="px-4 py-2.5 border-b border-line flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-ink">💬 معلم — <span dir="ltr">{e.prep}</span> + {kaseName(e.kase)}</p>
                      <p className="text-2xs text-muted truncate">{e.fa}</p>
                    </div>
                    <button onClick={() => setChatId(null)} className="px-2 py-1 rounded-lg text-xs font-bold text-muted shrink-0">✕</button>
                  </div>
                  <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2 min-h-[180px]">
                    {msgs.length === 0 && <p className="text-2xs text-muted py-3 text-center">دربارهٔ همین حرف اضافه بپرس: «چرا این حالت؟»، «یک مثال دیگر بده»، …</p>}
                    {msgs.map((m, i) => (
                      <div key={i} className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-6 whitespace-pre-wrap ${m.role === 'user' ? 'bg-primary-solid text-white ml-auto' : 'bg-slate-50 dark:bg-slate-800/60 text-ink border border-line dark:border-line'}`}>
                        {m.text}
                      </div>
                    ))}
                    {chatBusy && <p className="text-2xs text-muted">معلم در حال نوشتن…</p>}
                    <div ref={chatEndRef} />
                  </div>
                  <div className="px-3 pb-2 flex flex-wrap gap-1.5">
                    {QUICK_QS.map(q => (
                      <button key={q} onClick={() => sendChat(q)} disabled={chatBusy} className="px-2.5 py-1 rounded-full text-2xs font-bold border border-line text-muted disabled:opacity-50">{q}</button>
                    ))}
                  </div>
                  <div className="px-3 pb-3 flex gap-1.5">
                    <input
                      value={chatDraft}
                      onChange={ev => setChatDraft(ev.target.value)}
                      onKeyDown={ev => { if (ev.key === 'Enter') sendChat(); }}
                      placeholder="پرسشت را بنویس…"
                      className="flex-1 border-2 border-line rounded-lg px-3 py-2 text-xs bg-card dark:bg-sunken outline-none"
                    />
                    <button onClick={() => sendChat()} disabled={chatBusy || !chatDraft.trim()} className="px-4 rounded-lg text-xs font-extrabold text-white bg-primary-solid disabled:opacity-50">فرستادن</button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>,
        document.body
      )}

      {/* ── پیش‌نمایش چاپ — همان PrintPreview و استایل برگهٔ «یادگیری فعل‌ها» ── */}
      {printOpen && (
        <PrintPreview
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          title={<span dir="ltr" style={{ fontFamily: 'Georgia, serif' }}>Präpositionen und Kasus</span>}
          docTitle="Präpositionen und Kasus"
          meta={<><span dir="ltr">+Akk/+Dat/+Gen</span> — فهرست حروف اضافه با معنی و مثال • {toFa(list.length)} حرف اضافه • {printMeta} • {printDate}</>}
          hint="پیش‌نمایش برگهٔ A4 — فهرست حروف اضافه با معنی فارسی و جملهٔ مثال"
          questions={
            <div dir="ltr">
              <style>{VPP_PRINT_CSS}</style>
              <div className="vpp-head">
                <div className="vpp-title">Präpositionen und Kasus</div>
                <div className="vpp-sub">حروف اضافه و حالت‌ها — {toFa(list.length)} حرف اضافه • {printMeta} • {printDate}</div>
              </div>
              <div className="vpp-rule" />
              <div className="vpp-cols">
                {printGroups.map(([k, es]) => (
                  <div className="vpp-group" key={k}>
                    <div className="vpp-ghead"><span>{kaseName(k)}</span><span className="vpp-gcount">{toFa(es.length)} حرف اضافه</span></div>
                    {es.map(e => {
                      const sp = splitEx(e.ex, e.prep);
                      const sp2 = e.ex2 ? splitEx(e.ex2, e.prep) : null;
                      return (
                        <div className="vpp-item" key={e.prep}>
                          <div className="vpp-line">
                            <span className="vpp-verb" dir="ltr">
                              <span className="vpp-prep">{e.prep}</span>{' '}
                              <span className="vpp-case">{printKase(e.kase)}</span>
                              {e.custom && <span className="vpp-star"> *</span>}
                            </span>
                            <span className="vpp-fa" dir="rtl">{e.fa}</span>
                          </div>
                          <div className="vpp-ex" dir="ltr">
                            {e.kase === 'A/D' && <b style={{ fontStyle: 'normal' }}>Wohin? </b>}
                            {sp ? (<>{sp[0]}<span className="vpp-exprep">{sp[1]}</span>{sp[2]}</>) : e.ex}
                          </div>
                          {e.ex2 && (
                            <div className="vpp-ex" dir="ltr">
                              <b style={{ fontStyle: 'normal' }}>Wo? </b>
                              {sp2 ? (<>{sp2[0]}<span className="vpp-exprep">{sp2[1]}</span>{sp2[2]}</>) : e.ex2}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="vpp-legend">
                <span dir="ltr">+Akk</span> = Akkusativ · <span dir="ltr">+Dat</span> = Dativ · <span dir="ltr">+Gen</span> = Genitiv · <span dir="ltr">+Akk/Dat</span> = Wechselpräposition (Wohin? → Akk · Wo? → Dat)
                {list.some(e => e.custom) && <> · <span className="vpp-star" dir="ltr">*</span> = افزودهٔ خودت</>}
              </div>
            </div>
          }
        />
      )}

      {dialog}
    </div>
  );
};

export default PrepCaseTable;
