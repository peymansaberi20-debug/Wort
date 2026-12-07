/**
 * ExamArchive.tsx — آرشیو و مقایسهٔ مشترک آزمون‌ها (آزمون کامل ۴ مهارت + آزمون واژگان و گرامر)
 *
 *  - آزمون‌ها زیر «نوع آزمون + سطح» گروه‌بندی می‌شوند (مثلاً Goethe · B2)
 *  - هر اجرا جدا ذخیره می‌ماند (تاریخ، ساعت، نمرهٔ کل، نمرهٔ هر بخش)
 *  - هر ردیف: چاپ، آزمون دوباره، (اختیاری) آزمون با همان سؤال‌ها، حذف
 *  - مقایسه: آخرین آزمون با قبلی (خودکار) یا هر دو آزمون دلخواه از همان گروه
 *    → هر بخش: درصد قبل → بعد، ▲ بهتر شد / ▼ بدتر شد، و جمع‌بندی
 *  - ComparePanel هم در صفحهٔ «کارنامه» بعد از آزمون استفاده می‌شود
 *  - PrintCompare = جدول مقایسهٔ سفید برای صفحهٔ چاپ
 */
import React, { useMemo, useState } from 'react';
import { Printer, RotateCcw } from 'lucide-react';
import { ArchiveRow, MiniChip, SqBtn, faDate } from './trainerUI';
import type { SkillDetail } from '../utils/trainerKit';

export interface ArchivePart { id: string; label: string; icon: string; pct: number }
export interface ArchiveEntry {
  id: string;
  ts: number;
  org: string;
  level: string;
  avg: number;
  strict?: boolean;
  /** true وقتی خود سؤال‌ها و پاسخ‌ها هم ذخیره شده‌اند (دکمهٔ 👁) */
  hasDetail?: boolean;
  parts: ArchivePart[];
}

export const PASS_PCT = 60;

const fmtTime = (ts: number): string => {
  try { return new Date(ts).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; }
};

export interface PartDiff { id: string; label: string; icon: string; from?: ArchivePart; to?: ArchivePart; delta: number | null }

/** مقایسهٔ دو اجرا: older = قبلی، newer = جدیدتر */
export function diffEntries(older: ArchiveEntry, newer: ArchiveEntry) {
  const ids: string[] = [];
  [...newer.parts, ...older.parts].forEach(p => { if (!ids.includes(p.id)) ids.push(p.id); });
  const rows: PartDiff[] = ids.map(id => {
    const from = older.parts.find(p => p.id === id);
    const to = newer.parts.find(p => p.id === id);
    const meta = (to || from) as ArchivePart;
    return { id, label: meta.label, icon: meta.icon, from, to, delta: from && to ? to.pct - from.pct : null };
  });
  return {
    rows,
    total: newer.avg - older.avg,
    better: rows.filter(r => r.delta !== null && r.delta > 0),
    worse: rows.filter(r => r.delta !== null && r.delta < 0),
    same: rows.filter(r => r.delta === 0)
  };
}

/** آزمون قبلیِ هم‌گروه (همان نوع آزمون و سطح) نسبت به cur */
export function findPrevious(all: ArchiveEntry[], cur: ArchiveEntry): ArchiveEntry | undefined {
  return [...all]
    .filter(x => x.id !== cur.id && x.org === cur.org && x.level === cur.level && x.ts < cur.ts)
    .sort((a, b) => b.ts - a.ts)[0];
}

const DeltaChip: React.FC<{ d: number | null }> = ({ d }) => {
  if (d === null) return <span className="text-[10px] text-slate-400">—</span>;
  if (d === 0) return <span className="text-[10px] font-bold text-slate-500" dir="ltr">= 0</span>;
  return (
    <span className={`text-[10px] font-extrabold ${d > 0 ? 'text-emerald-600' : 'text-rose-600'}`} dir="ltr">
      {d > 0 ? '▲ +' : '▼ −'}{Math.abs(d)}
    </span>
  );
};

const Spark: React.FC<{ values: number[] }> = ({ values }) => {
  if (values.length < 2) return null;
  const w = 90, h = 26, p = 3;
  const step = (w - 2 * p) / (values.length - 1);
  const y = (v: number) => h - p - (Math.max(0, Math.min(100, v)) / 100) * (h - 2 * p);
  const pts = values.map((v, i) => `${(p + i * step).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const lx = p + (values.length - 1) * step;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="text-[#1f5fbf] dark:text-[#7fb0ff] flex-shrink-0" aria-hidden>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={y(values[values.length - 1])} r="3" fill="currentColor" />
    </svg>
  );
};

/* ───────────────────────── پنل مقایسه ───────────────────────── */

export const ComparePanel: React.FC<{ older: ArchiveEntry; newer: ArchiveEntry; title?: string }> = ({ older, newer, title }) => {
  const d = diffEntries(older, newer);
  const names = (rs: PartDiff[]) => rs.map(r => `${r.icon} ${r.label}`).join('، ');
  return (
    <div className="rounded-xl border border-[#c9d6f2] dark:border-[#2b3a5c] bg-blue-50/60 dark:bg-[#141b2b] p-3 space-y-2 text-right" dir="rtl">
      <div className="text-xs font-extrabold leading-6">⚖️ {title || 'مقایسه'}: {faDate(older.ts)} ← {faDate(newer.ts)}</div>
      <div className="space-y-1">
        {d.rows.map(r => (
          <div key={r.id} className="flex items-center justify-between gap-2 text-xs rounded-lg bg-white dark:bg-slate-800/60 px-2.5 py-1.5">
            <span className="font-bold">{r.icon} {r.label}</span>
            <span className="flex items-center gap-2" dir="ltr">
              <span className="text-slate-500">{r.from ? `${r.from.pct}%` : '—'}</span>
              <span className="text-slate-400">→</span>
              <b>{r.to ? `${r.to.pct}%` : '—'}</b>
              <DeltaChip d={r.delta} />
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-2 text-xs rounded-lg bg-white dark:bg-slate-800/60 px-2.5 py-1.5 border border-[#1f5fbf]/30">
          <span className="font-extrabold">نمرهٔ کل</span>
          <span className="flex items-center gap-2" dir="ltr">
            <span className="text-slate-500">{older.avg}%</span>
            <span className="text-slate-400">→</span>
            <b>{newer.avg}%</b>
            <DeltaChip d={d.total} />
          </span>
        </div>
      </div>
      <div className="text-[11px] leading-6 space-y-0.5">
        {d.better.length > 0 && <div className="text-emerald-700 dark:text-emerald-300">✅ بهتر شده: {names(d.better)}</div>}
        {d.worse.length > 0 && <div className="text-rose-700 dark:text-rose-300">⚠️ بدتر شده: {names(d.worse)}</div>}
        {d.same.length > 0 && <div className="text-slate-600 dark:text-slate-300">➖ بدون تغییر: {names(d.same)}</div>}
        {d.worse.length > 0 && <div className="text-[#5d6676] dark:text-[#a3adbd]">💡 برای آزمون بعدی روی «{d.worse.map(r => r.label).join('، ')}» بیشتر کار کن.</div>}
      </div>
    </div>
  );
};

/** جدول مقایسهٔ سفید برای صفحهٔ چاپ (بدون کلاس‌های dark) */
export const PrintCompare: React.FC<{ older: ArchiveEntry; newer: ArchiveEntry }> = ({ older, newer }) => {
  const d = diffEntries(older, newer);
  const cell: React.CSSProperties = { border: '1px solid #94a3b8', padding: '5px 8px', fontSize: 12 };
  const sign = (x: number | null) => (x === null ? '—' : x === 0 ? '= 0' : x > 0 ? `▲ +${x}` : `▼ −${Math.abs(x)}`);
  const color = (x: number | null) => (x === null || x === 0 ? '#475569' : x > 0 ? '#047857' : '#be123c');
  return (
    <div style={{ direction: 'rtl' }}>
      <div style={{ fontSize: 12, marginBottom: 8 }}>{faDate(older.ts)} ← {faDate(newer.ts)}</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', direction: 'ltr' }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            <th style={{ ...cell, textAlign: 'left' }}>Teil</th>
            <th style={cell}>{faDate(older.ts)}</th>
            <th style={cell}>{faDate(newer.ts)}</th>
            <th style={cell}>Δ</th>
          </tr>
        </thead>
        <tbody>
          {d.rows.map(r => (
            <tr key={r.id}>
              <td style={{ ...cell, textAlign: 'left' }}>{r.icon} {r.label}</td>
              <td style={{ ...cell, textAlign: 'center' }}>{r.from ? `${r.from.pct}%` : '—'}</td>
              <td style={{ ...cell, textAlign: 'center', fontWeight: 700 }}>{r.to ? `${r.to.pct}%` : '—'}</td>
              <td style={{ ...cell, textAlign: 'center', fontWeight: 700, color: color(r.delta) }}>{sign(r.delta)}</td>
            </tr>
          ))}
          <tr style={{ background: '#f8fafc' }}>
            <td style={{ ...cell, textAlign: 'left', fontWeight: 800 }}>Gesamt</td>
            <td style={{ ...cell, textAlign: 'center' }}>{older.avg}%</td>
            <td style={{ ...cell, textAlign: 'center', fontWeight: 800 }}>{newer.avg}%</td>
            <td style={{ ...cell, textAlign: 'center', fontWeight: 800, color: color(d.total) }}>{sign(d.total)}</td>
          </tr>
        </tbody>
      </table>
      <div style={{ fontSize: 12, lineHeight: 1.9, marginTop: 10 }}>
        {d.better.length > 0 && <div>✅ بهتر شده: {d.better.map(r => r.label).join('، ')}</div>}
        {d.worse.length > 0 && <div>⚠️ بدتر شده: {d.worse.map(r => r.label).join('، ')}</div>}
        {d.same.length > 0 && <div>➖ بدون تغییر: {d.same.map(r => r.label).join('، ')}</div>}
      </div>
    </div>
  );
};

/* ───────────────────────── آرشیو گروه‌بندی‌شده ───────────────────────── */

interface Handlers {
  onPrint: (id: string) => void;
  onRedo: (id: string) => void;
  onRedoSame?: (id: string) => void;
  /** مشاهدهٔ سؤال‌ها و پاسخ‌های ذخیره‌شدهٔ آن آزمون */
  onView?: (id: string) => void;
  onDelete: (id: string) => void;
}

const GroupBody: React.FC<{ list: ArchiveEntry[] } & Handlers> = ({ list, onPrint, onRedo, onRedoSame, onView, onDelete }) => {
  const [sel, setSel] = useState<string[]>([]);
  // حداکثر دو آزمون انتخاب می‌شود؛ انتخاب سوم قدیمی‌ترین انتخاب را کنار می‌گذارد
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s.slice(-1), id]));
  const picked = sel.map(id => list.find(e => e.id === id)).filter((e): e is ArchiveEntry => !!e).sort((a, b) => a.ts - b.ts);
  const pair: { older: ArchiveEntry; newer: ArchiveEntry; title: string } | null =
    picked.length === 2 ? { older: picked[0], newer: picked[1], title: 'مقایسهٔ دو آزمونِ انتخابی' }
      : list.length >= 2 ? { older: list[1], newer: list[0], title: 'آخرین آزمون نسبت به قبلی' }
        : null;
  return (
    <div className="space-y-2">
      {pair && <ComparePanel older={pair.older} newer={pair.newer} title={pair.title} />}
      {list.length >= 2 && (
        <p className="text-[10px] text-[#5d6676] dark:text-[#a3adbd] leading-5">
          {sel.length === 1 ? 'یک آزمون دیگر هم برای مقایسه انتخاب کن.' : 'برای مقایسهٔ هر دو آزمون دلخواه، روی «⚖️ مقایسه» دو ردیف بزن.'}
        </p>
      )}
      {list.map((e, i) => {
        const prev = list[i + 1];
        return (
          <ArchiveRow
            key={e.id}
            title={<span>{faDate(e.ts)} <span className="font-normal text-[10px] text-[#5d6676] dark:text-[#a3adbd]" dir="ltr">{fmtTime(e.ts)}</span></span>}
            chips={<>
              <MiniChip tone={e.avg >= PASS_PCT ? 'green' : 'plain'}><span dir="ltr">{e.avg}%</span></MiniChip>
              {e.strict && <MiniChip>بدون کمک</MiniChip>}
              {prev && <DeltaChip d={e.avg - prev.avg} />}
              <button
                onClick={() => toggle(e.id)}
                className={`rounded px-1.5 py-0.5 font-bold whitespace-nowrap ${sel.includes(e.id) ? 'bg-[#1f5fbf] text-white' : 'bg-blue-50 dark:bg-blue-950/40 text-[#1f5fbf] dark:text-[#7fb0ff]'}`}
              >
                {sel.includes(e.id) ? '✓ انتخاب شد' : '⚖️ مقایسه'}
              </button>
            </>}
          >
            {onView && e.hasDetail && <SqBtn onClick={() => onView(e.id)} title="مشاهدهٔ سؤال‌ها و پاسخ‌ها">👁</SqBtn>}
            <SqBtn onClick={() => onPrint(e.id)} title="چاپ با پاسخنامه / کارنامه"><Printer size={14} /></SqBtn>
            <SqBtn tone="green" onClick={() => onRedo(e.id)} title="آزمون دوباره"><RotateCcw size={14} /></SqBtn>
            {onRedoSame && <SqBtn tone="green" onClick={() => onRedoSame(e.id)} title="آزمون دوباره با همان سؤال‌ها">🔁</SqBtn>}
            <SqBtn tone="red" onClick={() => onDelete(e.id)} title="حذف">🗑</SqBtn>
          </ArchiveRow>
        );
      })}
    </div>
  );
};

export const ExamArchive: React.FC<{ title: string; entries: ArchiveEntry[] } & Handlers> = ({ title, entries, ...h }) => {
  const groups = useMemo(() => {
    const m = new Map<string, ArchiveEntry[]>();
    [...entries].sort((a, b) => b.ts - a.ts).forEach(e => {
      const k = `${e.org}|${e.level}`;
      const l = m.get(k);
      if (l) l.push(e); else m.set(k, [e]);
    });
    return [...m.entries()].map(([key, list]) => ({ key, org: list[0].org, level: list[0].level, list }));
  }, [entries]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  if (!entries.length) return null;
  const open = openKey === null ? groups[0]?.key : openKey; // پیش‌فرض: گروه آخرین آزمون باز است
  return (
    <div className="bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4 space-y-2 text-right" dir="rtl">
      <div className="font-bold text-sm">🗂 {title} ({entries.length})</div>
      {groups.map(g => {
        const isOpen = open === g.key;
        const best = Math.max(...g.list.map(e => e.avg));
        const trend = [...g.list].reverse().map(e => e.avg);
        return (
          <div key={g.key} className="rounded-xl border border-[#dde1ea] dark:border-[#333b4a] overflow-hidden">
            <button
              onClick={() => setOpenKey(isOpen ? '' : g.key)}
              className="w-full flex items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 text-xs font-bold"
            >
              <span className="flex items-center gap-2 flex-wrap">
                <span dir="ltr" className="font-sans text-sm font-extrabold">{g.org ? `${g.org} · ${g.level}` : `Niveau ${g.level}`}</span>
                <MiniChip tone="blue">{g.list.length} آزمون</MiniChip>
                <MiniChip>آخرین <span dir="ltr">{g.list[0].avg}%</span></MiniChip>
                <MiniChip tone="green">بهترین <span dir="ltr">{best}%</span></MiniChip>
              </span>
              <span className="flex items-center gap-2">
                <Spark values={trend} />
                <span className="text-[#5d6676]">{isOpen ? '▲' : '▼'}</span>
              </span>
            </button>
            {isOpen && (
              <div className="p-2.5">
                <GroupBody list={g.list} {...h} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/* ───────────────────────── نمایش سؤال‌ها و پاسخ‌های ذخیره‌شده ───────────────────────── */

/** بلوک‌های یک مهارت/بخش: متن (Lesen/Hören-Transkript/Aufgabe…) + سؤال‌ها با پاسخ شما و پاسخ درست.
 *  print=true → نسخهٔ سفید با استایل inline برای صفحهٔ چاپ */
export const DetailBlocks: React.FC<{ detail: SkillDetail; print?: boolean }> = ({ detail, print }) => {
  const mark = (ok?: boolean) => (ok === undefined ? '' : ok ? '✓' : '✗');
  if (print) {
    return (
      <div dir="ltr">
        {detail.blocks.map((b, bi) => (
          <div key={bi} style={{ marginBottom: 12 }}>
            {b.h && <div style={{ fontSize: 12.5, fontWeight: 800, borderBottom: '1.2px solid #1f5fbf', paddingBottom: 3, marginBottom: 5 }}>{b.h}</div>}
            {b.text && <div style={{ fontSize: 11.5, lineHeight: 1.75, whiteSpace: 'pre-wrap', border: '1px solid #c9cdd4', borderRadius: 6, padding: '6px 9px', marginBottom: 6 }}>{b.text}</div>}
            {(b.items || []).map((it, ii) => (
              <div key={ii} style={{ fontSize: 11.5, lineHeight: 1.7, marginBottom: 7, breakInside: 'avoid' }}>
                <div style={{ whiteSpace: 'pre-wrap', fontWeight: 700 }}>{it.q}</div>
                {it.user !== undefined && <div>Deine Antwort: <span style={{ color: it.ok === false ? '#be123c' : '#047857' }}>{it.user || '—'}</span> {mark(it.ok)}</div>}
                {it.correct && it.ok !== true && <div>Richtig: <b style={{ color: '#047857' }}>{it.correct}</b></div>}
                {it.note && <div dir="auto" style={{ color: '#555', fontSize: 10.5 }}>{it.note}</div>}
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="space-y-2" dir="ltr">
      {detail.blocks.map((b, bi) => (
        <details key={bi} className="rounded-xl border border-[#dde1ea] dark:border-[#333b4a] bg-white dark:bg-[#141923]">
          <summary className="cursor-pointer select-none px-3 py-2 text-xs font-extrabold">{b.h || `Teil ${bi + 1}`}{b.items?.length ? ` (${b.items.length})` : ''}</summary>
          <div className="px-3 pb-3 space-y-2">
            {b.text && <div className="text-xs leading-6 whitespace-pre-wrap rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5">{b.text}</div>}
            {(b.items || []).map((it, ii) => (
              <div key={ii} className={`rounded-lg border p-2.5 text-xs leading-6 space-y-0.5 ${it.ok === undefined ? 'border-[#dde1ea] dark:border-[#333b4a]' : it.ok ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20' : 'border-rose-200 bg-rose-50/60 dark:border-rose-900 dark:bg-rose-950/20'}`}>
                <div className="font-bold whitespace-pre-wrap">{it.q}</div>
                {it.user !== undefined && <div>Deine Antwort: <b className={it.ok === false ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-300'}>{it.user || '—'}</b> {mark(it.ok)}</div>}
                {it.correct && it.ok !== true && <div>Richtig: <b className="text-emerald-700 dark:text-emerald-300">{it.correct}</b></div>}
                {it.note && <div dir="auto" className="text-[11px] text-[#5d6676] dark:text-[#a3adbd] whitespace-pre-wrap">{it.note}</div>}
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
};
