import React, { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';

// مسیر فایل‌های public با در نظر گرفتن base (/Wort/) — روی GitHub Pages، گوشی و سیستم یکسان کار می‌کند.
// ?v=2 برای دور زدن کش مرورگر؛ اگر بنر یا لوگو را دوباره عوض کردی، عدد را بالا ببر.
const BASE: string = ((import.meta as any).env?.BASE_URL as string) || './';
const BANNER_SRC = `${BASE}peyman-banner.webp?v=2`;
const BANNER_FALLBACK = `${BASE}peyman-banner.png?v=2`;
const LOGO_SRC = `${BASE}IMG_9115.png?v=2`;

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

  // چرخش ابر حداقل ۲ ثانیه دیده شود (همگام‌سازی‌های سریع قبلاً در یک چشم‌به‌هم‌زدن تمام می‌شدند)
  const [spinning, setSpinning] = useState(false);
  useEffect(() => {
    if (cloudSyncStatus === 'syncing') { setSpinning(true); return; }
    const t = setTimeout(() => setSpinning(false), 2000);
    return () => clearTimeout(t);
  }, [cloudSyncStatus]);

  return (
    <>
      {/* ── بنر برند: در موبایل تمام‌عرض، در سیستم وسط‌چین با ارتفاع ثابت؛ با اسکرول بالا می‌رود ── */}
      <div
        dir="ltr"
        className="w-full flex justify-center bg-[#050B22] border-b border-amber-400/40"
      >
        <picture>
          <source srcSet={BANNER_SRC} type="image/webp" />
          <img
            src={BANNER_FALLBACK}
            alt="Peyman Saberi — Learn · Speak · Grow"
            width={1600}
            height={600}
            decoding="async"
            draggable={false}
            className="block w-full h-auto md:w-auto md:h-36 max-w-full select-none"
          />
        </picture>
      </div>

      {/* ── نوار باریک چسبان: بازگشت، لوگو، شمارنده‌ها، ابر ── */}
      <header className="sticky top-0 z-20 bg-primary-solid text-white shadow-lg flex items-center justify-between gap-2 px-3 md:px-5 h-14 md:h-16">
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div className="absolute -top-10 -left-6 w-36 h-36 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-12 right-10 w-40 h-40 rounded-full bg-primary-300/15 blur-2xl" />
        </div>

        {/* ── بخش راست: دکمه بازگشت، لوگوی کوچک و نام برنامه ── */}
        <div className="relative flex items-center gap-2.5 min-w-0">
          {canGoBack && (
            <button
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-white/15 hover:bg-card/25 transition flex items-center justify-center flex-shrink-0"
              title="بازگشت"
              aria-label="بازگشت"
            >
              <ArrowRight size={20} />
            </button>
          )}
          <img
            src={LOGO_SRC}
            alt=""
            aria-hidden="true"
            width={36}
            height={36}
            draggable={false}
            className="w-9 h-9 rounded-xl flex-shrink-0 shadow-sm select-none"
          />
          <div className="flex flex-col min-w-0 overflow-hidden gap-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span dir="ltr" className="font-sans font-extrabold text-base md:text-lg tracking-tight truncate">
                WörterBuch
              </span>
              <span className="hidden md:inline-flex items-center gap-1 text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-white/15 border border-white/25 text-white/90">
                <Sparkles size={10} /> AI-Powered
              </span>
            </div>
            <span className="hidden md:block text-xs text-white/85 truncate leading-tight font-medium">
              <span>مربی هوشمند واژگان و گرامر آلمانی</span>
            </span>
          </div>
        </div>

        {/* ── بخش چپ: شمارنده‌های کسری و آیکن ابر در کنار هم ── */}
        <div className="relative z-10 flex items-center gap-2 flex-shrink-0">
          {/* باکس شمارنده‌های کسری */}
          <div className="flex items-center gap-2.5 bg-white/10 border border-white/20 px-3 py-1 rounded-2xl text-2xs font-bold">

            {/* کسر واژه‌های جدید امروز (انجام‌شده بالا / سهمیه پایین) */}
            <div className="flex items-center gap-1.5" title="واژه‌های جدید امروز">
              <span className="text-xs">✨</span>
              <div className="flex flex-col items-center leading-none" dir="ltr">
                <span className="pb-0.5">{newWordsToday}</span>
                <span className="w-full min-w-[16px] h-[1px] bg-white/50 my-[1px]" />
                <span className="pt-0.5 text-white/75 text-2xs">{newWordsTarget}</span>
              </div>
            </div>

            <span className="text-white/30 h-6 w-[1px] bg-white/20" />

            {/* کسر مرورهای امروز (مرورشده بالا / کل سررسید پایین) */}
            <div className="flex items-center gap-1.5" title="مرورهای امروز">
              <span className="text-xs">🔄</span>
              <div className="flex flex-col items-center leading-none" dir="ltr">
                <span className="pb-0.5">{dueReviewsToday}</span>
                <span className="w-full min-w-[16px] h-[1px] bg-white/50 my-[1px]" />
                <span className="pt-0.5 text-white/75 text-2xs">{totalReviewsToday}</span>
              </div>
            </div>

            {typeof wordCount === 'number' && (
              <>
                <span className="hidden sm:inline text-white/30 h-6 w-[1px] bg-white/20" />
                <div className="hidden sm:flex items-center gap-1" title="کل واژه‌ها">
                  <span>📚</span>
                  <span dir="ltr">{wordCount}</span>
                </div>
              </>
            )}
          </div>

          {/* دکمه ابر هوشمند با ایموجی ☁️ */}
          <button
            onClick={handleCloudClick}
            className="relative group flex items-center justify-center w-10 h-10 rounded-2xl bg-white/15 hover:bg-card/25 border border-white/20 transition text-lg"
            title={isLoggedIn ? 'همگام‌سازی ابری (متصل)' : 'حساب ابری متصل نیست'}
            aria-label="وضعیت ابری"
          >
            {spinning && (
              <>
                {/* هالهٔ نرم که آرام پخش می‌شود */}
                <span aria-hidden="true" className="absolute inset-0 rounded-2xl bg-emerald-400/20 animate-ping" style={{ animationDuration: '1.6s' }} />
                {/* حلقهٔ چرخانِ گرادیانی با دُم محو و درخشش */}
                <span
                  aria-hidden="true"
                  className="absolute -inset-0.5 rounded-2xl animate-spin"
                  style={{
                    animationDuration: '1.1s',
                    background: 'conic-gradient(from 0deg, rgba(52,211,153,0) 0deg, rgba(52,211,153,0.25) 120deg, #34d399 300deg, #ecfdf5 360deg)',
                    WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))',
                    mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2.5px))',
                    filter: 'drop-shadow(0 0 4px rgba(52,211,153,0.9))'
                  }}
                />
              </>
            )}

            {backupDue && (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-primary z-10" />
            )}

            {isLoggedIn ? (
              <div className="relative flex items-center justify-center">
                <span className={spinning ? 'animate-pulse' : ''}>☁️</span>
                {cloudSyncStatus === 'success' && (
                  <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full text-2xs w-3.5 h-3.5 flex items-center justify-center font-black shadow-sm">
                    ✓
                  </span>
                )}
              </div>
            ) : (
              <div className="relative flex items-center justify-center opacity-70">
                <span>☁️</span>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-full h-0.5 bg-red-400 rotate-45 rounded-full shadow-sm" />
                </div>
              </div>
            )}
          </button>
        </div>
      </header>
    </>
  );
};
