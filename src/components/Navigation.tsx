import React from 'react';
import { Home, Dumbbell, BookOpen, Settings } from 'lucide-react';

export type NavTab = 'dash' | 'prac' | 'lib' | 'io' | 'set';

interface NavigationProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
}

const TABS: { id: NavTab; label: string; icon: string }[] = [
  { id: 'dash', label: 'داشبورد', icon: '🏠' },
  { id: 'prac', label: 'تمرین‌ها', icon: '🎯' },
  { id: 'lib', label: 'واژگان', icon: '📚' },
  { id: 'set', label: 'تنظیمات', icon: '⚙️' }
];

const MOBILE_TABS = [
  { id: 'dash' as const, label: 'داشبورد', Icon: Home },
  { id: 'prac' as const, label: 'تمرین‌ها', Icon: Dumbbell },
  { id: 'lib' as const, label: 'واژگان', Icon: BookOpen },
  { id: 'set' as const, label: 'تنظیمات', Icon: Settings }
];

export const Navigation: React.FC<NavigationProps> = ({ currentTab, onSelectTab }) => {
  return (
    <>
      {/* Desktop Sidebar Navigation */}
      <nav className="hidden md:flex flex-col gap-1.5 bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-2.5 shadow-sm sticky top-20">
        {TABS.map(tab => {
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl font-medium text-sm transition text-right w-full ${
                isActive
                  ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white font-bold shadow-sm'
                  : 'text-[#1d2330] dark:text-[#eef1f6] hover:bg-slate-100 dark:hover:bg-[#252c38]'
              }`}
            >
              <span className="text-lg">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile floating glass navigation; actions and tab IDs remain unchanged.
          درخواست کاربر: منو در موبایل پایین‌تر می‌آید — کاملاً چسبیده به لبهٔ پایین صفحه؛
          فضای safe-area (ناوبری ژست‌ها/notch) داخل خود منو با padding جبران می‌شود */}
      <nav
        aria-label="ناوبری اصلی"
        className="md:hidden fixed inset-x-2 z-40 flex items-center justify-around gap-1 rounded-3xl border border-white/50 dark:border-white/10 bg-white/70 dark:bg-[#171c27]/80 backdrop-blur-2xl px-2 pt-2 shadow-[0_8px_32px_rgba(15,23,42,0.22)]"
        style={{ bottom: 0, paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)' }}
      >
        {MOBILE_TABS.map(({ id, label, Icon }) => {
          const isActive = currentTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full px-1.5 py-1.5 text-center transition-all duration-200 active:scale-95 ${
                isActive
                  ? 'bg-gradient-to-br from-[#dceaff]/95 to-[#c9d8ff]/80 text-[#244b9b] shadow-inner dark:from-[#273e63] dark:to-[#292c52] dark:text-[#b8d5ff]'
                  : 'text-slate-600 hover:bg-white/45 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              <span className={`flex h-7 w-8 items-center justify-center rounded-xl transition-transform duration-200 ${isActive ? 'scale-105' : ''}`}>
                <Icon size={22} strokeWidth={isActive ? 2.6 : 2} />
              </span>
              <span className={`text-[10px] leading-tight whitespace-nowrap ${isActive ? 'font-extrabold' : 'font-medium'}`}>
                {label}
              </span>
              {isActive && <span className="absolute -top-0.5 h-1 w-1 rounded-full bg-cyan-500" />}
            </button>
          );
        })}
      </nav>
    </>
  );
};
