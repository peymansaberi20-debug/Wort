import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { LOGO_192 } from '../brand';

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

// مسیر ابر پف‌دار شبیه ایموجی ☁️ (۲۴×۲۴): سه برآمدگی و کف صاف
const CLOUD_PATH = 'M6.5 18.5A4.5 4.5 0 0 1 6.6 9.5A5.5 5.5 0 0 1 17.4 9.5A4.5 4.5 0 0 1 17.5 18.5Z';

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

  // نوار هدر چسبان (همیشه دیده می‌شود): لوگو، شمارنده‌ها، ابر (بدون دکمهٔ بازگشت)
  return (
      <header className="sticky top-0 z-20 bg-primary-solid text-white shadow-lg flex items-center justify-between gap-2 px-3 md:px-5 h-16 md:h-[4.5rem]">
        {/* ── پس‌زمینهٔ تزئینی: همان رنگ تم برنامه + الگوی W ظریف + درخشش طلایی + نوار پرچم؛ ارتفاع هدر عوض نمی‌شود ── */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <svg className="absolute inset-0 w-full h-full">
            <defs>
              <pattern id="hdr-w" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(-10)">
                <path d="M10 20 L18 44 L26 29 L34 44 L42 20" stroke="#F2B544" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".16" />
                <circle cx="52" cy="58" r="1.8" fill="#F2B544" opacity=".28" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hdr-w)" />
          </svg>
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle at 92% 50%, rgba(242,181,68,.28), transparent 42%), linear-gradient(to bottom, rgba(255,255,255,.14), transparent 55%, rgba(0,0,0,.18))' }}
          />
          <div dir="ltr" className="absolute left-0 right-0 bottom-0 h-[3px] flex">
            <i className="flex-1 bg-[#0A0A0A]" />
            <i className="flex-1 bg-[#D93B30]" />
            <i className="flex-1 bg-[#F2B544]" />
          </div>
        </div>

        {/* ── بخش راست: لوگوی کوچک و نام برنامه ── */}
        <div className="relative flex items-center gap-2.5 min-w-0">
          <img
            src={LOGO_192}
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
            <span dir="ltr" className="text-2xs md:text-xs text-white/85 truncate leading-tight font-medium">
              von <b className="font-bold text-amber-300">Peyman Saberi</b>
              <span className="hidden md:inline"> · <span dir="rtl">مربی هوشمند واژگان و گرامر آلمانی</span></span>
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

          {/* دکمه ابر: همان کادر شمارنده‌ها، ابر پف‌دار درشت، پرتوی نورانی دور ابر هنگام همگام‌سازی + تیک پایانی */}
          <button
            onClick={handleCloudClick}
            data-no-ico
            className={`wb-cloud-btn relative flex items-center justify-center w-11 h-11 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 border border-white/20 transition ${spinning ? 'is-syncing' : ''}`}
            title={isLoggedIn ? 'همگام‌سازی ابری (متصل)' : 'حساب ابری متصل نیست'}
            aria-label="وضعیت ابری"
          >
            {backupDue && (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-primary z-10" />
            )}
            {spinning && <span aria-hidden="true" className="wb-cloud-halo absolute inset-0 rounded-2xl" />}

            <svg
              viewBox="0 0 24 24"
              width="32"
              height="32"
              fill="none"
              aria-hidden="true"
              className={`wb-cloud relative ${isLoggedIn ? '' : 'opacity-60'}`}
            >
              <defs>
                <linearGradient id="wb-cloud-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="1" stopColor="#c9def5" />
                </linearGradient>
              </defs>
              <path className="wb-cloud-fill" d={CLOUD_PATH} fill="url(#wb-cloud-grad)" stroke="#a9c6e8" strokeWidth="0.8" strokeLinejoin="round" />
              {spinning && (
                <path className="wb-cloud-trace" d={CLOUD_PATH} pathLength={100} stroke="#10d9a0" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {!isLoggedIn && (
                <path d="M4 3.5 L20 20.5" stroke="#f87171" strokeWidth="2.2" strokeLinecap="round" />
              )}
            </svg>

            {isLoggedIn && cloudSyncStatus === 'success' && !spinning && (
              <span className="wb-cloud-check absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full w-4 h-4 flex items-center justify-center shadow-sm ring-2 ring-white/30">
                <svg viewBox="0 0 12 12" width="9" height="9" fill="none" aria-hidden="true">
                  <path d="M2.5 6.4 L5 8.8 L9.5 3.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            )}
            {isLoggedIn && cloudSyncStatus === 'error' && !spinning && (
              <span className="wb-cloud-check absolute -bottom-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-black shadow-sm ring-2 ring-white/30">!</span>
            )}
          </button>
        </div>
      </header>
  );
};
