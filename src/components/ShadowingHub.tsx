/** ShadowingHub — صفحهٔ ورود تب Shadowing: «تمرین کامل» و «جمله و عبارت» */
import { useNavReport, useNavTarget } from '../utils/navBus';
import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Word } from '../types';
import { ShadowingTrainer } from './ShadowingTrainer';
import { DailyPath } from './DailyPath';
import { EasySetup } from './EasySetup';
import { ExerciseHeader } from './ExerciseHeader';
import { YouGlishPlayer } from './YouGlishPlayer';
import { FullScreen } from './FullScreen';
import { ExHero, faNum } from './ExUI';
import { IconBtn } from './IconBtn';
import { card, chip, inp, btnPrimary } from './ui';
import { youglishQuery, YG_RECENT_KEY } from '../utils/youglish';

interface Props { onClose?: () => void; words?: Word[] }

const loadRecent = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(YG_RECENT_KEY) || '[]'); return Array.isArray(v) ? v.slice(0, 5) : []; } catch { return []; }
};

const PhraseShadow: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>(loadRecent);
  const run = (s: string) => {
    const q = youglishQuery(s);
    if (!q) return;
    setText(q); setQuery(q);
    const next = [q, ...recent.filter(x => x !== q)].slice(0, 5);
    setRecent(next);
    try { localStorage.setItem(YG_RECENT_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  return (
    <FullScreen on={!!query} onClose={() => setQuery('')}>
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="شدوئینگ جمله و عبارت" onBack={query ? () => setQuery('') : onBack} />
      <div className="flex gap-2" dir="ltr">
        <input dir="ltr" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') run(text); }}
          enterKeyHint="search" placeholder="Wort, Ausdruck oder Satz" className={`${inp} flex-1 min-w-0 text-left`} />
        <button type="button" onClick={() => run(text)} disabled={!text.trim()} className={`${btnPrimary} flex items-center gap-1`}>
          <Search size={14} /> جستجو
        </button>
      </div>
      {recent.length > 0 && (
        <div className="flex flex-nowrap gap-1.5 overflow-x-auto" dir="ltr">
          {recent.map(r => <button key={r} type="button" onClick={() => run(r)} className={`${chip(r === query)} shrink-0 whitespace-nowrap max-w-[10rem] truncate`}>{r}</button>)}
        </div>
      )}
      {query
        ? <YouGlishPlayer query={query} shadow />
        : <p className={`${card} text-sm text-muted leading-7`}>هر کلمه، عبارت یا جملهٔ آلمانی را بنویس تا آن را از زبان گویندگان واقعی بشنوی و تکرار کنی.</p>}
    </div>
    </FullScreen>
  );
};

export const ShadowingHub: React.FC<Props> = ({ onClose, words }) => {
  const [mode, setMode] = useState<'menu' | 'full' | 'phrase' | 'add' | 'daily'>('menu');
  useNavReport('shadowing', mode === 'menu' ? '' : mode);
  useNavTarget('shadowing', m => setMode(m as typeof mode));
  if (mode === 'full') return <ShadowingTrainer onBack={() => setMode('menu')} words={words} />;
  if (mode === 'add') return <ShadowingTrainer startImport onBack={() => setMode('menu')} words={words} />;
  if (mode === 'phrase') return <PhraseShadow onBack={() => setMode('menu')} />;
  if (mode === 'daily') return <DailyPath onBack={() => setMode('menu')} />;
  const items = [
    { id: 'daily' as const, icon: '🗓️', title: 'مسیر روزانه', desc: 'عبارت‌های آماده بر اساس سطح و دسته؛ بدون کلید' },
    { id: 'add' as const, icon: '➕', title: 'افزودن کلیپ', desc: 'فایل، لینک، یوتیوب، جستجو' },
    { id: 'full' as const, icon: '🎙️', title: 'لیست تمرینهای آماده شدوئینگ', desc: 'فایل، لینک، یوتیوب یا جستجوی ویدیو؛ جمله‌به‌جمله تکرار کن' },
    { id: 'phrase' as const, icon: '🔎', title: 'شدوئینگ جمله و عبارت', desc: 'جستجو کن و در ویدیوهای واقعی بشنو و تکرار کن' },
  ];
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <div className="relative">
        <ExHero icon="🎙️" title="Shadowing" subtitle="بشنو و جمله‌به‌جمله مثل گویندهٔ واقعی تکرار کن" chips={[`${faNum(items.length)} تمرین`]} />
        {onClose && <div className="absolute top-2 left-2 z-10"><IconBtn onClick={onClose} title="خروج از تمرین"><X size={18} className="text-red-500" /></IconBtn></div>}
      </div>
      <EasySetup />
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