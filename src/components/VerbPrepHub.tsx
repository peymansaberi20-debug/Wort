/**
 * VerbPrepHub.tsx — تب یکپارچهٔ «فعل و حروف اضافه»: آموزش | لیست | تمرین | بازی
 * آموزش = PraepHub (prep_verb)، لیست و تمرین = همان VerbPrep، بازی = GameTabPanel.
 */
import React from 'react';
import { GameTabButton, GameTabPanel } from './GameTab';

export type VPrepTab = 'lesson' | 'learn' | 'practice' | 'games' | 'add';

interface Props {
  tab: VPrepTab;
  onTab: (t: VPrepTab) => void;
  lesson: React.ReactNode;
  /** VerbPrep — همیشه سوار می‌ماند تا تمرین نیمه‌کاره با عوض‌کردن تب پاک نشود */
  renderVerbs: (initialTab: 'learn' | 'practice' | 'add') => React.ReactNode;
}

const cls = (on: boolean) => `py-2.5 rounded-xl text-xs font-bold ${on ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`;

export const VerbPrepHub: React.FC<Props> = ({ tab, onTab, lesson, renderVerbs }) => {
  const last = React.useRef<'learn' | 'practice' | 'add'>('practice');
  if (tab === 'learn' || tab === 'practice' || tab === 'add') last.current = tab;
  const verbs = tab === 'learn' || tab === 'practice' || tab === 'add';
  const btn = (id: VPrepTab, label: string, on = tab === id) => (
    <button type="button" onClick={() => onTab(id)} className={cls(on)}>{label}</button>
  );
  return (
    <div className="space-y-3 text-right">
      <div className="bg-card border border-line rounded-2xl p-1.5 grid grid-cols-4 gap-1.5 max-w-2xl mx-auto">
        {btn('lesson', '📖 آموزش')}
        {btn('learn', '📋 لیست', tab === 'learn' || tab === 'add')}
        {btn('practice', '✍️ تمرین')}
        <GameTabButton active={tab === 'games'} onClick={() => onTab('games')} />
      </div>
      <div className={tab === 'lesson' ? '' : 'hidden'}>{lesson}</div>
      <div className={verbs ? '' : 'hidden'}>{renderVerbs(last.current)}</div>
      {tab === 'games' && <GameTabPanel />}
    </div>
  );
};
