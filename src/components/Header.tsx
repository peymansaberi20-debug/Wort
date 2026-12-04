import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

interface HeaderProps {
  onBack: () => void;
  canGoBack: boolean;
  onNavigate?: (target: string) => void;
  backupDue?: boolean;
  wordCount?: number;
  cloudSyncStatus?: 'idle' | 'syncing' | 'success' | 'error';
  isLoggedIn?: boolean;
  newWordsToday?: number;
  newWordsTarget?: number;
  dueReviewsToday?: number;
  totalReviewsToday?: number;
  onOpenCloud?: () => void;
  onOpenCloudModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onBack,
  canGoBack,
  backupDue,
  wordCount,
  cloudSyncStatus,
  isLoggedIn = false,
  newWordsToday = 0,
  newWordsTarget = 10,
  dueReviewsToday = 0,
  totalReviewsToday = 0,
  onOpenCloud,
  onOpenCloudModal
}) => {
  const handleCloudClick = onOpenCloudModal || onOpenCloud;

  return (
    <header className="sticky top-0 z-20 bg-gradient-to-l from-[#6b4fd8] via-[#4a5ac9] to-[#1f5fbf] text-white shadow-lg flex items-center justify-between gap-2 px-3 md:px-5 h-16 md:h-[4.5rem]">
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
        <div className="absolute -top-10 -left-6 w-36 h-36 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-12 right-10 w-40 h-40 rounded-full bg-fuchsia-300/15 blur-2xl" />
      </div>

      {/* ── بخش راست: دکمه بازگشت و نام برنامه (بدون W) ── */}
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

      {/* ── بخش چپ: شمارنده‌های کسری و آیکن ابر در کنار هم ── */}
      <div className="relative z-10 flex items-center gap-2 flex-shrink-0">
        {/* باکس شمارنده‌های کسری (نزدیک به ابر) */}
        <div className="flex items-center gap-2.5 bg-white/10 border border-white/20 px-3 py-1 rounded-2xl text-[11px] font-bold">
          
          {/* کسر واژه‌های جدید امروز (انجام شده / سهمیه روزانه) */}
          <div className="flex items-center gap-1.5" title="واژه‌های جدید امروز (انجام‌شده / سهمیه روزانه)">
            <span className="text-xs">✨</span>
            <div className="flex flex-col items-center leading-none" dir="ltr">
              <span className="pb-0.5">{newWordsToday}</span>
              <span className="w-full min-w-[16px] h-[1px] bg-white/50 my-[1px]" />
              <span className="pt-0.5 text-white/75 text-[10px]">{newWordsTarget}</span>
            </div>
          </div>

          <span className="text-white/30 h-6 w-[1px] bg-white/20" />

          {/* کسر مرورهای امروز (مرورشده / کل سررسید امروز) */}
          <div className="flex items-center gap-1.5" title="مرورهای امروز (انجام‌شده / کل مرورهای امروز)">
            <span className="text-xs">🔄</span>
            <div className="flex flex-col items-center leading-none" dir="ltr">
              <span className="pb-0.5">{dueReviewsToday}</span>
              <span className="w-full min-w-[16px] h-[1px] bg-white/50 my-[1px]" />
              <span className="pt-0.5 text-white/75 text-[10px]">{totalReviewsToday}</span>
            </div>
          </div>

          {typeof wordCount === 'number' && (
            <>
              <span className="hidden sm:inline text-white/30 h-6 w-[1px] bg-white/20" />
              <div className="hidden sm:flex items-center gap-1" title="کل واژه‌های کتابخانه">
                <span>📚</span>
                <span dir="ltr">{wordCount}</span>
              </div>
            </>
          )}
        </div>

        {/* دکمه ابر هوشمند با ایموجی ☁️ */}
        <button
          onClick={handleCloudClick}
          className="relative group flex items-center justify-center w-10 h-10 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 transition text-lg"
          title={isLoggedIn ? 'همگام‌سازی ابری (متصل)' : 'حساب ابری متصل نیست'}
          aria-label="وضعیت ابری"
        >
          {cloudSyncStatus === 'syncing' && (
            <div className="absolute inset-0 rounded-2xl border-2 border-emerald-400 border-t-transparent animate-spin" />
          )}

          {backupDue && (
            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-[#4a5ac9] z-10" />
          )}

          {isLoggedIn ? (
            <div className="relative flex items-center justify-center">
              <span>☁️</span>
              {cloudSyncStatus === 'success' && (
                <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full text-[9px] w-3.5 h-3.5 flex items-center justify-center font-black shadow-xs">
                  ✓
                </span>
              )}
            </div>
          ) : (
            <div className="relative flex items-center justify-center opacity-70">
              <span>☁️</span>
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