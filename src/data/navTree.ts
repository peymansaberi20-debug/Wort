/**
 * navTree.ts — ساختار منوی درختی دسکتاپ.
 * تا جای ممکن از همان فهرست‌های خود برنامه ساخته می‌شود؛ پس تب یا تمرین تازه خودکار در درخت هم می‌آید.
 */
import { DASH_TABS } from '../views/DashboardView';
import { SETTINGS_TABS } from '../views/SettingsView';
import { LIB_TABS } from '../views/VocabularyView';
import { EXERCISE_NAMES, MAIN_TABS, WORTSCHATZ_MODES, SCHREIBEN_MODES, HOEREN_MODES, type ExerciseMode } from '../views/ExercisesView';
import { GRAM_CATEGORIES } from './grammarCategories';

export interface NavAction {
  tab: 'dash' | 'prac' | 'lib' | 'video' | 'pod' | 'set';
  /** زیرتب داشبورد/واژگان/تنظیمات */
  sub?: string;
  /** تب اصلی تمرین‌ها */
  main?: string;
  /** زیربخش داخل یک تب تمرین */
  channel?: 'phrase' | 'shadowing' | 'sprechen' | 'lesen' | 'exam' | 'gram' | 'gramleaf';
  value?: string;
  /** تمرینی که مستقیم باز می‌شود */
  mode?: ExerciseMode;
  vTab?: 'lesson' | 'learn' | 'practice' | 'add';
}

export interface NavNode {
  key: string;
  label: string;
  icon?: string;
  /** برچسب آلمانی/لاتین (چپ‌به‌راست) */
  ltr?: boolean;
  /** تب خالی گرامر (فقط بازی‌ها) */
  muted?: boolean;
  action: NavAction;
  children?: NavNode[];
}

const exNode = (main: string, mode: ExerciseMode): NavNode => ({
  key: `prac/${main}/${mode}`,
  label: EXERCISE_NAMES[mode].title,
  icon: EXERCISE_NAMES[mode].icon,
  action: { tab: 'prac', main, mode },
});

const subNode = (main: string, channel: NonNullable<NavAction['channel']>, value: string, icon: string, label: string, ltr = false): NavNode => ({
  key: `prac/${main}/${value}`, label, icon, ltr,
  action: { tab: 'prac', main, channel, value },
});

const grammarNodes = (): NavNode[] => GRAM_CATEGORIES.map(cat => ({
  key: `prac/grammatik/${cat.id}`,
  label: cat.fa, icon: cat.icon,
  action: { tab: 'prac', main: 'grammatik', channel: 'gram', value: cat.id },
  children: cat.groups.map(g => ({
    key: `prac/grammatik/${cat.id}/${g.id}`,
    label: g.fa, icon: g.icon,
    action: { tab: 'prac', main: 'grammatik', channel: 'gram', value: `${cat.id}/${g.id}` },
    children: g.tabs.map(t => ({
      key: `prac/grammatik/${cat.id}/${g.id}/${t.id}`,
      label: t.fa,
      muted: !t.mode,
      action: t.mode
        ? { tab: 'prac', main: 'grammatik', mode: t.mode as ExerciseMode, vTab: t.vTab }
        : { tab: 'prac', main: 'grammatik', channel: 'gramleaf', value: t.id },
    })),
  })),
}));

const practiceChildren = (main: string): NavNode[] | undefined => {
  switch (main) {
    case 'flash': return (['flash', 'review', 'daily', 'free'] as ExerciseMode[]).map(m => exNode(main, m));
    case 'wortschatz': return WORTSCHATZ_MODES.filter(m => !['flash', 'review', 'daily', 'free'].includes(m)).map(m => exNode(main, m));
    case 'grammatik': return grammarNodes();
    case 'phrases': return [
      subNode(main, 'phrase', 'redemittel', '💬', 'Redemittel', true),
      subNode(main, 'phrase', 'nvv', '🔗', 'Nomen-Verb-Verbindungen', true),
      subNode(main, 'phrase', 'kolloc', '🧩', 'Kollokationen', true),
      subNode(main, 'phrase', 'idiom', '🗨️', 'Redewendungen', true),
      subNode(main, 'phrase', 'teil1', '💡', 'متن‌های آمادهٔ Teil 1'),
    ];
    case 'schreiben': return SCHREIBEN_MODES.map(m => exNode(main, m));
    case 'hoeren': return HOEREN_MODES.map(m => exNode(main, m));
    case 'shadowing': return [
      subNode(main, 'shadowing', 'daily', '🗓️', 'مسیر روزانه'),
      subNode(main, 'shadowing', 'add', '➕', 'افزودن کلیپ'),
      subNode(main, 'shadowing', 'full', '🎙️', 'تمرین‌های آمادهٔ شدوئینگ'),
      subNode(main, 'shadowing', 'phrase', '🔎', 'شدوئینگ جمله و عبارت'),
    ];
    case 'sprechen': return [
      subNode(main, 'sprechen', 'free_setup', '💬', 'گفتگوی آزاد'),
      subNode(main, 'sprechen', 'exam_setup', '🎓', 'آزمون شفاهی'),
      subNode(main, 'sprechen', 'dialog_setup', '🎭', 'مکالمهٔ سناریویی'),
    ];
    case 'lesen': return [
      subNode(main, 'lesen', 'creator', '📖', 'ساخت آزمون جدید'),
      subNode(main, 'lesen', 'archive_levels', '🗂', 'تمرین‌های ذخیره‌شده'),
      subNode(main, 'lesen', 'wiki', '📚', 'متن واقعی (ویکی‌پدیا)'),
      subNode(main, 'lesen', 'luecke', '🕳️', 'جای خالی با جملهٔ واقعی'),
    ];
    case 'comp_exam': return [
      subNode(main, 'exam', 'goal', '🎯', 'هدف و برنامه'),
      subNode(main, 'exam', 'full', '🏁', 'آزمون کامل ۴ مهارت'),
      subNode(main, 'exam', 'comp', '🧪', 'آزمون واژگان و گرامر'),
    ];
    default: return undefined;
  }
};

let cache: NavNode[] | null = null;

/** ساخت تنبل تا حلقهٔ import بین منو و صفحه‌ها مشکلی نسازد */
export function getNavTree(): NavNode[] {
  if (cache) return cache;
  cache = [
    {
      key: 'dash', label: 'Dashboard', ltr: true, icon: '🏠', action: { tab: 'dash' },
      children: DASH_TABS.map(t => ({ key: `dash/${t.id}`, label: t.label, icon: t.icon, action: { tab: 'dash' as const, sub: t.id } })),
    },
    {
      key: 'prac', label: 'Übungen', ltr: true, icon: '🎯', action: { tab: 'prac' },
      children: MAIN_TABS.map(t => ({
        key: `prac/${t.id}`, label: t.label, icon: t.icon, ltr: true,
        action: { tab: 'prac' as const, main: t.id },
        children: practiceChildren(t.id),
      })),
    },
    {
      key: 'lib', label: 'Wortschatz', ltr: true, icon: '📚', action: { tab: 'lib' },
      children: LIB_TABS.map(t => ({ key: `lib/${t.id}`, label: t.label, icon: t.icon, action: { tab: 'lib' as const, sub: t.id } })),
    },
    { key: 'video', label: 'Videos', ltr: true, icon: '🎬', action: { tab: 'video' } },
    { key: 'pod', label: 'Podcasts', ltr: true, icon: '🎙️', action: { tab: 'pod' } },
    {
      key: 'set', label: 'Einstellungen', ltr: true, icon: '⚙️', action: { tab: 'set' },
      children: SETTINGS_TABS.map(t => ({ key: `set/${t.id}`, label: t.label, icon: t.icon, action: { tab: 'set' as const, sub: t.id } })),
    },
  ];
  return cache;
}
