/** ShadowingHub — صفحهٔ ورود تب Shadowing: «تمرین کامل» و «جمله و عبارت» */
import React, { useState } from 'react';
import { Search } from 'lucide-react';
import type { Word } from '../types';
import { ShadowingTrainer } from './ShadowingTrainer';
import { ExerciseHeader } from './ExerciseHeader';
import { YouGlishPlayer } from './YouGlishPlayer';
import { ModalBackdrop } from './ModalBackdrop';
import { card, chip, inp, btnPrimary } from './ui';
import { youglishQuery, YG_RECENT_KEY } from '../utils/youglish';

interface Props { onClose?: () => void; words?: Word[] }

const loadRecent = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(YG_RECENT_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

const PhraseShadow: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const run = (s: string) => {
    const q = youglishQuery(s);
    if (!q) return;
    setText(q); setQuery(q);
    const next = [q, ...recent.filter(x => x !== q)].slice(0, 8);
    setRecent(next);
    try { localStorage.setItem(YG_RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="شدوئینگ جمله و عبارت" onBack={onBack} />
      <div className="flex gap-2" dir="ltr">
        <input dir="ltr" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run(text); }}
          enterKeyHint="search" placeholder="Wort, Ausdruck oder Satz" className={`${inp} flex-1 min-w-0 text-left`} />
        <button type="button" onClick={() => run(text)} disabled={!text.trim()} className={`${btnPrimary} flex items-center gap-1`}>
          <Search size={14} /> جستجو
        </button>
      </div>
      {recent.length > 0 && (
        <div className="flex gap-1.5 flex-wrap" dir="ltr">
          {recent.map(r => <button key={r} type="button" onClick={() => run(r)} className={chip(r === query)}>{r}</button>)}
        </div>
      )}
      {query
        ? <YouGlishPlayer query={query} shadow />
        : <p className={`${card} text-sm text-muted leading-7`}>هر کلمه، عبارت یا جملهٔ آلمانی را بنویس تا آن را از زبان گویندگان واقعی بشنوی و تکرار کنی.</p>}
    </div>
  );
};

const Hub: React.FC<Props> = ({ onClose, words }) => {
  const [mode, setMode] = useState<'menu' | 'full' | 'phrase'>('menu');
  if (mode === 'full') return <ShadowingTrainer onBack={() => setMode('menu')} words={words} />;
  if (mode === 'phrase') return <PhraseShadow onBack={() => setMode('menu')} />;
  const items = [
    { id: 'full' as const, icon: '🎙️', title: 'تمرین کامل شدوئینگ', desc: 'فایل، لینک یا ویدیوی خودت را جمله‌به‌جمله تکرار کن' },
    { id: 'phrase' as const, icon: '🔎', title: 'شدوئینگ جمله و عبارت', desc: 'جستجو کن و در ویدیوهای واقعی بشنو و تکرار کن' },
  ];
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="Shadowing" onClose={onClose} />
      {items.map(i => (
        <button key={i.id} type="button" onClick={() => setMode(i.id)} className="w-full p-3 rounded-xl bg-card border border-line hover:border-primary text-right transition flex items-center gap-2.5 shadow-sm">
          <span className="w-9 h-9 rounded-xl bg-primary-soft flex items-center justify-center text-lg flex-shrink-0">{i.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold leading-snug">{i.title}</span>
            <span className="block text-2xs leading-5 text-muted mt-0.5">{i.desc}</span>
          </span>
          <span className="text-slate-400 text-base flex-shrink-0">›</span>
        </button>
      ))}
    </div>
  );
};

/** تمام‌صفحه، تا هدرهای اصلی برنامه در شدوئینگ دیده نشوند */
export const ShadowingHub: React.FC<Props> = props => (
  <ModalBackdrop onClose={props.onClose || (() => undefined)} closeOnBackdrop={false} role="presentation" className="overflow-y-auto bg-page text-ink font-sans">
    <div className="max-w-2xl mx-auto px-3 pb-4" style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}><Hub {...props} /></div>
  </ModalBackdrop>
);
