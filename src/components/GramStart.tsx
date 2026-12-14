/** صفحهٔ شروع یکدست برای تمرین‌های قدیمی گرامر: آموزش / تمرین / جستجو */
import { ExerciseHeader } from './ExerciseHeader';
import React, { useState } from 'react';
import type { Word } from '../types';
import { ConjSearch, ConjSearchProps } from './ConjSearch';
import { LevelChips, CountChips, PrimaryBtn, Section } from './trainerUI';
import { LessonPrint } from './LessonPrint';
import { LessonCard } from './GrammarTopicHub';
import { GameTabButton, GameTabPanel, GameTabProvider } from './GameTab';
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

export const GramStart: React.FC<{
  mode: string; words: Word[]; level: string; count: number;
  onLevel: (l: string) => void; onCount: (n: number) => void; onStart: () => void; onClose: () => void;
  /** جستجو و جدول صرف در تب «جستجو»ی صرف فعل و زمان گذشته */
  search: ConjSearchProps;
  onHelp?: () => void;
  /** فقط برای «حرف اضافه + آرتیکل»: درس حالت‌ها، جدول (لیست) و تمرین ۲ */
  extra?: { lesson: React.ReactNode; list: React.ReactNode; practice2: React.ReactNode };
}> = ({ mode, words, level, count, onLevel, onCount, onStart, onClose, search, onHelp, extra }) => {
  const [sub, setSub] = useState<1 | 2>(1);
  const [tab, setTab] = useState<'learn' | 'practice' | 'list' | 'games'>('practice');
  const [lessonLvl, setLessonLvl] = useState<string>('همه');
  const info = INFO[mode];
  /** درس‌های کامل سطح‌به‌سطح (فقط صرف فعل و زمان گذشته) */
  const lessons = VERB_LESSONS[mode as VerbLessonMode] ?? [];
  const lessonLevels = [...GRAM_LEVELS.filter(l => l === 'همه' || lessons.some(x => x.level === l))];
  const shownLessons = lessonLvl === 'همه' ? lessons : lessons.filter(l => l.level === lessonLvl);
  const pool = words.filter(w => gramHas(mode, w) && (mode === 'case' || level === 'همه' || w.lvl === level));
  const ex = mode === 'case' ? extra : undefined;
  const hasList = mode === 'conj' || mode === 'tense' || !!ex;
  const tabs = ([['learn', '📖 آموزش'], ['practice', '✍️ تمرین'], ['list', ex ? '📋 لیست' : '🔍 جستجو']] as const).filter(t => t[0] !== 'list' || hasList);
  const card = 'bg-card border border-line rounded-2xl p-4 space-y-3';
  return (
    <GameTabProvider mode={mode}>
    <div className="space-y-3 text-right max-w-2xl mx-auto" dir="rtl">
      <ExerciseHeader title={info.title} onClose={onClose} onHelp={onHelp} />
      <div className="bg-card border border-line rounded-2xl p-1.5 flex gap-1.5">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex-1 py-2.5 rounded-xl text-xs font-bold ${tab === id ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`}>{label}</button>
        ))}
        <GameTabButton active={tab === 'games'} onClick={() => setTab('games')} className={`flex-1 py-2.5 rounded-xl text-xs font-bold ${tab === 'games' ? 'bg-primary-solid text-white shadow-md' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`} />
      </div>
      {tab === 'games' && <GameTabPanel />}
      <div className={tab === 'learn' ? 'space-y-3' : 'hidden'} data-lessons="">
      <LessonPrint title={info.title} />
      {tab === 'learn' && (
        <>
          <details className={card}><summary className="text-sm font-extrabold cursor-pointer">۱) خلاصهٔ قواعد</summary><ul className="list-disc pr-8 text-sm leading-7 pt-2">{info.points.map(p => <li key={p}>{p}</li>)}</ul></details>
          {lessons.length > 0 && (
            <>
              <LevelChips value={lessonLvl} onChange={setLessonLvl} levels={lessonLevels} />
              {shownLessons.map(l => <LessonCard key={`${l.level}-${l.title}`} l={l} />)}
            </>
          )}
        </>
      )}
      {ex && <div>{ex.lesson}</div>}
      </div>
      {ex && <div className={tab === 'list' ? '' : 'hidden'}>{ex.list}</div>}
      {tab === 'list' && !ex && <ConjSearch {...search} />}
      {ex && tab === 'practice' && (
        <div className="grid grid-cols-2 gap-1.5">
          {([1, 2] as const).map(n => <button type="button" key={n} onClick={() => setSub(n)} className={`py-2 rounded-xl text-xs font-bold ${sub === n ? 'bg-primary-solid text-white' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`}>{n === 1 ? 'تمرین ۱: جای خالی' : 'تمرین ۲: حالت‌ها'}</button>)}
        </div>
      )}
      {ex && <div className={tab === 'practice' && sub === 2 ? '' : 'hidden'}>{ex.practice2}</div>}
      {tab === 'practice' && (!ex || sub === 1) && <LevelChips value={level} onChange={onLevel} levels={GRAM_LEVELS} />}
      {tab === 'practice' && (!ex || sub === 1) && (
        <div className={card}>
          <Section n="۲" label="تعداد سؤال"><CountChips value={count} onChange={onCount} counts={[5, 8, 10, 15, 20]} /></Section>
          {!pool.length && <p className="text-xs text-muted">در این سطح واژه‌ای برای این تمرین نیست؛ سطح دیگری انتخاب کن.</p>}
          <PrimaryBtn onClick={onStart} disabled={!pool.length} label="▶ شروع تمرین" />
        </div>
      )}
    </div>
    </GameTabProvider>
  );
};
