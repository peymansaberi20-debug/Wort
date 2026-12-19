/**
 * SynAntList.tsx — تب «لیست» تمرین مترادف و متضاد: جدول (Wort | Synonyme به‌تفکیک سطح A2…C1 | Antonyme | ترجمه)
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
import { addUserEntry, removeUserEntry, rowMatches, tableColumns, tableRows, USER_BANK_EVENT, type ColLvl, type TableRow, type TableSrc } from '../utils/synAnt';
import { generateSynAntEntry } from '../utils/synAntAi';
import { describeAiError, hasApiKey } from '../utils/aiProvider';
import { showToast } from '../utils/feedback';
import { card, chip } from './ui';
import { SearchInput } from './SearchInput';

type Kinds = 'both' | 'syn' | 'ant';
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', ''];

const cell: React.CSSProperties = { border: '1px solid #000', padding: '3px 6px', verticalAlign: 'top' };
/** خط کم‌رنگ بین ستون‌های سطح (A2 | B1 | B2 | C1) */
const faint = (first: boolean): React.CSSProperties => (first ? {} : { borderLeft: '1px solid #bdbdbd' });
const subHead: React.CSSProperties = { ...cell, fontWeight: 600, fontSize: 10, color: '#555', background: '#f2f2f2', textAlign: 'center' };

/** ستونِ سطحِ کاملاً خالی در هر جدول اصلاً چاپ نمی‌شود (tableColumns). متضاد: فقط اگر سطری چند متضاد دارد ستون‌های سطح، وگرنه یک ستون. */
const PrintTable: React.FC<{ rows: TableRow[]; kinds: Kinds }> = ({ rows, kinds }) => {
  const cols = tableColumns(rows, kinds);
  const antSub = cols.ant;
  const twoRows = cols.hasSyn || (cols.hasAnt && !!antSub);
  const rs = twoRows ? 2 : 1;
  return (
    <table dir="ltr" style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'auto', fontSize: 11.5, textAlign: 'left' }}>
      <thead>
        <tr>
          <th style={cell} rowSpan={rs}>Wort</th>
          {cols.hasSyn && <th style={cell} colSpan={cols.syn.length}>Synonyme</th>}
          {cols.hasAnt && (antSub ? <th style={cell} colSpan={antSub.length}>Antonyme</th> : <th style={cell} rowSpan={rs}>Antonyme</th>)}
          <th style={cell} dir="rtl" rowSpan={rs}>معنی</th>
        </tr>
        {twoRows && (
          <tr>
            {cols.syn.map((l, i) => <th key={'s' + l} style={{ ...subHead, ...faint(i === 0) }}>{l}</th>)}
            {antSub && antSub.map((l, i) => <th key={'a' + l} style={{ ...subHead, ...faint(i === 0) }}>{l}</th>)}
          </tr>
        )}
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.key} style={{ breakInside: 'avoid' }}>
            <td style={{ ...cell, fontWeight: 700 }}>{r.word}</td>
            {cols.syn.map((l, i) => <td key={'s' + l} style={{ ...cell, ...faint(i === 0) }}>{r.synBy[l].join(', ')}</td>)}
            {cols.hasAnt && (antSub
              ? antSub.map((l: ColLvl, i: number) => <td key={'a' + l} style={{ ...cell, ...faint(i === 0) }}>{r.antBy[l].join(', ')}</td>)
              : <td style={cell}>{r.ant.join(', ')}</td>)}
            <td style={cell} dir="rtl">{r.fa}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const SRC_KEY = 'wb_synant_list_src';
const loadSrc = (): TableSrc => {
  try { const o = JSON.parse(localStorage.getItem(SRC_KEY) || ''); if (o && typeof o.bank === 'boolean' && typeof o.words === 'boolean') return o; } catch { /* ignore */ }
  return { bank: true, words: true };
};

export const SynAntList: React.FC<{ words: Word[]; }> = ({ words, }) => {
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

  const [src, setSrcState] = useState<TableSrc>(loadSrc);
  const setSrc = (n: TableSrc) => { setSrcState(n); try { localStorage.setItem(SRC_KEY, JSON.stringify(n)); } catch { /* ignore */ } };
  const noSrc = !src.bank && !src.words;

  // جدول فقط از منبع‌های تیک‌خورده ساخته می‌شود (بانک داخلی / واژه‌های من / هر دو)
  const all = useMemo(() => (noSrc ? [] : tableRows(words, src)), [words, ver, src, noSrc]);
  const fullAll = useMemo(() => (q.trim() && !noSrc && (!src.bank || !src.words) ? tableRows(words) : []), [words, ver, q, src, noSrc]);
  const rows = useMemo(() => all.filter(r =>
    (!level || r.lvl === level) &&
    (kinds === 'both' || (kinds === 'syn' ? r.syn.length > 0 : r.ant.length > 0)) &&
    rowMatches(r, q)
  ), [all, level, kinds, q]);

  // برای پیدا نشدن، ملاک «کل جدول» است نه فیلتر سطح/نوع: اگر واژه جای دیگری از جدول هست، پیشنهاد ساخت نمی‌دهیم
  const existsAnywhere = useMemo(() => !!q.trim() && all.some(r => rowMatches(r, q)), [all, q]);
  const inOtherSrc = !!q.trim() && !existsAnywhere && fullAll.some(r => rowMatches(r, q));
  const notFound = !!q.trim() && !noSrc && !existsAnywhere && !inOtherSrc;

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
    if (!rows.length) { showToast('سطری برای چاپ نیست؛ فیلترها را تغییر بده.', true); return; }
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
      setLevel(''); setKinds('both'); if (!src.bank) setSrc({ ...src, bank: true });
      setQ(saved.word.replace(/^(der|die|das)\s+/i, ''));
      showToast(`«${saved.word}» به بانک مترادف و متضاد اضافه شد.`);
    } catch (err) {
      setAiErr(err instanceof Error && /[\u0600-\u06FF]/.test(err.message) ? err.message : describeAiError(err));
    } finally { setBusy(false); }
  };

  const del = async (r: TableRow) => {
    if (!r.userId) return;
    if (await ask('حذف از بانک', `«${r.word}» از واژه‌هایی که با هوش مصنوعی اضافه کرده‌ای حذف شود؟`)) { removeUserEntry(r.userId); setVer(v => v + 1); }
  };

  const cols = useMemo(() => tableColumns(rows, kinds), [rows, kinds]);
  const twoRows = cols.hasSyn || (cols.hasAnt && !!cols.ant);
  const faintL: React.CSSProperties = { borderLeft: '1px solid rgba(148,163,184,.30)' };
  const th = 'sticky z-10 bg-slate-100 dark:bg-slate-800 border-b border-line px-2.5 text-xs font-extrabold';
  const th2 = 'sticky z-10 bg-slate-50 dark:bg-slate-800 border-b border-line px-2 text-center text-[10px] font-bold text-muted';
  const td = 'border-b border-line px-2.5 py-2 align-top text-sm';
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto pb-10" dir="rtl">
      <div className={card + ' space-y-3'}>
        <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">منبع</div>
          <div className="flex gap-3 flex-wrap">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={src.bank} onChange={e => setSrc({ ...src, bank: e.target.checked })} /> <span>🏦 بانک داخلی</span></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={src.words} onChange={e => setSrc({ ...src, words: e.target.checked })} /> <span>📚 واژه‌های من</span></label>
          </div></div>
        <LevelChips value={level} onChange={setLevel} />
        <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">نوع</div>
          <div className="flex gap-1.5 flex-wrap">{([['both', '🔀 هر دو'], ['syn', '🟰 مترادف'], ['ant', '↔️ متضاد']] as [Kinds, string][]).map(([k, l]) => <button key={k} onClick={() => setKinds(k)} className={chip(kinds === k)}>{l}</button>)}</div></div>

        <SearchInput value={q} onChange={v => { setQ(v); setAiErr(''); }} placeholder="جستجو در واژه، مترادف، متضاد و ترجمه…" />

        <div className="flex items-center justify-between gap-2">
          <span className="text-2xs font-bold text-muted">{toFa(rows.length)} سطر{rows.length !== all.length ? ` از ${toFa(all.length)}` : ''}</span>
          <button onClick={openPrint} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"><Printer size={15} /> چاپ این جدول</button>
        </div>
      </div>

      {inOtherSrc && <div className={card + ' text-center text-xs text-muted'}>«{q.trim()}» در منبع‌هایی که تیک نزده‌ای هست؛ تیک آن را هم بزن.</div>}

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
          <table dir="ltr" className="w-full text-left border-collapse" style={{ minWidth: 420 + 90 * (cols.syn.length + (cols.ant ? cols.ant.length : cols.hasAnt ? 1 : 0)) }}>
            <thead>
              <tr>
                <th className={th} style={{ top: 0, height: 30 }} rowSpan={twoRows ? 2 : 1}>Wort</th>
                {cols.hasSyn && <th className={th + ' text-center'} style={{ top: 0, height: 30 }} colSpan={cols.syn.length}>Synonyme</th>}
                {cols.hasAnt && (cols.ant ? <th className={th + ' text-center'} style={{ top: 0, height: 30, ...faintL }} colSpan={cols.ant.length}>Antonyme</th> : <th className={th} style={{ top: 0, height: 30, ...faintL }} rowSpan={twoRows ? 2 : 1}>Antonyme</th>)}
                <th className={th + ' text-right'} dir="rtl" style={{ top: 0, height: 30 }} rowSpan={twoRows ? 2 : 1}>ترجمه</th>
              </tr>
              {twoRows && (
                <tr>
                  {cols.syn.map((l, i) => <th key={'s' + l} className={th2} style={{ top: 30, ...(i === 0 ? {} : faintL) }}>{l}</th>)}
                  {cols.ant && cols.ant.map((l, i) => <th key={'a' + l} className={th2} style={{ top: 30, ...(i === 0 ? faintL : faintL) }}>{l}</th>)}
                </tr>
              )}
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key}>
                  <td className={td + ' font-extrabold'}>
                    {r.word}
                    {r.lvl && <span className="ml-1.5 align-middle px-1.5 py-0.5 rounded-full text-[10px] font-bold border border-line text-muted">{r.lvl}</span>}
                    {r.userId && <button onClick={() => del(r)} aria-label="حذف از بانک" title="حذف (اضافه‌شده با هوش مصنوعی)" className="ml-1.5 align-middle text-muted hover:text-red-500"><Trash2 size={13} /></button>}
                  </td>
                  {cols.syn.map((l, i) => <td key={'s' + l} className={td} style={i === 0 ? undefined : faintL}>{r.synBy[l].join(', ')}</td>)}
                  {cols.hasAnt && (cols.ant
                    ? cols.ant.map(l => <td key={'a' + l} className={td} style={faintL}>{r.antBy[l].join(', ')}</td>)
                    : <td className={td} style={faintL}>{r.ant.join(', ')}</td>)}
                  <td className={td + ' text-right'} dir="rtl">{r.fa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {noSrc && <div className={card + ' text-center text-sm text-muted'}>حداقل یکی از منبع‌ها (بانک داخلی یا واژه‌های من) را تیک بزن.</div>}
      {rows.length === 0 && !notFound && !noSrc && !inOtherSrc && <div className={card + ' text-center text-sm text-muted'}>با این فیلترها سطری نیست.</div>}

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
