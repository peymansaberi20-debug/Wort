/** زیرنویس تمام‌صفحه روی تصویر: یک‌خطی، شیشه‌ای، و ترجمهٔ واژه با موس (کامپیوتر) یا لمس (گوشی) */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PeekWords, type Player } from './PeekWords';
import type { Word } from '../types';
import { FaRead, readClass } from '../utils/readWord';

/** متن را در یک خط نگه می‌دارد؛ اگر جا نشود فقط قلم کوچک می‌شود */
export const FitLine: React.FC<{ children: React.ReactNode; className?: string; dir?: 'ltr' | 'rtl'; noLookup?: boolean }> = ({ children, className = '', dir, noLookup }) => {
  const box = useRef<HTMLParagraphElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const fit = () => {
    const b = box.current, t = text.current;
    if (!b || !t) return;
    let size = 100;
    t.style.fontSize = '';
    // چند دور، چون فاصله‌های ثابت با قلم کوچک نمی‌شوند
    for (let k = 0; k < 4 && b.clientWidth && t.offsetWidth > b.clientWidth; k++) {
      size *= (b.clientWidth / t.offsetWidth) * 0.98;
      t.style.fontSize = `${size}%`;
    }
  };
  useLayoutEffect(fit);
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !box.current) return;
    const ro = new ResizeObserver(fit);
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  return (
    <p ref={box} dir={dir} data-no-lookup={noLookup || undefined} className={`min-w-0 whitespace-nowrap ${className}`}>
      <span ref={text} className="inline-block">{children}</span>
    </p>
  );
};

/** شیشهٔ خاکستری کمرنگ؛ تصویر از پشتش دیده می‌شود */
const GLASS: React.CSSProperties = {
  background: 'rgba(110,110,110,.38)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
  textShadow: '0 1px 2px rgba(0,0,0,.9), 0 0 3px rgba(0,0,0,.6)',
};

export type { Player };

interface FsProps {
  scale?: number;
  /** جابه‌جایی عمودی: ۱۰ = بالای صفحه، ۰ = جای پیش‌فرض، ۴- = پایین‌ترین جا */
  pos?: number;
  text: string; context?: string; showDe: boolean; fa: string; player: Player; seq: number | string;
  /** لمس/کلیک روی واژه‌ای که در واژگان نیست؛ wasPlaying = پیش از آن در حال پخش بود */
  onAdd?: (word: string, key: string, wasPlaying: boolean) => void;
  wordClass?: (token: string, index: number, at: number) => string;
  /** شمارهٔ واژهٔ در حال خواندن */
  now?: number;
  /** مدخلِ کتابخانهٔ این واژه (اگر هست) */
  findWord?: (token: string) => Word | null;
  /** لمس/کلیک روی واژهٔ موجود در واژگان: پروفایل باز می‌شود */
  onProfile?: (word: Word, wasPlaying: boolean) => void;
}

export const FsSubtitle: React.FC<FsProps> = ({ text, context, showDe, fa, player, seq, onAdd, findWord, onProfile, wordClass, scale = 1, pos = 0, now = -1 }) => {
  const wrap = useRef<HTMLDivElement>(null);
  // سهمی از فضای خالیِ بالا/پایین، تا زیرنویس در هیچ اندازهٔ صفحه‌ای بیرون نرود
  const place = () => {
    const el = wrap.current;
    if (!el) return;
    el.style.translate = '';
    if (!pos) return;
    const r = el.getBoundingClientRect();
    const bar = el.closest('[role="dialog"]')?.querySelector('[data-fs-bar]');
    const room = pos > 0 ? r.top - 8 : (bar?.getBoundingClientRect().top ?? window.innerHeight) - 4 - r.bottom;
    el.style.translate = `0 ${-(pos / (pos > 0 ? 10 : 4)) * Math.max(0, room)}px`;
  };
  useLayoutEffect(place);
  useEffect(() => { window.addEventListener('resize', place); return () => window.removeEventListener('resize', place); }, [pos]);
  /** ترجمهٔ خط، تا وقتی حباب باز است ثابت می‌ماند */
  const [held, setHeld] = useState<{ fa: string; touch: boolean } | null>(null);
  const line = held ? held.fa : fa;
  return (
    <>
      {/* روی گوشی، لمسِ هر جای دیگرِ تصویر فقط حباب را می‌بندد */}
      {held?.touch && <div aria-hidden className="absolute inset-0 portrait:-inset-y-[20vh] z-10" />}
      <div ref={wrap} className="pointer-events-none absolute inset-x-2 bottom-[10%] portrait:bottom-auto portrait:top-full portrait:mt-3 z-20 flex flex-col items-center gap-1 text-white font-bold" style={{ fontSize: `calc(clamp(0.9rem, 2.2vw + 0.4rem, 2rem) * ${scale})` }}>
        {showDe && (
          <FitLine dir="ltr" noLookup className={`w-full text-center portrait:whitespace-normal ${scale > 1 ? '!whitespace-normal' : ''}`}>
            <span className="pointer-events-auto inline-block rounded-lg px-[0.6em] py-0.5 leading-relaxed" style={GLASS}>
              <PeekWords text={text} context={context} player={player} resetKey={seq} onAdd={onAdd} findWord={findWord} onProfile={onProfile} wordClass={wordClass || readClass(now)}
                onPeek={(open, touch) => setHeld(h => (open ? { fa: h?.fa ?? fa, touch } : null))} />
            </span>
          </FitLine>
        )}
        {line && (
          <FitLine dir="rtl" noLookup className={`w-full text-center portrait:whitespace-normal ${scale > 1 ? '!whitespace-normal' : ''}`}>
            <span className="inline-block rounded-lg px-[0.6em] py-0.5 leading-relaxed" style={GLASS}><FaRead de={text} fa={line} index={held ? -1 : now} /></span>
          </FitLine>
        )}
      </div>
    </>
  );
};
