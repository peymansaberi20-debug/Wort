/** تب‌های «آموزش» و «تمرین» برای Passiv و Konjunktiv */
import { LessonPrint } from './LessonPrint';
import React, { useState } from 'react';
import { B2GrammarHub } from './B2GrammarHub';
import { GameTabButton, GameTabPanel } from './GameTab';
import { LESSONS, QUIZ, KPMode } from '../data/konjPassivData';

const box = 'bg-card border border-line rounded-2xl p-4 space-y-3';
const chip = (on: boolean) => `py-2.5 rounded-xl text-xs font-bold ${on ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`;
const bar = 'bg-card border border-line rounded-2xl p-1.5 grid grid-cols-2 gap-1.5';
const hl = (s: string) => s.split(/\[(.*?)\]/).map((p, i) => i % 2 ? <b key={i} className="text-red-600 dark:text-red-400">{p}</b> : p);
const mix = <T,>(a: T[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(x => x[1]);

const Quiz: React.FC<{ mode: KPMode }> = ({ mode }) => {
  const make = () => mix(QUIZ[mode]).map(q => ({ q, opts: mix(q.slice(1, 4)) }));
  const [set, setSet] = useState(make);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState('');
  const [score, setScore] = useState(0);
  if (i >= set.length) return (
    <div className={`${box} text-center`}>
      <p className="font-extrabold">{score} / {set.length}</p>
      <button className={`${chip(true)} w-full`} onClick={() => { setSet(make()); setI(0); setPick(''); setScore(0); }}>دوباره</button>
    </div>
  );
  const { q, opts } = set[i];
  return (
    <div className={box}>
      <p className="text-xs text-muted">{i + 1} / {set.length}</p>
      <p dir="ltr" className="font-bold text-sm text-left">{q[0]}</p>
      {opts.map(o => (
        <button key={o} dir="ltr" disabled={!!pick} onClick={() => { setPick(o); if (o === q[1]) setScore(s => s + 1); }}
          className={`w-full text-left rounded-xl border px-3 py-2.5 text-sm ${pick && o === q[1] ? 'border-emerald-500 bg-emerald-500/15' : pick === o ? 'border-red-500 bg-red-500/15' : 'border-line'}`}>{o}</button>
      ))}
      {pick && <>
        <p className="text-xs text-muted">{q[4]}</p>
        <button className={`${chip(true)} w-full`} onClick={() => { setI(i + 1); setPick(''); }}>بعدی</button>
      </>}
    </div>
  );
};

export const KonjPassivHub: React.FC<{ mode: KPMode; onShowToast: (m: string, e?: boolean) => void }> = ({ mode, onShowToast }) => {
  const [tab, setTab] = useState<'learn' | 'practice' | 'games'>('learn');
  const [kind, setKind] = useState<'write' | 'quiz'>('write');
  const [running, setRunning] = useState(false);
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto">
      {!running && <div className="bg-card border border-line rounded-2xl p-1.5 grid grid-flow-col auto-cols-fr gap-1.5">
        <button className={chip(tab === 'learn')} onClick={() => setTab('learn')}>📖 آموزش</button>
        <button className={chip(tab === 'practice')} onClick={() => setTab('practice')}>✍️ تمرین</button>
        <GameTabButton active={tab === 'games'} onClick={() => setTab('games')} className={chip(tab === 'games')} />
      </div>}
      {tab === 'games' && !running && <GameTabPanel />}
      {tab === 'learn' && !running && <div className="space-y-3" data-lessons="">
        <LessonPrint title={mode === 'passiv' ? 'Passiv' : 'Konjunktiv'} />
        {LESSONS[mode].map(([title, note, rows]) => (
        <details key={title} className={box}>
          <summary className="text-sm font-extrabold cursor-pointer">{title}</summary>
          <p className="text-sm leading-7">{note}</p>
          {rows.split('\n').map(r => { const [de, fa] = r.split('|'); return (
            <div key={r} className="rounded-xl bg-slate-50 dark:bg-sunken border border-line px-3 py-2">
              <p dir="ltr" className="text-left text-sm font-semibold">{hl(de)}</p>
              <p className="text-xs text-muted">{fa}</p>
            </div>
          ); })}
        </details>
      ))}
      </div>}
      <div className={tab === 'practice' || running ? 'space-y-3' : 'hidden'}>
        {!running && <div className={bar}>
          <button className={chip(kind === 'write')} onClick={() => setKind('write')}>نوشتاری</button>
          <button className={chip(kind === 'quiz')} onClick={() => setKind('quiz')}>انتخاب فرم</button>
        </div>}
        <div className={kind === 'write' ? '' : 'hidden'}><B2GrammarHub mode={mode} onShowToast={onShowToast} onRunningChange={setRunning} /></div>
        {kind === 'quiz' && <Quiz mode={mode} />}
      </div>
    </div>
  );
};
