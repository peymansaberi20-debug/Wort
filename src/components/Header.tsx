import React from 'react';
import { ArrowRight, Sparkles, Cloud } from 'lucide-react';

interface HeaderProps {
  onBack: () => void;
  canGoBack: boolean;
  onNavigate?: (target: string) => void;
  backupDue?: boolean;
  wordCount?: number;
  cloudSyncStatus?: 'idle' | 'syncing' | 'success' | 'error';
  isLoggedIn?: boolean;
  newWordsToday?: number;
  dueReviewsToday?: number;
  onOpenCloudModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onBack,
  canGoBack,
  backupDue,
  wordCount,
  cloudSyncStatus,
  isLoggedIn = true, // به‌طور پیش‌فرض اگر لاگین است، حالت متصل در نظر گرفته شود
  newWordsToday = 0,
  dueReviewsToday = 0,
  onOpenCloudModal
}) => {
  return (
    <header className="sticky top-0 z-20 bg-gradient-to-l from-[#6b4fd8] via-[#4a5ac9] to-[#1f5fbf] text-white shadow-lg flex items-center justify-between gap-2 px-3 md:px-5 h-16 md:h-[4.5rem]">
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-10 -left-6 w-36 h-36 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-12 right-10 w-40 h-40 rounded-full bg-fuchsia-300/15 blur-2xl" />
      </div>

      {/* ── بخش راست: دکمه بازگشت و نام برنامه (بدون آیکن W) ── */}
      <div className="relative flex items-center gap-2.5 min-w-0">
        {canGoBack && (
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 transition flex items-center justify-center flex-shrink-0"
            title="بازگشت"
            aria-label="بازگشت"
          >
            <ArrowRight size={20} />
          </button>
        )}
        <div className="flex flex-col min-w-0 overflow-hidden gap-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span dir="ltr" className="font-sans font-extrabold text-base md:text-lg tracking-tight truncate">
              WörterBuch
            </span>
            <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-white/15 border border-white/25 text-white/90">
              <Sparkles size={10} /> AI-Powered
            </span>
          </div>
          <span className="text-[11px] md:text-xs text-white/85 truncate leading-tight font-medium">
            <span>مربی هوشمند واژگان و گرامر آلمانی</span>
          </span>
        </div>
      </div>

      {/* ── بخش وسط: آمار روزانه ── */}
      <div className="flex items-center gap-2 bg-white/10 border border-white/20 px-3 py-1.5 rounded-2xl text-xs font-bold">
        <div className="flex items-center gap-1" title="واژه‌های جدید امروز">
          <span>✨</span>
          <span dir="ltr">{newWordsToday}</span>
        </div>
        <span className="text-white/40">|</span>
        <div className="flex items-center gap-1" title="مرورهای امروز">
          <span>🔄</span>
          <span dir="ltr">{dueReviewsToday}</span>
        </div>
        {typeof wordCount === 'number' && (
          <>
            <span className="text-white/40 hidden sm:inline">|</span>
            <div className="hidden sm:flex items-center gap-1" title="کل واژه‌ها">
              <span>📚</span>
              <span dir="ltr">{wordCount}</span>
            </div>
          </>
        )}
      </div>

      {/* ── بخش چپ: آیکن ابری هوشمند ── */}
      <div className="relative z-10 flex items-center gap-2 flex-shrink-0">
        <button
          onClick={onOpenCloudModal}
          className="relative group flex items-center justify-center w-10 h-10 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 transition"
          title={isLoggedIn ? 'همگام‌سازی ابری (متصل)' : 'حساب ابری متصل نیست'}
          aria-label="وضعیت ابری"
        >
          {/* حلقه متحرک دور ابر هنگام همگام‌سازی */}
          {cloudSyncStatus === 'syncing' && (
            <div className="absolute inset-0 rounded-2xl border-2 border-emerald-400 border-t-transparent animate-spin" />
          )}

          {/* هشدار پشتیبان */}
          {backupDue && (
            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-[#4a5ac9] z-10" />
          )}

          {/* بررسی وضعیت لاگین: اگر لاگین است ابر سفید و سالم، اگر نیست خط قرمز */}
          {isLoggedIn ? (
            <div className="relative text-white flex items-center justify-center">
              <Cloud size={20} />
              {cloudSyncStatus === 'success' && (
                <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full text-[9px] w-3.5 h-3.5 flex items-center justify-center font-black shadow-xs">
                  ✓
                </span>
              )}
            </div>
          ) : (
            <div className="relative text-white/70 flex items-center justify-center">
              <Cloud size={20} className="opacity-70" />
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-full h-0.5 bg-red-400 rotate-45 rounded-full shadow-xs" />
              </div>
            </div>
          )}
        </button>
      </div>
    </header>
  );
};
