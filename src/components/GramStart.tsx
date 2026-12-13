/** صفحهٔ شروع یکدست برای تمرین‌های قدیمی گرامر: آموزش / تمرین / لیست */
import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { Word } from '../types';
import { ConjSearch, ConjSearchProps } from './ConjSearch';
import { LevelChips, CountChips, PrimaryBtn, Section } from './trainerUI';
import { LessonCard } from './GrammarTopicHub';
import { VERB_LESSONS, type VerbLessonMode } from '../data/verbLessonData';

export const OLD_GRAM = ['conj', 'tense', 'plural', 'art', 'case', 'adjdecl'];
export const GRAM_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'همه'];

/** واژه‌هایی که برای این تمرین داده دارند */
export const gramHas = (mode: string, w: Word): boolean =>
  mode === 'conj' ? !!w.conj : mode === 'tense' ? !!(w.prat || w.perf) : mode === 'plural' ? !!w.pl : mode === 'art' ? !!w.art : true;

const INFO: Record<string, { title: string; points: string[] }> = {
  conj: { title: 'صرف فعل — Konjugation', points: ['در Präsens پایانه‌ها به ریشه می‌چسبند: ich -e، du -st، er/sie/es -t، wir -en، ihr -t، sie/Sie -en.', 'اگر ریشه به t یا d ختم شود، پیش از -st و -t یک e می‌آید: du arbeitest.', 'برخی فعل‌ها در du و er تغییر واکه دارند: fahren → er fährt، sprechen → er spricht.'] },
  tense: { title: 'زمان گذشته — Präteritum & Perfekt', points: ['Perfekt = haben/sein در جایگاه دوم + Partizip II در پایان جمله.', 'sein برای حرکت و تغییر حالت (gehen، aufwachen) و برای sein و bleiben.', 'Präteritum بیشتر در نوشتار و با sein، haben و فعل‌های وجهی به کار می‌رود.'] },
  plural: { title: 'جمع اسم — Plural', points: ['پایانه‌های رایج جمع: -e، -er، -(e)n، -s یا بدون پایانه (گاهی با Umlaut).', 'اسم‌های مختوم به -ung، -heit، -keit، -schaft جمع -en می‌گیرند.', 'حرف تعریف جمع همیشه die است.'] },
  art: { title: 'آرتیکل — der / die / das', points: ['معمولاً die: ‎-ung، -heit، -keit، -schaft، -ion.', 'معمولاً das: ‎-chen، -lein، -um، مصدرِ اسم‌شده.', 'معمولاً der: روزها، ماه‌ها، فصل‌ها و پایانهٔ -ling.'] },
  case: { title: 'حرف اضافه + آرتیکل', points: ['همیشه Akkusativ: durch، für، gegen، ohne، um.', 'همیشه Dativ: aus، bei، mit، nach، seit، von، zu.', 'دوحالته‌ها: wohin? → Akkusativ ، wo? → Dativ.'] },
  adjdecl: { title: 'صرف صفت — Adjektivdeklination', points: ['بعد از der/die/das صفت پایانهٔ -e یا -en می‌گیرد.', 'بعد از ein/kein/mein: ein neuer Tisch، ein neues Buch.', 'بدون آرتیکل، صفت پایانهٔ حرف تعریف را می‌گیرد: kaltes Wasser.'] },
};

const row = (mode: string, w: Word): string =>
  mode === 'conj' ? `${w.de}: ${w.conj}` : mode === 'tense' ? `${w.de} — ${w.prat || '–'} — ${w.perf || '–'}`
    : mode === 'plural' ? `${w.art} ${w.de} → ${w.pl}` : mode === 'art' ? `${w.art} ${w.de}` : w.de;

export const GramStart: React.FC<{
  mode: string; words: Word[]; level: string; count: number;
  onLevel: (l: string) => void; onCount: (n: number) => void; onStart: () => void; onClose: () => void;
  /** جستجو و جدول صرف در تب «لیست» تمرین صرف فعل */
  search: ConjSearchProps;
}> = ({ mode, words, level, count, onLevel, onCount, onStart, onClose, search }) => {
  const [tab, setTab] = useState<'learn' | 'practice' | 'list'>('practice');
  const [lessonLvl, setLessonLvl] = useState<string>('همه');
  const info = INFO[mode];
  /** درس‌های کامل سطح‌به‌سطح (فقط صرف فعل و زمان گذشته) */
  const lessons = VERB_LESSONS[mode as VerbLessonMode] ?? [];
  const lessonLevels = [...GRAM_LEVELS.filter(l => l === 'همه' || lessons.some(x => x.level === l))];
  const shownLessons = lessonLvl === 'همه' ? lessons : lessons.filter(l => l.level === lessonLvl);
  const pool = words.filter(w => gramHas(mode, w) && (mode === 'case' || level === 'همه' || w.lvl === level));
  const hasList = mode === 'conj' || mode === 'tense';
  const tabs = ([['learn', '📖 آموزش'], ['practice', '✍️ تمرین'], ['list', '📋 لیست']] as const).filter(t => t[0] !== 'list' || hasList);
  const card = 'bg-card border border-line rounded-2xl p-4 space-y-3';
  return (
    <div className="space-y-3 text-right max-w-2xl mx-auto" dir="rtl">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-base">{info.title}</h3>
        <button onClick={onClose} aria-label="بستن" className="p-2 text-red-500"><X size={18} /></button>
      </div>
      <div className="bg-card border border-line rounded-2xl p-1.5 flex gap-1.5">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold ${tab === id ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`}>{label}</button>
        ))}
      </div>
      {tab === 'learn' && (
        <>
          <ul className={`${card} list-disc pr-8 text-sm leading-7`}>{info.points.map(p => <li key={p}>{p}</li>)}</ul>
          {lessons.length > 0 && (
            <>
              <LevelChips value={lessonLvl} onChange={setLessonLvl} levels={lessonLevels} />
              {shownLessons.map(l => <LessonCard key={`${l.level}-${l.title}`} l={l} />)}
            </>
          )}
        </>
      )}
      {tab === 'list' && mode === 'conj' && <ConjSearch {...search} />}
      {tab !== 'learn' && <LevelChips value={level} onChange={onLevel} levels={GRAM_LEVELS} />}
      {tab === 'practice' && (
        <div className={card}>
          <Section n="۲" label="تعداد سؤال"><CountChips value={count} onChange={onCount} counts={[5, 8, 10, 15, 20]} /></Section>
          {!pool.length && <p className="text-xs text-muted">در این سطح واژه‌ای برای این تمرین نیست؛ سطح دیگری انتخاب کن.</p>}
          <PrimaryBtn onClick={onStart} disabled={!pool.length} label="▶ شروع تمرین" />
        </div>
      )}
      {tab === 'list' && (
        <div className={`${card} divide-y divide-line`} dir="ltr">
          {pool.slice(0, 200).map(w => <div key={w.id} className="text-sm font-sans text-left pt-2 first:pt-0">{row(mode, w)}</div>)}
          {!pool.length && <p className="text-xs text-muted text-center" dir="rtl">موردی نیست.</p>}
        </div>
      )}
    </div>
  );
};
