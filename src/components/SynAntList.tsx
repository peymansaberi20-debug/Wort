/**
 * SynAntList.tsx — تب «لیست» تمرین مترادف و متضاد: جدول چهارستونه (واژه | مترادف | متضاد | ترجمه)
 * از بانک داخلی + واژه‌های من + واژه‌های افزوده‌شده با هوش مصنوعی.
 *  - هدر جدول هنگام اسکرول ثابت می‌ماند
 *  - جستجو در همهٔ ستون‌ها؛ اگر چیزی پیدا نشد، پیشنهاد ساخت با هوش مصنوعی و افزودن به بانک
 *  - چاپ دقیقاً همان چیزی را چاپ می‌کند که با فیلترهای همین تب (سطح، نوع، جستجو) روی صفحه است
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Printer, Search, Trash2, Sparkles, X } from 'lucide-react';
import type { Word } from '../types';
import { LevelChips, useLevel } from './LevelChips';
import { PrintPreview, toFa, useConfirm } from './trainerUI';
import { addUserEntry, removeUserEntry, rowMatches, tableRows, USER_BANK_EVENT, type TableRow } from '../utils/synAnt';
import { generateSynAntEntry } from '../utils/synAntAi';
import { describeAiError, hasApiKey } from '../utils/aiProvider';

type Kinds = 'both' | 'syn' | 'ant';
const card = 'bg-card border border-line rounded-2xl p-4';
const chip = (on: boolean) => `px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${on ? 'bg-primary-solid text-white border-primary' : 'bg-card dark:bg-sunken border-line text-slate-700 dark:text-slate-300'}`;
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', ''];

const cell: React.CSSProperties = { border: '1px solid #000', padding: '3px 6px', verticalAlign: 'top' };
const PrintTable: React.FC<{ rows: TableRow[]; kinds: Kinds }> = ({ rows, kinds }) => (
  <table dir="ltr" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 11.5, textAlign: 'left' }}>
    <thead>
      <tr>
        <th style={cell}>Wort</th>
        {kinds !== 'ant' && <th style={cell}>Synonyme</th>}
        {kinds !== 'syn' && <th style={cell}>Antonyme</th>}
        <th style={cell} dir="rtl">معنی</th>
      </tr>
    </thead>
    <tbody>
      {rows.map(r => (
        <tr key={r.key} style={{ breakInside: 'avoid' }}>
          <td style={{ ...cell, fontWeight: 700 }}>{r.word}</td>
          {kinds !== 'ant' && <td style={cell}>{r.syn.join(', ')}</td>}
          {kinds !== 'syn' && <td style={cell}>{r.ant.join(', ')}</td>}
          <td style={cell} dir="rtl">{r.fa}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

export const SynAntList: React.FC<{ words: Word[]; onShowToast?: (m: string, e?: boolean) => void }> = ({ words, onShowToast }) => {
  const [ver, setVer] = useState(0);
  useEffect(() => {
    const h = () => setVer(v => v + 1);
    window.addEventListener(USER_BANK_EVENT, h);
    return () => window.removeEventListener(USER_BANK_EVENT, h);
  }, []);
  const [level, setLevel] = useLevel('wb_synant_list_level');
  const [kinds, setKinds] = useState<Kinds>('both');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [printOpen, setPrintOpen] = useState(false);
  const { ask, dialog } = useConfirm();

  const all = useMemo(() => tableRows(words), [words, ver]);
  const rows = useMemo(() => all.filter(r =>
    (!level || r.lvl === level) &&
    (kinds === 'both' || (kinds === 'syn' ? r.syn.length > 0 : r.ant.length > 0)) &&
    rowMatches(r, q)
  ), [all, level, kinds, q]);

  // برای پیدا نشدن، ملاک «کل جدول» است نه فیلتر سطح/نوع: اگر واژه جای دیگری از جدول هست، پیشنهاد ساخت نمی‌دهیم
  const existsAnywhere = useMemo(() => !!q.trim() && all.some(r => rowMatches(r, q)), [all, q]);
  const notFound = !!q.trim() && !existsAnywhere;

  const groups = useMemo(() => {
    if (!printOpen) return [];
    return LEVEL_ORDER.map(l => ({ level: l, rows: rows.filter(r => r.lvl === l) })).filter(g => g.rows.length > 0);
  }, [printOpen, rows]);
  const pageOf = (g: { level: string; rows: TableRow[] }) => ({
    title: `مترادف و متضاد — ${g.level ? `سطح ${g.level}` : 'بدون سطح'}`,
    meta: `${toFa(g.rows.length)} واژه${q.trim() ? ` · جستجو: «${q.trim()}»` : ''}`,
    content: <PrintTable rows={g.rows} kinds={kinds} />,
  });

  const openPrint = () => {
    if (!rows.length) { onShowToast?.('سطری برای چاپ نیست؛ فیلترها را تغییر بده.', true); return; }
    setPrintOpen(true);
  };

  const buildWithAi = async () => {
    const term = q.trim();
    if (!term || busy) return;
    if (!hasApiKey()) { setAiErr('برای ساخت با هوش مصنوعی، کلید API را در تنظیمات وارد کن.'); return; }
    setBusy(true); setAiErr('');
    try {
      const e = await generateSynAntEntry(term);
      const saved = addUserEntry(e);
      setLevel(''); setKinds('both');
      setQ(saved.word.replace(/^(der|die|das)\s+/i, ''));
      onShowToast?.(`«${saved.word}» به بانک مترادف و متضاد اضافه شد.`);
    } catch (err) {
      setAiErr(err instanceof Error && /[\u0600-\u06FF]/.test(err.message) ? err.message : describeAiError(err));
    } finally { setBusy(false); }
  };

  const del = async (r: TableRow) => {
    if (!r.userId) return;
    if (await ask('حذف از بانک', `«${r.word}» از واژه‌هایی که با هوش مصنوعی اضافه کرده‌ای حذف شود؟`)) { removeUserEntry(r.userId); setVer(v => v + 1); }
  };

  const th = 'sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-line px-2.5 py-2 text-xs font-extrabold';
  const td = 'border-b border-line px-2.5 py-2 align-top text-sm';
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
      <div className={card + ' space-y-3'}>
        <LevelChips value={level} onChange={setLevel} />
        <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">نوع</div>
          <div className="flex gap-1.5 flex-wrap">{([['both', '🔀 هر دو'], ['syn', '🟰 مترادف'], ['ant', '↔️ متضاد']] as [Kinds, string][]).map(([k, l]) => <button key={k} onClick={() => setKinds(k)} className={chip(kinds === k)}>{l}</button>)}</div></div>

        <div className="relative">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          <input value={q} onChange={e => { setQ(e.target.value); setAiErr(''); }} placeholder="جستجو در واژه، مترادف، متضاد و ترجمه…" spellCheck={false} autoCapitalize="off"
            className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl pr-9 pl-9 py-2.5 text-sm outline-none focus:border-primary" />
          {q && <button onClick={() => { setQ(''); setAiErr(''); }} aria-label="پاک کردن" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"><X size={16} /></button>}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-2xs font-bold text-muted">{toFa(rows.length)} سطر{rows.length !== all.length ? ` از ${toFa(all.length)}` : ''}</span>
          <button onClick={openPrint} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"><Printer size={15} /> چاپ این جدول</button>
        </div>
      </div>

      {notFound && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2.5">
          <div className="text-sm font-bold text-amber-900 dark:text-amber-200">«{q.trim()}» در جدول نیست.</div>
          <div className="text-xs leading-6 text-amber-800 dark:text-amber-300">می‌خواهی با هوش مصنوعی مترادف، متضاد و ترجمهٔ آن ساخته شود، نشانت بدهم و به بانک همین تمرین اضافه کنم؟</div>
          <button onClick={buildWithAi} disabled={busy} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-50">
            <Sparkles size={16} /> {busy ? 'در حال ساخت…' : 'ساخت با هوش مصنوعی و افزودن به بانک'}
          </button>
          {aiErr && <div className="text-xs leading-6 text-rose-700 dark:text-rose-300">{aiErr}</div>}
        </div>
      )}

      {rows.length > 0 && (
        <div className="bg-card border border-line rounded-2xl overflow-auto max-h-[68vh]">
          <table dir="ltr" className="w-full text-left border-collapse" style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th className={th} style={{ width: '24%' }}>Wort</th>
                {kinds !== 'ant' && <th className={th}>Synonyme</th>}
                {kinds !== 'syn' && <th className={th}>Antonyme</th>}
                <th className={th + ' text-right'} dir="rtl" style={{ width: '24%' }}>ترجمه</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key}>
                  <td className={td + ' font-extrabold'}>
                    {r.word}
                    {r.lvl && <span className="ml-1.5 align-middle px-1.5 py-0.5 rounded-full text-[10px] font-bold border border-line text-muted">{r.lvl}</span>}
                    {r.userId && <button onClick={() => del(r)} aria-label="حذف از بانک" title="حذف (اضافه‌شده با هوش مصنوعی)" className="ml-1.5 align-middle text-muted hover:text-red-500"><Trash2 size={13} /></button>}
                  </td>
                  {kinds !== 'ant' && <td className={td}>{r.syn.join(', ')}</td>}
                  {kinds !== 'syn' && <td className={td}>{r.ant.join(', ')}</td>}
                  <td className={td + ' text-right'} dir="rtl">{r.fa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length === 0 && !notFound && <div className={card + ' text-center text-sm text-muted'}>با این فیلترها سطری نیست.</div>}

      {printOpen && groups.length > 0 && (
        <PrintPreview
          open={printOpen}
          onClose={() => setPrintOpen(false)}
          docTitle={`Synonyme und Antonyme ${level || 'A1-C2'}`}
          title={pageOf(groups[0]).title}
          meta={pageOf(groups[0]).meta}
          questions={pageOf(groups[0]).content}
          extraPages={groups.slice(1).map(pageOf)}
        />
      )}
      {dialog}
    </div>
  );
};
