/** رفتار مشترک ترجمهٔ واژه (تب ویدیو، YouGlish، شدوئینگ):
 *  موس: رفتن روی واژه = معنی؛ کلیک = پروفایل (در واژگان) یا پنجرهٔ افزودن (تازه).
 *  لمس: واژهٔ موجود در واژگان: لمس اول = معنی، لمس دوم = پروفایل؛ واژهٔ تازه = افزودن. */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getFa, translateOne, useFa } from '../utils/podFa';
import { cachedSeparable, mayBeSeparable, resolveSeparable } from '../utils/separable';
import { cleanToken } from './WordLookup';
import { wordPool } from './QuickAddPopup';
import { findVocabWord } from '../utils/vocabFind';
import { useKnownWords } from '../utils/knownWords';
import { normToken } from '../utils/shadowScore';
import { markVideoAdded, newWordTest, sentencesWords, useVideoAdded } from '../utils/videoSmart';
import type { Word } from '../types';

export interface Player { pause: () => boolean; resume: () => void }

/** در کل برنامه فقط یک حباب باز است؛ توقف و ادامهٔ پخش بین خط‌ها مشترک می‌ماند */
let timer = 0;
let active: { owner: symbol; hide: () => void; resume?: () => void } | null = null;

const Bubble: React.FC<{ word: string; context: string; anchor?: HTMLElement }> = ({ word, context, anchor }) => {
  useFa();
  const [err, setErr] = useState('');
  const ref = useRef<HTMLSpanElement>(null);
  const maybe = mayBeSeparable(word, context);
  const [sep, setSep] = useState(() => (maybe ? cachedSeparable(word, context) : null));
  const fa = sep ? sep.fa : sep === null ? getFa(word) : '';
  useEffect(() => {
    let on = true;
    const fail = (e: any) => { if (on) setErr(e?.message || 'ترجمه ناموفق بود'); };
    (maybe ? resolveSeparable(word, context).catch(() => null) : Promise.resolve(null))
      .then(r => { if (on) setSep(r); if (!r) return translateOne(word); })
      .catch(fail);
    return () => { on = false; };
  }, [word, context]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (anchor) {
      const a = anchor.getBoundingClientRect(), h = el.offsetHeight, w = el.offsetWidth;
      el.style.left = `${Math.max(8, Math.min(window.innerWidth - 8 - w, a.left + a.width / 2 - w / 2))}px`;
      el.style.top = `${a.top - h - 8 < 8 ? a.bottom + 8 : a.top - h - 8}px`;
      return;
    }
    el.style.marginLeft = '0px';
    const r = el.getBoundingClientRect();
    el.style.marginLeft = `${r.left < 8 ? 8 - r.left : Math.min(0, window.innerWidth - 8 - r.right)}px`;
  });
  const node = (
    <span ref={ref} role="tooltip" dir="rtl" data-no-lookup
      className={`${anchor ? 'fixed left-0 top-0 z-[950] pointer-events-none' : 'absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30'} w-max max-w-[min(16rem,80vw)] whitespace-normal rounded-xl bg-white text-slate-900 px-3 py-1.5 text-sm font-bold leading-6 shadow-lg`}
      style={{ textShadow: 'none' }}>
      {sep && <bdi dir="ltr" className="block text-center">{sep.lemma}</bdi>}
      {fa || err || 'در حال ترجمه…'}
    </span>
  );
  return anchor ? createPortal(node, document.fullscreenElement || document.body) : node;
};

interface Props {
  text: string;
  /** جملهٔ کامل، اگر text فقط تکه‌ای از آن است (برای فعل‌های جداشدنی) */
  context?: string;
  player?: Player;
  /** تغییرِ آن (دکمهٔ پخش/قبل/بعد) حباب را می‌بندد */
  resetKey?: unknown;
  /** حباب شناور بیرون از کادر، تا در فهرست‌های اسکرولی بریده نشود */
  float?: boolean;
  /** at = جای توکن در متن (با فاصله‌ها) */
  wordClass?: (token: string, index: number, at: number) => string;
  /** سبک خط زیر واژهٔ تازه */
  newClass?: string;
  onAdd?: (word: string, key: string, wasPlaying: boolean) => void;
  findWord?: (token: string) => Word | null;
  onProfile?: (word: Word, wasPlaying: boolean) => void;
  onPeek?: (open: boolean, touch: boolean) => void;
}

/** پنجره را باز می‌کند و اگر در حال پخش بود، پس از بسته‌شدنش ادامه می‌دهد */
function openWindow(event: string, detail: unknown, wasPlaying: boolean, player?: Player) {
  const dialogs = () => Array.from(document.querySelectorAll('[role="dialog"]')).filter(d => !d.closest('.hidden'));
  const before = new Set(dialogs());
  window.dispatchEvent(new CustomEvent(event, { detail }));
  if (!wasPlaying || !player) return;
  let seen = false, ticks = 0;
  const id = window.setInterval(() => {
    const open = dialogs().some(d => !before.has(d));
    seen = seen || open;
    if (open || (!seen && ++ticks < 10)) return;
    clearInterval(id);
    player.resume();
  }, 300);
}

export const PeekWords: React.FC<Props> = ({ text, context, player, resetKey, float, wordClass, newClass = 'underline decoration-dashed decoration-2 decoration-amber-400 underline-offset-[0.3em]', onAdd, findWord, onProfile, onPeek }) => {
  const known = useKnownWords();
  const added = useVideoAdded();
  const isNew = useMemo(() => newWordTest(known), [known]);
  const find = findWord || ((t: string) => findVocabWord(t, wordPool.current));
  const me = useRef(Symbol('peek')).current;
  /** line = خطی که واژه‌اش باز است؛ تا بسته‌شدن حباب عوض نمی‌شود */
  const [peek, setPeek] = useState<{ i: number; word: string; line: string; context: string; touch: boolean; el: HTMLElement } | null>(null);
  const pointer = useRef('mouse');
  const live = useRef({ onPeek, player });
  live.current = { onPeek, player };
  const hide = () => { setPeek(null); live.current.onPeek?.(false, false); };

  const open = (i: number, word: string, el: HTMLElement, touch: boolean) => {
    clearTimeout(timer);
    let resume = active?.resume;
    if (active && active.owner !== me) active.hide();
    const p = live.current.player;
    if (p?.pause()) resume = () => p.resume();
    active = { owner: me, hide, resume };
    setPeek(s => ({ i, word, el, touch, line: s?.line ?? text, context: s?.context ?? context ?? text }));
    onPeek?.(true, touch);
  };
  /** بستن؛ خروجی = آیا حباب پخش را متوقف کرده بود */
  const release = (resume: boolean) => {
    clearTimeout(timer);
    const had = active?.owner === me ? active.resume : undefined;
    if (active?.owner === me) active = null;
    hide();
    if (resume) had?.();
    return !!had;
  };
  const leave = () => { clearTimeout(timer); timer = window.setTimeout(() => release(true), 180); };
  const handOff = () => { const had = release(false); return !!live.current.player?.pause() || had; };

  useEffect(() => { if (active?.owner === me) release(false); }, [resetKey]);
  useEffect(() => () => { if (active?.owner === me) { clearTimeout(timer); const r = active.resume; active = null; r?.(); } }, []);
  // لمس بیرون از حباب یا اسکرول: بسته شود
  useEffect(() => {
    if (!peek) return;
    const out = (e: Event) => { if (!(e.target as HTMLElement).closest?.('[data-peek]')) release(true); };
    const scroll = () => { if (float) release(true); };
    document.addEventListener('click', out);
    window.addEventListener('scroll', scroll, true);
    return () => { document.removeEventListener('click', out); window.removeEventListener('scroll', scroll, true); };
  }, [peek, float]);

  let n = 0;
  return (
    <>
      {(peek?.line ?? text).split(/(\s+)/).map((tok, k) => {
        const word = cleanToken(tok);
        if (word.length < 2 || !/\p{L}/u.test(word)) return <span key={k}>{tok}</span>;
        const i = n++;
        const entry = sentencesWords(word).map(find).find(Boolean);
        const fresh = entry ? undefined : sentencesWords(word).find(w => { const key = normToken(w); return isNew(key) && !added.has(key); });
        const profile = () => {
          const was = handOff();
          if (onProfile) onProfile(entry!, was); else openWindow('wb-open-word-profile', entry, was, player);
        };
        const add = () => {
          const key = normToken(fresh!), was = handOff();
          if (onAdd) onAdd(fresh!, key, was); else openWindow('wb-quick-add', { de: fresh, art: '', onSaved: () => markVideoAdded([key]) }, was, player);
        };
        /** پروفایل یا افزودن برای مصدر فعل جداشدنی (بدون مصدر = همان واژه) */
        const go = (lemma?: string) => {
          if (!lemma) return entry ? profile() : fresh ? add() : undefined;
          const found = find(lemma), was = handOff();
          const exact = found && found.de.replace(/^sich\s+/i, '').startsWith(lemma) ? found : null;
          if (exact) { if (onProfile) onProfile(exact, was); else openWindow('wb-open-word-profile', exact, was, player); }
          else if (onAdd) onAdd(lemma, normToken(lemma), was);
          else openWindow('wb-quick-add', { de: lemma, art: '', onSaved: () => markVideoAdded([normToken(lemma)]) }, was, player);
        };
        const sentence = peek?.context ?? context ?? text;
        const act = (el: HTMLElement, touch: boolean) => {
          const shown = peek?.i === i;
          if (mayBeSeparable(word, sentence)) {
            const sep = cachedSeparable(word, sentence);
            // لمس: اول حباب با مصدر کامل، لمس دوم پروفایل/افزودن. موس: صبر تا پاسخ
            if (touch && (!shown || sep === undefined)) return open(i, word, el, true);
            if (sep === undefined) {
              open(i, word, el, false);
              resolveSeparable(word, sentence).catch(() => null).then(r => {
                if (active?.owner === me) go(r?.lemma);
              });
              return;
            }
            if (sep) return go(sep.lemma);
          }
          if (entry) { if (!touch || shown) profile(); else open(i, word, el, true); }
          else if (fresh) add();
          else if (touch && shown) release(true);
          else open(i, word, el, touch);
        };
        // خط‌چین فقط زیر خود واژه، نه ویرگول و نقطه
        const [, pre, core, post] = tok.match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u)!;
        return (
          <span key={k} data-peek role="button" tabIndex={0} aria-label={tok}
            className={`relative inline-block cursor-pointer rounded px-[0.1em] ${wordClass?.(tok, i, k) || ''} ${peek?.i === i ? '!bg-amber-300 !text-slate-900 [text-shadow:none]' : ''}`}
            onPointerDown={e => { pointer.current = e.pointerType; }}
            onPointerEnter={e => { if (e.pointerType === 'mouse') open(i, word, e.currentTarget, false); }}
            onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}
            onClick={e => { e.stopPropagation(); act(e.currentTarget, pointer.current !== 'mouse'); }}
            onKeyDown={e => { if (e.key === 'Enter') act(e.currentTarget, false); }}
            onBlur={() => { if (pointer.current === 'mouse') leave(); }}
          >{pre}<span data-new={fresh ? '' : undefined} className={fresh ? newClass : undefined}>{core}</span>{post}{peek?.i === i && <Bubble key={word} word={word} context={peek.context} anchor={float ? peek.el : undefined} />}</span>
        );
      })}
    </>
  );
};
