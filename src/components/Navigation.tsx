import React, { useEffect, useRef, useState } from 'react';
import { Home, Dumbbell, BookOpen, Settings, Search, ChevronUp, Podcast, Clapperboard } from 'lucide-react';
import { NavTree, type NavTreeProps } from './NavTree';
import { NavSheet } from './NavSheet';
import type { NavAction } from '../data/navTree';

export type NavTab = 'dash' | 'prac' | 'lib' | 'video' | 'pod' | 'search' | 'io' | 'set';

interface NavigationProps {
  tree: Omit<NavTreeProps, 'currentTab'>;
  /** گوشی: منوی درختی (از تنظیمات) */
  mobileTree?: boolean;
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const MOBILE_TABS = [
  { id: 'dash' as const, label: 'داشبورد', Icon: Home },
  { id: 'prac' as const, label: 'تمرین‌ها', Icon: Dumbbell },
  { id: 'lib' as const, label: 'واژگان', Icon: BookOpen },
  { id: 'video' as const, label: 'ویدیو', Icon: Clapperboard },
  { id: 'pod' as const, label: 'پادکست', Icon: Podcast },
  { id: 'search' as const, label: 'جستجو', Icon: Search },
  { id: 'set' as const, label: 'تنظیمات', Icon: Settings }
];

export const Navigation: React.FC<NavigationProps> = ({ currentTab, onSelectTab, tree, mobileTree }) => {
  const [sheet, setSheet] = useState<NavTab | null>(null);
  const pending = useRef<NavAction | null>(null);
  const restoreScroll = useRef<ScrollRestoration>('auto');
  const goRef = useRef(tree.onGo);
  goRef.current = tree.onGo;

  // دکمهٔ «برگشت» گوشی فقط پنل را می‌بندد، نه برنامه را
  useEffect(() => {
    const onPop = () => {
      setSheet(null);
      const action = pending.current;
      pending.current = null;
      window.setTimeout(() => {
        window.history.scrollRestoration = restoreScroll.current;
        if (action) goRef.current(action);
      }, 0);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const openSheet = (tab: NavTab) => {
    restoreScroll.current = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    window.history.pushState({ wbSheet: true }, '');
    setSheet(tab);
  };
  const closeSheet = (action?: NavAction) => {
    pending.current = action ?? null;
    if (window.history.state?.wbSheet) window.history.back();
    else { setSheet(null); if (action) goRef.current(action); }
  };

  return (
    <>
      {/* منوی درختی دسکتاپ */}
      <NavTree {...tree} currentTab={currentTab} />

      {/* Mobile floating glass navigation; actions and tab IDs remain unchanged.
          درخواست کاربر: منو در موبایل پایین‌تر می‌آید — کاملاً چسبیده به لبهٔ پایین صفحه؛
          فضای safe-area (ناوبری ژست‌ها/notch) داخل خود منو با padding جبران می‌شود */}
      <nav
        aria-label="ناوبری اصلی"
        className="md:hidden fixed inset-x-2 z-40 flex items-center justify-around gap-1 rounded-2xl border border-white/50 dark:border-white/10 bg-card/70 dark:bg-card/80 backdrop-blur-2xl px-2 pt-2 shadow-lg"
        style={{ bottom: 0, paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)' }}
      >
        {MOBILE_TABS.map(({ id, label, Icon }) => {
          const isActive = currentTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => (mobileTree && isActive && id !== 'pod' && id !== 'video' ? openSheet(id) : onSelectTab(id))}
              aria-label={mobileTree && isActive ? `${label} — باز کردن زیرشاخه‌ها` : label}
              aria-haspopup={mobileTree && isActive ? 'dialog' : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full px-0.5 py-1.5 text-center transition-all duration-200 active:scale-95 ${
                isActive
                  ? 'bg-primary-soft text-primary shadow-inner'
                  : 'text-slate-600 hover:bg-card/45 dark:text-slate-300 dark:hover:bg-card/5'
              }`}
            >
              <span className={`flex h-7 w-8 items-center justify-center rounded-xl transition-transform duration-200 ${isActive ? 'scale-105' : ''}`}>
                <Icon size={22} strokeWidth={isActive ? 2.6 : 2} />
              </span>
              <span className={`text-[length:min(var(--text-2xs),0.9rem)] leading-tight whitespace-nowrap ${isActive ? 'font-extrabold' : 'font-medium'}`}>
                {label}
              </span>
              {isActive && (mobileTree && id !== 'pod' && id !== 'video'
                ? <ChevronUp size={14} strokeWidth={3} aria-hidden="true" className="absolute -top-1.5" />
                : <span className="absolute -top-0.5 h-1 w-1 rounded-full bg-cyan-500" />)}
            </button>
          );
        })}
      </nav>

      {mobileTree && sheet && (
        <NavSheet {...tree} currentTab={currentTab} rootKey={sheet} onClose={() => closeSheet()} onPick={a => closeSheet(a)} />
      )}
    </>
  );
};
