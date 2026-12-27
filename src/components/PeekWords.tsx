/** رفتار مشترک ترجمهٔ واژه (تب ویدیو، YouGlish، شدوئینگ):
 *  موس: رفتن روی واژه = معنی؛ کلیک = پروفایل (در واژگان) یا پنجرهٔ افزودن (تازه).
 *  لمس: واژهٔ موجود در واژگان: لمس اول = معنی، لمس دوم = پروفایل؛ واژهٔ تازه = افزودن. */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen } from 'lucide-react';
import { getFa, translateOne, useFa } from '../utils/podFa';
import { cachedSeparable, mayBeSeparable, particlesIn, resolveSeparable, sentenceAt } from '../utils/separable';
import { cleanToken } from './WordLookup';
import { wordPool } from './QuickAddPopup';
import { findVocabWord, matchVocab, type VocabMatch } from '../utils/vocabFind';
import { sensesAt, type Sense } from '../utils/genderHomonyms';
import { useKnownWords } from '../utils/knownWords';
import { normToken } from '../utils/shadowScore';
import { markVideoAdded, newWordTest, sentencesWords, useVideoAdded } from '../utils/videoSmart';
import type { Word } from '../types';

export interface Player { pause: () => boolean; resume: () => void }

/** در کل برنامه فقط یک حباب باز است؛ توقف و ادامهٔ پخش بین خط‌ها مشترک می‌ماند */
let timer = 0;
let active: { owner: symbol; hide: () => void; resume?: () => void } | null = null;

/** مکث پیش از درخواست اینترنتی، تا رد شدن موس از روی خط درخواست نفرستد */
const NET_DELAY = 200;
/** بیشترین تعداد مدخل در یک حباب */
const MAX_ROWS = 3;
/** ضمیر و آرتیکل: معنی‌شان معلوم است؛ نه حباب دارند، نه پنجرهٔ ترجمه */
const OBVIOUS = new Set('ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen der die das den dem des ein eine einen einem einer eines'.split(' '));

const headword = (w: Word) => [w.art, w.de].filter(Boolean).join(' ');

const Bubble: React.FC<{ word: string; context: string; match: VocabMatch; senses: Sense[] | null; touch: boolean; anchor?: HTMLElement }> = ({ word, context, match, senses, touch, anchor }) => {
  useFa();
  const [err, setErr] = useState('');
  const ref = useRef<HTMLSpanElement>(null);
  const maybe = mayBeSeparable(word, context);
  /** undefined = هنوز پرسیده نشده، null = جداشدنی نیست */
  const [sep, setSep] = useState(() => (maybe ? cachedSeparable(word, context) : null));
  const own = match.sure.filter(w => w.fa?.trim());
  // مصدر جداشدنی: اگر در واژه‌هاست معنیِ خود کاربر، وگرنه پاسخ هوش مصنوعی
  const sepOwn = sep
    ? matchVocab(sep.lemma, wordPool.current).sure.filter(w => w.fa?.trim() && w.de.replace(/^sich\s+/i, '').startsWith(sep.lemma))
    : [];
  const asRow = (w: Word) => ({ head: headword(w), fa: w.fa, own: true });
  // واژهٔ دو آرتیکلی: فقط معنیِ سازگار با متن؛ اول معنیِ خود کاربر، وگرنه فهرست داخلی
  const bySense = !sep && senses?.flatMap(x => {
    const mine = own.filter(w => w.art === x.art).map(asRow);
    return mine.length ? mine : [{ head: `${x.art} ${word}`, fa: x.fa, own: false }];
  });
  // فعل جداشدنی: اول مصدرِ کامل، بعد فعل ساده (anrufen، rufen)
  const rows = sep
    ? [...(sepOwn.length ? sepOwn.map(asRow) : [{ head: sep.lemma, fa: sep.fa, own: false }]), ...own.filter(w => !sepOwn.includes(w)).map(asRow)]
    : bySense || own.map(asRow);
  const needGoogle = !sep && !rows.length;
  const fa = sep ? sep.fa : needGoogle ? getFa(word) : '';
  useEffect(() => {
    let on = true;
    const ask = maybe && sep === undefined;
    const tr = needGoogle && !getFa(word);
    if (!ask && !tr) return;
    const id = window.setTimeout(() => {
      if (ask) resolveSeparable(word, context).catch(() => null).then(r => { if (on) setSep(r); });
      if (tr) translateOne(word).catch((e: any) => { if (on) setErr(e?.message || 'ترجمه ناموفق بود'); });
    }, touch ? 0 : NET_DELAY);
    return () => { on = false; clearTimeout(id); };
  }, [word, context]);
  const guess = needGoogle ? match.guess.find(w => w.fa?.trim()) : undefined;
  const long = rows.length > 1 || (rows[0]?.fa || fa).length > 40;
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
      className={`${anchor ? 'fixed left-0 top-0 z-[10000] pointer-events-none' : 'absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30'} w-max max-w-[min(16rem,80vw)] whitespace-normal rounded-xl bg-white text-slate-900 px-3 py-1.5 ${long ? 'text-xs leading-5' : 'text-sm leading-6'} font-bold shadow-lg`}
      style={{ textShadow: 'none' }}>
      {rows.length ? rows.slice(0, MAX_ROWS).map((w, i) => (
        <span key={i} data-own={w.own || undefined} className={`block ${i ? 'mt-1 border-t border-slate-200 pt-1' : ''}`}>
          <span dir="ltr" className="flex items-center justify-center gap-1 text-2xs font-semibold leading-4 text-slate-500">
            {w.own && <BookOpen size={12} strokeWidth={2} aria-label="از واژه‌های من" className="shrink-0" />}
            <bdi className="truncate">{w.head}</bdi>
          </span>
          <span className={`text-center break-words ${long ? 'line-clamp-2' : 'block'}`}>{w.fa}</span>
        </span>
      )) : <span className="text-center line-clamp-3">{fa || err || 'در حال ترجمه…'}</span>}
      {rows.length > MAX_ROWS && <span className="block text-center text-2xs text-slate-500">+ {(rows.length - MAX_ROWS).toLocaleString('fa-IR')} مورد دیگر</span>}
      {guess && (
        <span data-guess className="mt-1 border-t border-slate-200 pt-1 text-2xs font-semibold leading-4 text-slate-500 line-clamp-2">
          شاید: <bdi dir="ltr">{headword(guess)}</bdi>، {guess.fa}
        </span>
      )}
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
  /** art و meaning وقتی از متن معلوم است (das Steuer) */
  onAdd?: (word: string, key: string, wasPlaying: boolean, art?: string, meaning?: string) => void;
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
  let at = 0;
  return (
    <>
      {(peek?.line ?? text).split(/(\s+)/).map((tok, k) => {
        const word = cleanToken(tok);
        const from = at;
        at += tok.length;
        if (word.length < 2 || !/\p{L}/u.test(word)) return <span key={k}>{tok}</span>;
        const i = n++;
        if (OBVIOUS.has(word.toLowerCase())) {
          return <span key={k} data-peek data-no-lookup className={`relative inline-block rounded px-[0.1em] ${wordClass?.(tok, i, k) || ''}`}>{tok}</span>;
        }
        const line = peek?.line ?? text;
        const whole = peek?.context ?? context ?? text;
        const before = whole.slice(0, Math.max(0, whole.indexOf(line)) + from).trimEnd();
        const atStart = !/\p{Lu}/u.test(whole) || !before || /[.!?…:]["“”»«)]*$/.test(before) || /^[„“"«»–—-]/.test(tok);
        const parts = sentencesWords(word);
        // شکستِ خط زیرنویس پایان جمله نیست، وگرنه «ihr ein / Schälchen» پیشوند ein حساب می‌شود
        const flat = whole.replace(/\n/g, ' ');
        const particles = particlesIn(sentenceAt(flat, before.length + 1));
        const matches = parts.map(w => matchVocab(w, wordPool.current, atStart, particles));
        const match = matches.find(m => m.sure.length) || matches.find(m => m.guess.length);
        // کلیک همان مدخلی را باز می‌کند که حباب نشان می‌دهد
        let entry: Word | null | undefined = match?.sure[0] ?? match?.guess[0];
        if (!match) {
          entry = parts.map(find).find(Boolean);
          // تطبیقی که با متن نمی‌خواند (stelle ≠ die Stelle) مدخلِ این واژه نیست
          if (entry && parts.some(w => findVocabWord(w, wordPool.current))) entry = undefined;
        }
        const senses = sensesAt(word, before);
        const sense = senses?.length === 1 ? senses[0] : undefined;
        // آرتیکلِ دیگر = واژهٔ دیگر: das Steuer پروفایلِ die Steuer را باز نمی‌کند
        const otherArt = !!(sense && entry && entry.art !== sense.art);
        if (otherArt) entry = match?.sure.find(w => w.art === sense!.art);
        const shown: VocabMatch = match || { sure: entry ? [entry] : [], guess: [] };
        const fresh = entry ? undefined : otherArt ? word : sentencesWords(word).find(w => { const key = normToken(w); return isNew(key) && !added.has(key); });
        const profile = () => {
          const was = handOff();
          if (onProfile) onProfile(entry!, was); else openWindow('wb-open-word-profile', entry, was, player);
        };
        const add = () => {
          const key = normToken(fresh!), was = handOff();
          if (onAdd) onAdd(fresh!, key, was, ...(sense ? [sense.art, sense.fa] as const : [])); else openWindow('wb-quick-add', { de: fresh, art: sense?.art || '', meaning: sense?.fa, onSaved: () => markVideoAdded([key]) }, was, player);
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
          >{pre}<span data-new={fresh ? '' : undefined} className={fresh ? newClass : undefined}>{core}</span>{post}{peek?.i === i && <Bubble key={word} word={word} context={peek.context} match={shown} senses={senses} touch={peek.touch} anchor={float ? peek.el : undefined} />}</span>
        );
      })}
    </>
  );
};
