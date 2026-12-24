/** زیرنویس تمام‌صفحه روی تصویر: یک‌خطی، شیشه‌ای، و ترجمهٔ واژه با موس (کامپیوتر) یا لمس (گوشی) */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getFa, translateOne, useFa } from '../utils/podFa';
import { cleanToken } from './WordLookup';
import { useKnownWords } from '../utils/knownWords';
import { normToken } from '../utils/shadowScore';
import { newWordTest, sentencesWords, useVideoAdded } from '../utils/videoSmart';
import type { Word } from '../types';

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

/** حباب کوچک معنی، بالای واژه؛ از لبهٔ صفحه بیرون نمی‌زند */
const Bubble: React.FC<{ word: string }> = ({ word }) => {
  useFa();
  const [err, setErr] = useState('');
  const ref = useRef<HTMLSpanElement>(null);
  const fa = getFa(word);
  useEffect(() => { translateOne(word).catch((e: any) => setErr(e?.message || 'ترجمه ناموفق بود')); }, [word]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.marginLeft = '0px';
    const r = el.getBoundingClientRect();
    const shift = r.left < 8 ? 8 - r.left : Math.min(0, window.innerWidth - 8 - r.right);
    el.style.marginLeft = `${shift}px`;
  });
  return (
    <span ref={ref} role="tooltip" dir="rtl"
      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-max max-w-[min(16rem,80vw)] whitespace-normal rounded-xl bg-white text-slate-900 px-3 py-1.5 text-sm font-bold leading-6 shadow-lg"
      style={{ textShadow: 'none' }}>
      {fa || err || 'در حال ترجمه…'}
    </span>
  );
};

export interface Player { pause: () => boolean; resume: () => void }

interface FsProps {
  text: string; showDe: boolean; fa: string; player: Player; seq: number;
  /** لمس/کلیک روی واژه‌ای که در واژگان نیست؛ wasPlaying = پیش از آن در حال پخش بود */
  onAdd: (word: string, key: string, wasPlaying: boolean) => void;
  /** مدخلِ کتابخانهٔ این واژه (اگر هست) */
  findWord?: (token: string) => Word | null;
  /** لمس/کلیک روی واژهٔ موجود در واژگان: پروفایل باز می‌شود */
  onProfile?: (word: Word, wasPlaying: boolean) => void;
}

export const FsSubtitle: React.FC<FsProps> = ({ text, showDe, fa, player, seq, onAdd, findWord, onProfile }) => {
  const known = useKnownWords();
  const added = useVideoAdded();
  const isNew = useMemo(() => newWordTest(known), [known]);
  /** اولین بخشِ تازهٔ توکن (مثلاً geht در geht's) */
  const newPart = (word: string) => sentencesWords(word).find(w => { const k = normToken(w); return isNew(k) && !added.has(k); });
  /** line = خطی که واژه‌اش باز است؛ تا بسته‌شدن حباب عوض نمی‌شود */
  const [peek, setPeek] = useState<{ i: number; word: string; line: string; fa: string; touch: boolean } | null>(null);
  const resume = useRef(false);
  const timer = useRef(0);
  const pointer = useRef('mouse');

  const open = (i: number, word: string, touch: boolean) => {
    clearTimeout(timer.current);
    if (player.pause()) resume.current = true;
    setPeek(p => ({ i, word, touch, line: p?.line ?? text, fa: p?.fa ?? fa }));
  };
  const close = () => {
    clearTimeout(timer.current);
    setPeek(null);
    if (resume.current) { resume.current = false; player.resume(); }
  };
  /** پیش از باز کردن پنجره؛ خروجی = آیا در حال پخش بود */
  const handOff = () => {
    clearTimeout(timer.current);
    const wasPlaying = player.pause() || resume.current;
    // ادامهٔ پخش از این پس با پنجرهٔ افزودن است، نه حباب
    resume.current = false;
    setPeek(null);
    return wasPlaying;
  };
  const add = (word: string) => onAdd(word, normToken(word), handOff());
  /** کمی صبر تا رفتن از یک واژه به واژهٔ کناری ویدیو را راه نیندازد */
  const leave = () => { clearTimeout(timer.current); timer.current = window.setTimeout(close, 180); };
  // کاربر خودش پخش/قبل/بعد را زد: حباب بسته شود و پخش دست دکمه بماند
  useEffect(() => { clearTimeout(timer.current); resume.current = false; setPeek(null); }, [seq]);
  // خروج از تمام‌صفحه با حباب باز: پخش ادامه یابد
  useEffect(() => () => { clearTimeout(timer.current); if (resume.current) player.resume(); }, []);

  const shown = peek?.line ?? text;
  let n = 0;
  return (
    <>
      {/* روی گوشی، لمسِ هر جای دیگرِ تصویر حباب را می‌بندد و پخش ادامه می‌یابد */}
      {peek?.touch && <div aria-hidden className="absolute inset-0 portrait:-inset-y-[20vh] z-10" onClick={close} />}
      <div className="pointer-events-none absolute inset-x-2 bottom-[10%] portrait:bottom-auto portrait:top-full portrait:mt-3 z-20 flex flex-col items-center gap-1 text-white font-bold" style={{ fontSize: 'clamp(0.9rem, 2.2vw + 0.4rem, 2rem)' }}>
        {showDe && (
          <FitLine dir="ltr" noLookup className="w-full text-center portrait:whitespace-normal">
            <span className="pointer-events-auto inline-block rounded-lg px-[0.6em] py-0.5 leading-relaxed" style={GLASS}>
              {shown.split(/(\s+)/).map((tok, k) => {
                const word = cleanToken(tok);
                if (word.length < 2 || !/\p{L}/u.test(word)) return <span key={k}>{tok}</span>;
                const i = n++;
                const entry = onProfile ? sentencesWords(word).map(w => findWord?.(w)).find(Boolean) : undefined;
                const fresh = entry ? undefined : newPart(word);
                // خط‌چین فقط زیر خود واژه، نه ویرگول و نقطه
                const [, pre, core, post] = tok.match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u)!;
                return (
                  <span key={k} role="button" tabIndex={0} aria-label={tok}
                    className={`relative inline-block cursor-pointer rounded px-[0.1em] ${peek?.i === i ? 'bg-amber-300 text-slate-900 [text-shadow:none]' : ''}`}
                    onPointerDown={e => { pointer.current = e.pointerType; }}
                    onPointerEnter={e => { if (e.pointerType === 'mouse') open(i, word, false); }}
                    onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}
                    onClick={e => { e.stopPropagation(); if (entry) onProfile!(entry, handOff()); else if (fresh) add(fresh); else if (pointer.current === 'mouse') open(i, word, false); else if (peek?.i === i) close(); else open(i, word, true); }}
                    onKeyDown={e => { if (e.key === 'Enter') { if (entry) onProfile!(entry, handOff()); else if (fresh) add(fresh); else open(i, word, false); } }}
                    onBlur={leave}
                  >{pre}<span data-new={fresh ? '' : undefined} className={fresh ? 'underline decoration-dashed decoration-2 decoration-amber-300 underline-offset-[0.3em]' : undefined}>{core}</span>{post}{peek?.i === i && <Bubble key={word} word={word} />}</span>
                );
              })}
            </span>
          </FitLine>
        )}
        {(peek ? peek.fa : fa) && (
          <FitLine dir="rtl" noLookup className="w-full text-center portrait:whitespace-normal">
            <span className="inline-block rounded-lg px-[0.6em] py-0.5 leading-relaxed" style={GLASS}>{peek ? peek.fa : fa}</span>
          </FitLine>
        )}
      </div>
    </>
  );
};
