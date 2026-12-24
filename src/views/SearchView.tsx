import React, { useEffect, useMemo, useState } from 'react';
import type { Word } from '../types';
import { SearchInput } from '../components/SearchInput';
import { DASH_TABS } from './DashboardView';
import { EXERCISE_NAMES } from './ExercisesView';
import type { ExerciseMode } from './ExercisesView';
import { IRR_VERBS } from '../data/irregularVerbs';
import { SYN_BANK, ANT_BANK } from '../data/synAntBank';
import { PHRASES, KIND_LABEL } from '../data/phrasebank';
import { searchGrammar, normQ } from '../data/grammarCategories';

/**
 * تب «جستجو» — یک کادر برای همهٔ برنامه:
 * واژه‌ها (آلمانی/فارسی/مترادف/متضاد/مثال/یادداشت)، بانک مترادف و متضاد، افعال بی‌قاعده، عبارت‌ها،
 * تمرین‌ها، تب‌های گرامر و همهٔ بخش‌های برنامه (تایمر، پشتیبان، Hören، تنظیمات، …).
 * هر نتیجه با یک لمس همان بخش را باز می‌کند.
 */

export type SearchScope = 'dash' | 'lib' | 'prac' | 'set';

export interface SearchViewProps {
  /** فقط در محتوای همین تب جستجو می‌شود */
  scope: SearchScope;
  onClose: () => void;
  words: Word[];
  onSelectWord: (w: Word) => void;
  /** شروع یک تمرین (و رفتن به تب تمرین‌ها) */
  onOpenExercise: (mode: ExerciseMode, vTab?: string) => void;
  /** رفتن به تب تمرین‌ها روی یکی از تب‌های اصلی آن (Lernkarten، Hören، …) */
  onOpenExMain: (tab: string) => void;
  /** رفتن به یک بخش تنظیمات */
  onOpenSettings: (section: string) => void;
  /** رفتن به یک زیرتب واژگان */
  onOpenLib: (tab: string) => void;
  onOpenDash: (sub: string) => void;
}

type Action =
  | { k: 'set'; id: string }
  | { k: 'lib'; tab: string }
  | { k: 'exmain'; tab: string }
  | { k: 'dash'; sub: string };

interface Feature { icon: string; title: string; hint: string; kw: string; to: Action }

/** فهرست بخش‌های برنامه — کلیدواژه‌ها فارسی/آلمانی/انگلیسی */
const FEATURES: Feature[] = [
  // — تنظیمات —
  { icon: '⏱', title: 'تایمر تمرین‌ها', hint: 'تنظیمات ← یادگیری و مرور', kw: 'تایمر timer زمان‌سنج ثانیه شمار مدت نمایش خودکار', to: { k: 'set', id: 'learning' } },
  { icon: '🎓', title: 'یادگیری و مرور', hint: 'لایتنر، سهمیه، تنظیم مرور', kw: 'یادگیری مرور لایتنر leitner سهمیه فاصله‌دار srs سررسید', to: { k: 'set', id: 'learning' } },
  { icon: '💾', title: 'ذخیره و پشتیبان‌گیری', hint: 'تنظیمات ← پشتیبان', kw: 'پشتیبان بکاپ backup ذخیره export خروجی دانلود فایل', to: { k: 'set', id: 'backup' } },
  { icon: '♻️', title: 'بازیابی پشتیبان', hint: 'تنظیمات ← بازیابی', kw: 'بازیابی restore بازگردانی پشتیبان بکاپ import فایل', to: { k: 'set', id: 'restore' } },
  { icon: '☁️', title: 'فضای ابری', hint: 'حساب، همگام‌سازی', kw: 'ابری cloud sync همگام حساب ورود login ایمیل', to: { k: 'set', id: 'cloud' } },
  { icon: '🎨', title: 'پوسته و تم‌ها', hint: 'تم تیره/روشن، رنگ، اندازهٔ فونت', kw: 'تم theme پوسته dark تیره روشن رنگ palette فونت font اندازه', to: { k: 'set', id: 'appearance' } },
  { icon: '🎯', title: 'هدف روزانه و یادآوری', hint: 'نوتیفیکیشن و هدف', kw: 'هدف روزانه یادآوری نوتیفیکیشن اعلان notification یادآور', to: { k: 'set', id: 'goal' } },
  { icon: '🔊', title: 'صدا و تلفظ', hint: 'صدای آلمانی، سرعت', kw: 'صدا تلفظ voice tts سرعت بلندگو speak audio', to: { k: 'set', id: 'audio' } },
  { icon: '🤖', title: 'هوش مصنوعی', hint: 'کلید API (Gemini / Groq / OpenRouter)', kw: 'هوش مصنوعی ai gemini groq openrouter کلید api key پروایدر', to: { k: 'set', id: 'ai' } },
  { icon: '📥', title: 'ورود واژگان', hint: 'Excel / JSON', kw: 'ورود import اکسل excel json فایل واردکردن xlsx', to: { k: 'set', id: 'io' } },
  { icon: '⚠️', title: 'مدیریت داده‌ها', hint: 'پاک کردن تاریخچه یا همهٔ واژه‌ها', kw: 'مدیریت داده حذف پاک کردن ریست reset تاریخچه', to: { k: 'set', id: 'data' } },
  { icon: 'ℹ️', title: 'درباره برنامه', hint: 'نسخه و اطلاعات', kw: 'درباره about نسخه version', to: { k: 'set', id: 'about' } },
  // — واژگان —
  { icon: '📚', title: 'لیست واژگان', hint: 'واژگان › لیست', kw: 'لیست واژگان wortschatz کتابخانه فهرست', to: { k: 'lib', tab: 'list' } },
  { icon: '🔤', title: 'صرف فعل', hint: 'واژگان › صرف فعل', kw: 'صرف فعل konjugation conjugation جدول فعل', to: { k: 'lib', tab: 'conj' } },
  { icon: '🌐', title: 'خانواده واژگان', hint: 'واژگان › خانواده واژگان', kw: 'خانواده واژگان wortfamilie wortfamilien هم‌خانواده ریشه', to: { k: 'lib', tab: 'families' } },
  { icon: '➕', title: 'افزودن تکی', hint: 'واژگان › افزودن', kw: 'افزودن اضافه واژه جدید add تکی', to: { k: 'lib', tab: 'add' } },
  { icon: '📦', title: 'افزودن گروهی', hint: 'واژگان › افزودن گروهی', kw: 'افزودن گروهی group import متن عکس ocr', to: { k: 'lib', tab: 'group' } },
  { icon: '⚖️', title: 'مقایسه لغت‌ها', hint: 'تفاوت دو یا چند واژه', kw: 'مقایسه compare تفاوت wortvergleich', to: { k: 'lib', tab: 'compare' } },
  { icon: '🗂', title: 'مدیریت گروهی', hint: 'ویرایش دسته‌جمعی واژه‌ها', kw: 'مدیریت گروهی ویرایش دسته‌جمعی انتقال حذف انتخاب', to: { k: 'lib', tab: 'manage' } },
  { icon: '📁', title: 'مدیریت دسته', hint: 'ساخت، تغییر نام و حذف دسته', kw: 'دسته category مدیریت دسته تغییر نام ادغام', to: { k: 'lib', tab: 'catmgr' } },
  { icon: '✅', title: 'کنترل کیفیت', hint: 'واژه‌های ناقص', kw: 'کنترل کیفیت quality ناقص خالی بررسی', to: { k: 'lib', tab: 'quality' } },
  { icon: '🔍', title: 'تکراری‌ها و مشابه', hint: 'پیدا کردن واژه‌های تکراری', kw: 'تکراری duplicate مشابه ادغام', to: { k: 'lib', tab: 'dups' } },
  { icon: '🎯', title: 'پوشش واژگان', hint: 'ردیاب wichtige B2', kw: 'پوشش coverage wichtige b2 werkstatt', to: { k: 'lib', tab: 'cover' } },
  // — تب‌های اصلی تمرین‌ها —
  { icon: '🃏', title: 'Lernkarten', hint: 'تمرین‌ها › فلش‌کارت', kw: 'lernkarten فلش کارت flashcard flash روزانه', to: { k: 'exmain', tab: 'flash' } },
  { icon: '📚', title: 'Wortschatz', hint: 'تمرین‌ها › واژگان', kw: 'wortschatz تمرین واژگان آرتیکل جمع دیکته', to: { k: 'exmain', tab: 'wortschatz' } },
  { icon: '🧩', title: 'Grammatik', hint: 'تمرین‌ها › گرامر', kw: 'grammatik گرامر دستور', to: { k: 'exmain', tab: 'grammatik' } },
  { icon: '💬', title: 'Redemittel', hint: 'عبارت‌ها، Nomen-Verb، Kollokationen', kw: 'redemittel nomen verb kollokationen عبارت اصطلاح کولوکیشن', to: { k: 'exmain', tab: 'phrases' } },
  { icon: '✍️', title: 'Schreiben', hint: 'تمرین نوشتن', kw: 'schreiben نوشتن نامه ایمیل تصحیح', to: { k: 'exmain', tab: 'schreiben' } },
  { icon: '🎧', title: 'Hören', hint: 'تمرین شنیداری', kw: 'hören hoeren horen شنیداری گوش دادن listening', to: { k: 'exmain', tab: 'hoeren' } },
  { icon: '🎙️', title: 'Shadowing', hint: 'تکرار جمله‌به‌جمله با صدای واقعی', kw: 'shadowing شدوینگ شدوئینگ تقلید تکرار نشنیدن تلفظ کلیپ ویدیو easy german', to: { k: 'exmain', tab: 'shadowing' } },
  { icon: '🗣️', title: 'Sprechen', hint: 'تمرین صحبت', kw: 'sprechen صحبت گفتار speaking', to: { k: 'exmain', tab: 'sprechen' } },
  { icon: '📖', title: 'Lesen', hint: 'تمرین خواندن', kw: 'lesen خواندن متن reading', to: { k: 'exmain', tab: 'lesen' } },
  { icon: '🏁', title: 'Prüfung', hint: 'آزمون، هدف آزمون، پوشش B2', kw: 'prüfung pruefung آزمون امتحان exam هدف آزمون', to: { k: 'exmain', tab: 'comp_exam' } }
];

/** مودهایی که مستقیم قابل شروع نیستند (نیازمند ورودی دیگر یا زیرمد) */
const SKIP_MODES = new Set(['hard', 'vmc', 'hoeren_new', 'hoeren_archive']);

/** تب اصلی تمرین‌ها که این مود زیر آن است (برای برگشت از تمرین) */
export const mainTabForMode = (mode: string, isGrammar: boolean): string => {
  if (mode === 'hoeren' || mode.startsWith('hoeren')) return 'hoeren';
  if (mode === 'schreiben' || mode === 'schreiben_exam') return 'schreiben';
  if (mode === 'sprechen') return 'sprechen';
  if (mode === 'lesen') return 'lesen';
  if (mode === 'idioms' || mode === 'idioms_p' || mode === 'nvv') return 'phrases';
  if (mode === 'fullexam') return 'comp_exam';
  if (mode === 'flash' || mode === 'daily' || mode === 'review') return 'flash';
  return isGrammar ? 'grammatik' : 'wortschatz';
};

const DASH_KW: Record<string, string> = {
  home: 'داشبورد خانه آمار پیشرفت هدف روزانه', 'exam-goal': 'امتحان exam prüfung تاریخ', weakness: 'ضعف تقویت',
  'review-list': 'مرور سررسید', 'hard-words': 'سخت فراموش leech', analysis: 'تحلیل گزارش', journey: 'سطح level', forgetting: 'نمودار حافظه',
};

const SCOPES: Record<SearchScope, { title: string; quick: string[]; order: string[] }> = {
  dash: { title: 'Dashboard', quick: ['هدف', 'مرور', 'سخت', 'فراموشی'], order: ['features'] },
  lib: { title: 'Wortschatz', quick: ['افزودن', 'صرف فعل', 'دسته', 'تکراری'], order: ['words', 'syn', 'ant', 'irr', 'features'] },
  prac: { title: 'Übungen', quick: ['Hören', 'آرتیکل', 'Konjunktiv', 'Shadowing'], order: ['features', 'exercises', 'grammar', 'phrases'] },
  set: { title: 'Einstellungen', quick: ['تایمر', 'پشتیبان', 'تم تیره', 'صدا'], order: ['features'] },
};
const inScope = (f: Feature, s: SearchScope) => f.to.k === (s === 'prac' ? 'exmain' : s);

const tokensOf = (q: string): string[] => normQ(q).split(' ').filter(Boolean);
const hit = (hay: string, toks: string[]): boolean => toks.length > 0 && toks.every(t => hay.includes(t));

const Section: React.FC<{ icon: string; title: string; count: number; children: React.ReactNode; more?: React.ReactNode; order: number }> = ({ icon, title, count, children, more, order }) => (
  <section className="space-y-1.5" style={{ order }}>
    <div className="flex items-center gap-1.5 text-xs font-extrabold text-muted px-1">
      <span aria-hidden="true">{icon}</span><span>{title}</span>
      <span className="text-2xs font-bold bg-slate-100 dark:bg-sunken rounded-full px-1.5 py-0.5">{count}</span>
    </div>
    <div className="bg-card border border-line rounded-2xl divide-y divide-line overflow-hidden">{children}</div>
    {more}
  </section>
);

const Row: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="w-full text-right px-3 py-2.5 flex items-center gap-2.5 hover:bg-slate-50 dark:hover:bg-sunken active:scale-[0.99] transition">
    {children}
  </button>
);

const WORD_FIELDS: { key: keyof Word; label: string }[] = [
  { key: 'de', label: '' }, { key: 'fa', label: '' }, { key: 'en', label: 'انگلیسی' },
  { key: 'syn', label: 'مترادف' }, { key: 'synFa', label: 'مترادف' }, { key: 'ant', label: 'متضاد' }, { key: 'antFa', label: 'متضاد' },
  { key: 'pl', label: 'جمع' }, { key: 'prat', label: 'Präteritum' }, { key: 'perf', label: 'Perfekt' },
  { key: 'ex', label: 'مثال' }, { key: 'exFa', label: 'مثال' }, { key: 'ex2', label: 'مثال' }, { key: 'ex2Fa', label: 'مثال' },
  { key: 'def', label: 'تعریف' }, { key: 'notes', label: 'یادداشت' }, { key: 'tags', label: 'برچسب' }, { key: 'cat', label: 'دسته' }
];

const SHOW = 6;

export const SearchView: React.FC<SearchViewProps> = ({ scope, onClose, words, onSelectWord, onOpenExercise, onOpenExMain, onOpenSettings, onOpenLib, onOpenDash }) => {
  const [query, setQuery] = useState('');
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  const cfg = SCOPES[scope];
  const has = (k: string) => cfg.order.includes(k);
  const allFeatures = useMemo<Feature[]>(() => [
    ...DASH_TABS.map(t => ({ icon: t.icon, title: t.label, hint: 'داشبورد', kw: DASH_KW[t.id] || '', to: { k: 'dash' as const, sub: t.id } })),
    ...FEATURES,
  ], []);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const toks = useMemo(() => tokensOf(query), [query]);

  const wordIndex = useMemo(() => words.map(w => ({
    w,
    fields: WORD_FIELDS.map(f => ({ label: f.label, norm: normQ(String(w[f.key] ?? '')) }))
  })), [words]);

  const res = useMemo(() => {
    if (!toks.length) return null;
    const features = allFeatures.filter(f => inScope(f, scope) && hit(normQ(`${f.title} ${f.hint} ${f.kw}`), toks));

    const exercises = (Object.keys(EXERCISE_NAMES) as ExerciseMode[])
      .filter(m => !SKIP_MODES.has(m))
      .filter(m => hit(normQ(`${m} ${EXERCISE_NAMES[m].title} ${EXERCISE_NAMES[m].desc}`), toks))
      .slice(0, 40);

    let grammar: ReturnType<typeof searchGrammar> = [];
    try { grammar = searchGrammar(query, 10).filter(h => !!h.leaf.mode); } catch { grammar = []; }

    const wordHits = wordIndex.map(({ w, fields }) => {
      // هر توکن باید در یکی از فیلدها باشد؛ فیلد اول برگزیده‌ای که تطبیق خورد را برای نمایش نگه می‌داریم
      let ok = true; let via = ''; let score = 0;
      for (const t of toks) {
        let found = false;
        fields.forEach((f, i) => {
          if (f.norm.includes(t)) {
            found = true;
            if (!via && f.label) via = f.label;
            if (i < 2 && (f.norm === t || f.norm.startsWith(t))) score += 3; else if (i < 2) score += 1;
          }
        });
        if (!found) { ok = false; break; }
      }
      return ok ? { w, via, score } : null;
    }).filter(Boolean) as { w: Word; via: string; score: number }[];
    wordHits.sort((a, b) => b.score - a.score);

    const syn = SYN_BANK.filter(l => hit(normQ(l), toks)).map(l => {
      const [, members = '', fa = ''] = l.split('|');
      return { de: members.split('=').join(' = '), fa };
    });
    const ant = ANT_BANK.filter(l => hit(normQ(l), toks)).map(l => {
      const [, a = '', b = '', fa1 = '', fa2 = ''] = l.split('|');
      return { de: `${a} ↔ ${b}`, fa: `${fa1} ↔ ${fa2}` };
    });

    const irr = IRR_VERBS.filter(v => hit(normQ(`${v.inf} ${v.prt} ${v.pp} ${v.fa} ${v.sep || ''} ${(v.altPrt || []).join(' ')} ${(v.altPp || []).join(' ')}`), toks));

    const phrases = PHRASES.filter(p => hit(normQ(`${p.de} ${p.fa} ${p.ex || ''}`), toks));

    const only = <T,>(k: string, a: T[]): T[] => (has(k) ? a : []);
    return { features, exercises: only('exercises', exercises), grammar: only('grammar', grammar), wordHits: only('words', wordHits), syn: only('syn', syn), ant: only('ant', ant), irr: only('irr', irr), phrases: only('phrases', phrases) };
  }, [toks, query, wordIndex, scope, allFeatures]);

  const go = (a: Action) => {
    if (a.k === 'set') onOpenSettings(a.id);
    else if (a.k === 'lib') onOpenLib(a.tab);
    else if (a.k === 'exmain') onOpenExMain(a.tab);
    else onOpenDash(a.sub);
  };

  const total = res ? res.features.length + res.exercises.length + res.grammar.length + res.wordHits.length + res.syn.length + res.ant.length + res.irr.length + res.phrases.length : 0;

  const moreBtn = (key: string, n: number) => n > SHOW && !open[key] ? (
    <button type="button" onClick={() => setOpen(o => ({ ...o, [key]: true }))} className="w-full text-xs font-bold text-primary py-1.5">
      نمایش همهٔ {n} نتیجه
    </button>
  ) : null;
  const cut = <T,>(key: string, arr: T[]): T[] => (open[key] ? arr : arr.slice(0, SHOW));

  return (
    <div className="flex flex-col gap-4 text-right" dir="rtl">
      <div className="sticky top-0 z-20 -mx-2 px-2 py-2 bg-page space-y-2">
        <h3 className="font-extrabold text-base px-1">جستجو در {cfg.title}</h3>
        <SearchInput value={query} onChange={setQuery} autoFocus placeholder={`جستجو در ${cfg.title}…`} ariaLabel={`جستجو در ${cfg.title}`} />
      </div>

      {!res && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {cfg.quick.map(q => (
              <button key={q} type="button" onClick={() => setQuery(q)} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-line bg-card dark:bg-sunken text-ink">
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {res && total === 0 && (
        <div className="text-center text-sm text-muted py-10">چیزی برای «{query.trim()}» پیدا نشد.</div>
      )}

      {res && res.features.length > 0 && (
        <Section key="features" order={cfg.order.indexOf('features')} icon="🧭" title="بخش‌های برنامه" count={res.features.length} more={moreBtn('features', res.features.length)}>
          {cut('features', res.features).map(f => (
            <Row key={f.title + f.hint} onClick={() => go(f.to)}>
              <span className="text-lg shrink-0" aria-hidden="true">{f.icon}</span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-ink">{f.title}</span><span className="block text-2xs text-muted">{f.hint}</span></span>
              <span className="text-muted shrink-0" aria-hidden="true">‹</span>
            </Row>
          ))}
        </Section>
      )}

      {res && res.exercises.length > 0 && (
        <Section key="exercises" order={cfg.order.indexOf('exercises')} icon="🎯" title="تمرین‌ها" count={res.exercises.length} more={moreBtn('exercises', res.exercises.length)}>
          {cut('exercises', res.exercises).map(m => (
            <Row key={m} onClick={() => onOpenExercise(m)}>
              <span className="text-lg shrink-0" aria-hidden="true">{EXERCISE_NAMES[m].icon}</span>
              <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-ink">{EXERCISE_NAMES[m].title}</span><span className="block text-2xs text-muted line-clamp-1">{EXERCISE_NAMES[m].desc}</span></span>
              <span className="text-muted shrink-0" aria-hidden="true">‹</span>
            </Row>
          ))}
        </Section>
      )}

      {res && res.grammar.length > 0 && (
        <Section key="grammar" order={cfg.order.indexOf('grammar')} icon="🧩" title="گرامر" count={res.grammar.length} more={moreBtn('grammar', res.grammar.length)}>
          {cut('grammar', res.grammar).map(h => (
            <Row key={h.leaf.id} onClick={() => onOpenExercise(h.leaf.mode as ExerciseMode, h.leaf.vTab)}>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{h.leaf.fa}</span>
                <span dir="ltr" className="block text-2xs text-muted text-right">{h.leaf.de} · {h.cat.fa}</span>
              </span>
              <span className="text-muted shrink-0" aria-hidden="true">‹</span>
            </Row>
          ))}
        </Section>
      )}

      {res && res.wordHits.length > 0 && (
        <Section key="words" order={cfg.order.indexOf('words')} icon="📚" title="واژگان من" count={res.wordHits.length} more={moreBtn('words', res.wordHits.length)}>
          {cut('words', res.wordHits).map(({ w, via }) => (
            <Row key={w.id} onClick={() => onSelectWord(w)}>
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block text-sm font-bold text-ink text-right">{w.art ? `${w.art} ` : ''}{w.de}</span>
                <span className="block text-2xs text-muted line-clamp-1">{w.fa}</span>
              </span>
              {via && <span className="text-2xs font-bold text-primary bg-primary-soft rounded-full px-2 py-0.5 shrink-0">{via}</span>}
            </Row>
          ))}
        </Section>
      )}

      {res && res.syn.length > 0 && (
        <Section key="syn" order={cfg.order.indexOf('syn')} icon="↔️" title="مترادف‌ها (بانک)" count={res.syn.length} more={moreBtn('syn', res.syn.length)}>
          {cut('syn', res.syn).map((s, i) => (
            <Row key={i} onClick={() => onOpenExercise('synant')}>
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block text-sm font-bold text-ink text-right">{s.de}</span>
                <span className="block text-2xs text-muted">{s.fa}</span>
              </span>
            </Row>
          ))}
        </Section>
      )}

      {res && res.ant.length > 0 && (
        <Section key="ant" order={cfg.order.indexOf('ant')} icon="⚡" title="متضادها (بانک)" count={res.ant.length} more={moreBtn('ant', res.ant.length)}>
          {cut('ant', res.ant).map((s, i) => (
            <Row key={i} onClick={() => onOpenExercise('synant')}>
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block text-sm font-bold text-ink text-right">{s.de}</span>
                <span className="block text-2xs text-muted">{s.fa}</span>
              </span>
            </Row>
          ))}
        </Section>
      )}

      {res && res.irr.length > 0 && (
        <Section key="irr" order={cfg.order.indexOf('irr')} icon="🎢" title="افعال بی‌قاعده" count={res.irr.length} more={moreBtn('irr', res.irr.length)}>
          {cut('irr', res.irr).map(v => (
            <Row key={v.inf} onClick={() => onOpenExercise('irrverb')}>
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block text-sm font-bold text-ink text-right">{v.inf} — {v.prt} — {v.aux === 'sein' ? 'ist' : 'hat'} {v.pp}</span>
                <span className="block text-2xs text-muted line-clamp-1">{v.fa}</span>
              </span>
              <span className="text-2xs font-bold text-muted shrink-0">{v.lvl}</span>
            </Row>
          ))}
        </Section>
      )}

      {res && res.phrases.length > 0 && (
        <Section key="phrases" order={cfg.order.indexOf('phrases')} icon="💬" title="عبارت‌ها و اصطلاحات" count={res.phrases.length} more={moreBtn('phrases', res.phrases.length)}>
          {cut('phrases', res.phrases).map(p => (
            <Row key={p.id} onClick={() => onOpenExMain('phrases')}>
              <span className="min-w-0 flex-1">
                <span dir="ltr" className="block text-sm font-bold text-ink text-right">{p.de.replace(/\*/g, '')}</span>
                <span className="block text-2xs text-muted line-clamp-1">{p.fa}</span>
              </span>
              <span className="text-2xs font-bold text-muted shrink-0">{KIND_LABEL[p.kind]}</span>
            </Row>
          ))}
        </Section>
      )}
    </div>
  );
};

export default SearchView;
