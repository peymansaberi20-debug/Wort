import React, { useState } from 'react';
import { LesenTrainer } from './LesenTrainer';
import { HoerenTrainer } from './HoerenTrainer';
import { SchreibenCorrector } from './SchreibenCorrector';
import { SprechenTrainer } from './SprechenTrainer';
import { getHoerenFormat } from '../data/hoerenFormats';
import { EXAM_HISTORY, ExamRun, SKILLS, Skill, SkillResult, loadList, minutesFor, saveList } from '../utils/trainerKit';
import { LevelChips, PrintPreview, prFa, useConfirm } from './trainerUI';
import { ArchiveEntry, ComparePanel, DetailBlocks, ExamArchive, PrintCompare, findPrevious } from './ExamArchive';
import { ExerciseHeader, HeaderScope, useHeaderSpec } from './ExerciseHeader';
import type { Word } from '../types';

import { EyeOn } from './EyeGlyph';
import { askConfirm } from '../utils/feedback';
import { card } from './ui';
type Org = 'ÖSD' | 'Goethe' | 'telc' | 'EPD';
/** ts اختیاری است تا رکوردهای قدیمی (فقط id مثل fe_1733…) هم کار کنند */
interface HistoryRec { id: string; ts?: number; date: string; org: Org; level: string; results: Partial<Record<Skill, SkillResult>>; avg: number }

/** Order of the real Goethe / ÖSD exams. */
const ORDER: Skill[] = ['lesen', 'hoeren', 'schreiben', 'sprechen'];
const pct = (r?: SkillResult) => (r && r.max > 0 ? Math.round((r.score / r.max) * 100) : 0);
const tsOf = (h: HistoryRec): number => h.ts ?? (Number(String(h.id).replace(/\D/g, '')) || 0);
const toEntry = (h: HistoryRec): ArchiveEntry => ({
  id: h.id,
  ts: tsOf(h),
  org: h.org,
  level: h.level,
  avg: h.avg,
  hasDetail: ORDER.some(s => !!h.results[s]?.detail),
  parts: ORDER.filter(s => h.results[s]).map(s => {
    const m = SKILLS.find(x => x.id === s)!;
    return { id: s, label: m.label, icon: m.icon, pct: pct(h.results[s]) };
  })
});

interface Props {
  onQuickAddWord?: (w: Partial<Word>) => boolean;
  onExit: () => void;
}

const FullExamBody: React.FC<Props> = ({ onQuickAddWord, onExit }) => {
  const [phase, setPhase] = useState<'setup' | 'running' | 'between' | 'done'>('setup');
  const [org, setOrg] = useState<Org>('Goethe');
  const [level, setLevel] = useState('B1');
  const [stage, setStage] = useState(0);
  const [results, setResults] = useState<Partial<Record<Skill, SkillResult>>>({});
  const [history, setHistory] = useState<HistoryRec[]>(() => loadList<HistoryRec>(EXAM_HISTORY));
  const [printRec, setPrintRec] = useState<HistoryRec | null>(null);
  /** آزمونی که سؤال‌ها و پاسخ‌هایش روی صفحه باز است */
  const [viewRec, setViewRec] = useState<HistoryRec | null>(null);
  const { ask, dialog } = useConfirm();
  const levels = org === 'EPD' ? ['B2', 'C1'] : ['A1', 'A2', 'B1', 'B2', 'C1'];
  // Hören: اگر قالب رسمی ثبت شده باشد، زمان همان آزمون
  const skillMinutes = (s: Skill) => (s === 'hoeren' ? getHoerenFormat(org === 'ÖSD' ? 'OESD' : org === 'telc' ? 'Telc' : org, level)?.minutes : undefined) ?? minutesFor(level, s);
  const totalMin = ORDER.reduce((a, s) => a + skillMinutes(s), 0);
  const entries = history.map(toEntry);

  const start = () => { setResults({}); setStage(0); setPhase('running'); };
  const abort = async () => { if (await askConfirm('رها کردن آزمون', 'آزمون نیمه‌کاره رها شود؟ نتیجه‌ای ذخیره نمی‌شود.', 'بله، رها شود')) setPhase('setup'); };

  // فلش برگشت: هر بار یک صفحه به عقب؛ پرینتر کارنامه فقط در صفحهٔ نتیجه (کنار راهنما)
  useHeaderSpec({
    back: phase === 'setup' ? (viewRec ? () => setViewRec(null) : null) : phase === 'done' ? () => setPhase('setup') : () => { void abort(); },
    print: phase === 'done' && history[0] ? () => setPrintRec(history[0]) : null,
  });

  const finishSkill = (skill: Skill, r: SkillResult) => {
    const next = { ...results, [skill]: r };
    setResults(next);
    if (stage >= ORDER.length - 1) {
      const avg = Math.round(ORDER.reduce((a, s) => a + pct(next[s]), 0) / ORDER.length);
      const now = Date.now();
      const rec: HistoryRec = { id: 'fe_' + now, ts: now, date: new Date().toLocaleDateString('de-AT'), org, level, results: next, avg };
      const list = [rec, ...history].slice(0, 50);   // با ذخیرهٔ خود سؤال‌ها هر آزمون بزرگ‌تر است
      setHistory(list); saveList(EXAM_HISTORY, list);
      setPhase('done');
    } else setPhase('between');
  };

  const run = (skill: Skill): ExamRun => ({ org, level, minutes: skillMinutes(skill), onFinish: r => finishSkill(skill, r) });

  /** آزمون دوباره با همان نوع آزمون و سطح (سؤال‌های تازه) */
  const redo = async (id: string) => {
    const h = history.find(x => x.id === id);
    if (!h) return;
    if (!await ask('آزمون مجدد', `آزمون ${h.org} ${h.level} (۴ مهارت) از ابتدا شروع شود؟`, 'شروع آزمون')) return;
    setOrg(h.org); setLevel(h.level); start();
  };
  const removeRec = async (id: string) => {
    if (!await ask('حذف آزمون', 'این آزمون از آرشیو حذف شود؟')) return;
    const next = history.filter(x => x.id !== id);
    setHistory(next); saveList(EXAM_HISTORY, next);
  };

  /** پیش‌نمایش چاپ: کارنامه + (در صورت وجود) مقایسه با آزمون قبلی همان سطح */
  const renderPrint = () => {
    if (!printRec) return null;
    const e = toEntry(printRec);
    const pv = findPrevious(entries, e);
    const cell: React.CSSProperties = { border: '1px solid #94a3b8', padding: '6px 8px', fontSize: 13 };
    return (
      <PrintPreview
        open
        onClose={() => setPrintRec(null)}
        title={<span>Prüfungsbericht — {printRec.org} {printRec.level}</span>}
        docTitle={`Prüfungsbericht — ${printRec.org} ${printRec.level}`}
        meta={<>{printRec.date} • {printRec.avg}%</>}
        hint="کارنامهٔ آزمون ۴ مهارت — برگهٔ A4"
        questions={
          <div className="space-y-4">
            <table style={{ width: '100%', borderCollapse: 'collapse', direction: 'ltr' }}>
              <thead>
                <tr style={{ background: '#f1f5f9' }}>
                  <th style={{ ...cell, textAlign: 'left' }}>Teil</th>
                  <th style={cell}>Punkte</th>
                  <th style={cell}>%</th>
                  <th style={cell}> </th>
                </tr>
              </thead>
              <tbody>
                {ORDER.filter(s => printRec.results[s]).map(s => {
                  const m = SKILLS.find(x => x.id === s)!; const r = printRec.results[s]!; const p = pct(r);
                  return (
                    <tr key={s}>
                      <td style={{ ...cell, textAlign: 'left', fontWeight: 700 }}>{m.icon} {m.label}</td>
                      <td style={{ ...cell, textAlign: 'center' }}>{Math.round(r.score * 10) / 10}/{r.max}</td>
                      <td style={{ ...cell, textAlign: 'center', fontWeight: 700 }}>{p}%</td>
                      <td style={{ ...cell, textAlign: 'center', color: p >= 60 ? '#047857' : '#be123c' }}>{p >= 60 ? '✓' : '✗'}</td>
                    </tr>
                  );
                })}
                <tr style={{ background: '#f8fafc' }}>
                  <td style={{ ...cell, textAlign: 'left', fontWeight: 800 }}>Gesamt</td>
                  <td style={cell}> </td>
                  <td style={{ ...cell, textAlign: 'center', fontWeight: 800 }}>{printRec.avg}%</td>
                  <td style={{ ...cell, textAlign: 'center', color: printRec.avg >= 60 ? '#047857' : '#be123c' }}>{printRec.avg >= 60 ? '✓' : '✗'}</td>
                </tr>
              </tbody>
            </table>
            {ORDER.filter(s => printRec.results[s]?.note).map(s => {
              const m = SKILLS.find(x => x.id === s)!;
              return (
                <div key={s} style={prFa({ fontSize: 12, lineHeight: 1.9 })} dir="auto" className="whitespace-pre-wrap">
                  <b>{m.icon} {m.label}: </b>{printRec.results[s]!.note}
                </div>
              );
            })}
          </div>
        }
        extraPages={[
          ...ORDER.filter(s => printRec.results[s]?.detail).map(s => {
            const m = SKILLS.find(x => x.id === s)!;
            return { title: `${m.icon} ${m.label} — Fragen & Antworten`, meta: <>{printRec.org} {printRec.level}</>, content: <DetailBlocks detail={printRec.results[s]!.detail!} print /> };
          }),
          ...(pv ? [{ title: 'Vergleich — مقایسه با آزمون قبلی', meta: <>{printRec.org} {printRec.level}</>, content: <PrintCompare older={pv} newer={e} /> }] : [])
        ]}
      />
    );
  };

  if (phase === 'setup' && viewRec) {
    return (
      <div className={card + ' space-y-3 text-right'} dir="rtl">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-extrabold text-sm"><EyeOn /> سؤال‌ها و پاسخ‌ها — {viewRec.org} {viewRec.level} · {viewRec.date}</h3>
        </div>
        {ORDER.filter(s => viewRec.results[s]).map(s => {
          const m = SKILLS.find(x => x.id === s)!; const r = viewRec.results[s]!;
          return (
            <details key={s} className="rounded-2xl border border-line">
              <summary className="cursor-pointer select-none p-3 text-sm font-extrabold flex items-center justify-between gap-2">
                <span>{m.icon} {m.label}</span>
                <span dir="ltr" className={pct(r) >= 60 ? 'text-emerald-600' : 'text-rose-600'}>{pct(r)}%</span>
              </summary>
              <div className="px-3 pb-3 space-y-2">
                {r.note && <div className="text-xs leading-6 text-muted">{r.note}</div>}
                {r.detail ? <DetailBlocks detail={r.detail} /> : <p className="text-2xs text-muted">برای این بخش، سؤال‌ها ذخیره نشده‌اند (آزمون قدیمی‌تر از این قابلیت است).</p>}
              </div>
            </details>
          );
        })}
      </div>
    );
  }

  if (phase === 'setup') {
    return (
      <div className="space-y-4 text-right" dir="rtl">
        <div className={card + ' space-y-4'}>
          {/* سربرگ و ✕ خروج را ExerciseHeader بیرونی نشان می‌دهد (قبلاً اینجا دوباره تکرار می‌شد) */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-bold mb-1">نوع آزمون</label>
              <select value={org} onChange={e => { const o = e.target.value as Org; setOrg(o); if (o === 'EPD' && !['B2', 'C1'].includes(level)) setLevel('B2'); }} className="w-full bg-slate-50 dark:bg-sunken border rounded-xl px-3 py-2.5 text-sm font-bold">
                <option value="Goethe">Goethe-Zertifikat</option><option value="ÖSD">ÖSD</option><option value="telc">telc Deutsch</option><option value="EPD">EPD (دانشگاهی وین)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">سطح</label>
              <LevelChips value={level} onChange={l => setLevel(l)} levels={levels} />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center text-2xs font-bold">
            {ORDER.map(s => { const m = SKILLS.find(x => x.id === s)!; return (
              <div key={s} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 py-2.5"><div className="text-xl">{m.icon}</div><div>{m.label}</div><div className="text-primary" dir="ltr">{skillMinutes(s)} min</div></div>
            ); })}
          </div>
          <ul className="text-xs leading-7 list-disc pr-5 text-muted">
            <li>ترتیب مثل آزمون واقعی: Lesen ← Hören ← Schreiben ← Sprechen (جمعاً حدود {totalMin} دقیقه؛ زمان‌ها تقریبی و نزدیک به آزمون رسمی).</li>
            <li>هر بخش تایمر واقعی دارد و هیچ‌وقت متوقف نمی‌شود؛ با تمام‌شدن زمان، بخش خودکار ثبت می‌شود.</li>
            <li>بدون ترجمهٔ فارسی، بدون راهنما و بدون ترجمهٔ فوری واژه.</li>
            <li>در Hören هر متن فقط ۲ بار پخش می‌شود و متن تا پایان مخفی است.</li>
            <li>نتیجهٔ همهٔ بخش‌ها در پایان نمایش داده می‌شود؛ خطاها در «دفتر خطاها» ذخیره می‌شوند.</li>
            <li>نتیجهٔ هر آزمون زیر همان نوع آزمون و سطح ذخیره می‌شود و بعداً می‌توانی با آزمون‌های قبلی مقایسه کنی.</li>
            <li>قبل از شروع اینترنت پایدار و میکروفون (برای Sprechen) را آماده کن.</li>
          </ul>
          <button onClick={start} className="w-full bg-primary-solid text-white py-3.5 rounded-xl font-bold text-sm shadow-md">شروع آزمون 🚀</button>
        </div>

        <ExamArchive
          title="آزمون‌های قبلی"
          entries={entries}
          onPrint={id => setPrintRec(history.find(x => x.id === id) || null)}
          onRedo={id => void redo(id)}
          onView={id => setViewRec(history.find(x => x.id === id) || null)}
          onDelete={id => void removeRec(id)}
        />
        {dialog}
        {renderPrint()}
      </div>
    );
  }

  const skill = ORDER[stage];
  const meta = SKILLS.find(s => s.id === skill)!;

  if (phase === 'between') {
    const prev = ORDER[stage];
    const next = ORDER[stage + 1];
    const nm = SKILLS.find(s => s.id === next)!;
    return (
      <div className={card + ' text-center space-y-4'} dir="rtl">
        <span className="text-4xl">✅</span>
        <h3 className="font-extrabold">بخش {SKILLS.find(s => s.id === prev)!.label} ثبت شد</h3>
        <p className="text-sm text-muted">کمی استراحت کن. تا دکمهٔ زیر را نزنی تایمر بخش بعد شروع نمی‌شود.</p>
        <button onClick={() => { setStage(stage + 1); setPhase('running'); }} className="px-6 py-3 rounded-xl bg-primary-solid text-white font-bold text-sm">
          شروع {nm.icon} {nm.label} ({skillMinutes(next)} دقیقه) ▶
        </button>
      </div>
    );
  }

  if (phase === 'done') {
    const avg = Math.round(ORDER.reduce((a, s) => a + pct(results[s]), 0) / ORDER.length);
    const lastRec = history[0];
    const lastEntry = lastRec ? toEntry(lastRec) : null;
    const prevEntry = lastEntry ? findPrevious(entries, lastEntry) : undefined;
    return (
      <div className={card + ' space-y-4 text-right'} dir="rtl">
        <div className="text-center space-y-1 border-b pb-4">
          <span className="text-4xl">🏆</span>
          <h3 className="font-extrabold">کارنامهٔ آزمون {org} {level}</h3>
          <div className={`text-2xl font-black ${avg >= 60 ? 'text-emerald-600' : 'text-rose-600'}`} dir="ltr">{avg}% — {avg >= 60 ? 'قبول ✓' : 'نیاز به تلاش بیشتر'}</div>
          <div className="text-2xs text-muted">معیار قبولی هر مهارت ۶۰٪ است.</div>
        </div>
        <div className="space-y-2">
          {ORDER.map(s => {
            const m = SKILLS.find(x => x.id === s)!; const r = results[s]; const p = pct(r);
            return (
              <div key={s} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 space-y-1">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span>{m.icon} {m.label}</span>
                  <span dir="ltr" className={p >= 60 ? 'text-emerald-600' : 'text-rose-600'}>{r ? `${Math.round(r.score * 10) / 10}/${r.max}` : '—'} ({p}%) {p >= 60 ? '✓' : '✗'}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className={`h-full ${p >= 60 ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${p}%` }} /></div>
                {r?.note && <div className="text-xs leading-6 text-muted">{r.note}</div>}
              </div>
            );
          })}
        </div>
        {ORDER.some(s => results[s]?.detail) && (
          <details className="rounded-2xl border border-line">
            <summary className="cursor-pointer select-none p-3 text-sm font-extrabold"><EyeOn /> سؤال‌ها و پاسخ‌های این آزمون (ذخیره شد)</summary>
            <div className="px-3 pb-3 space-y-3">
              {ORDER.filter(s => results[s]?.detail).map(s => {
                const m = SKILLS.find(x => x.id === s)!;
                return <div key={s} className="space-y-1.5"><div className="text-xs font-extrabold">{m.icon} {m.label}</div><DetailBlocks detail={results[s]!.detail!} /></div>;
              })}
            </div>
          </details>
        )}
        {lastEntry && prevEntry && <ComparePanel older={prevEntry} newer={lastEntry} title="مقایسه با آزمون قبلی همین سطح" />}
        {lastEntry && !prevEntry && <p className="text-2xs text-muted leading-6">این اولین آزمون {org} {level} است؛ از دفعهٔ بعد مقایسه با این نتیجه اینجا نمایش داده می‌شود.</p>}
        <p className="text-2xs text-muted">این نتیجه در «آزمون‌های قبلی» ذخیره شد. خطاهای Hören، Schreiben و Sprechen به «دفتر خطاها» اضافه شد؛ از آنجا «مرور خطاهای این هفته» را بزن.</p>
        {renderPrint()}
      </div>
    );
  }

  // running
  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-100 dark:bg-slate-800">
        <b className="text-sm">{meta.icon} بخش {stage + 1} از {ORDER.length} — {meta.label}</b>
        <button onClick={abort} className="px-3 py-1 rounded-xl bg-card dark:bg-slate-700 text-xs font-bold text-rose-600">رها کردن آزمون</button>
      </div>
      {skill === 'lesen' && <LesenTrainer key="lesen" onClose={() => undefined} exam={run('lesen')} />}
      {skill === 'hoeren' && <HoerenTrainer key="hoeren" onClose={() => undefined} onQuickAddWord={onQuickAddWord} exam={run('hoeren')} />}
      {skill === 'schreiben' && <SchreibenCorrector key="schreiben" variant="pruefung" exam={run('schreiben')} />}
      {skill === 'sprechen' && <SprechenTrainer key="sprechen" onClose={() => undefined} exam={run('sprechen')} />}
    </div>
  );
};


/** آزمون کامل ۴ مهارت — سربرگ یکسان با بقیهٔ تمرین‌ها: ✕ فقط در صفحهٔ اول، فلش برگشت در صفحه‌های داخلی، پرینتر کنار راهنما */
export const FullExam: React.FC<Props & { onHelp?: () => void }> = ({ onHelp, ...props }) => (
  <HeaderScope>{({ back, print }) => (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="🏁 آزمون کامل ۴ مهارت" {...(back ? { onBack: back } : { onClose: props.onExit })} onPrint={print ?? undefined} onHelp={onHelp} />
      <FullExamBody {...props} />
    </div>
  )}</HeaderScope>
);
