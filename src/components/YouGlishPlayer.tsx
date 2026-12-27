/**
 * YouGlishPlayer — پخش کلمه/عبارت/جمله در ویدیوهای واقعی با ویجت رسمی YouGlish.
 * shadow=true: بعد از هر جمله می‌ایستد تا تکرار کنی (+ تمرین با میکروفون).
 */
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { RotateCcw, Mic, Timer, CirclePause, X, ChevronDown, Repeat1, Link2, ArrowUp, ArrowDown } from 'lucide-react';
import { PlayButton, SkipButton } from './Transport';
import { showToast } from '../utils/feedback';
import { ModalBackdrop } from './ModalBackdrop';
import { card, chip, inp, btnPrimary } from './ui';
import { FitLine, FsSubtitle } from './FsSubtitle';
import { get, put } from '../utils/podStudy';
import { PeekWords } from './PeekWords';
import { FaRead, READ_HL, readOn } from '../utils/readWord';
import { wordAt } from '../utils/podWords';
import { ZoomFrame, VideoShowBar } from './ShadowingCropper';
import { noNativeFullscreen } from '../utils/noNativeFullscreen';
import { useVideoFullscreen } from '../utils/useVideoFullscreen';
import { lockScroll, unlockScroll } from './ModalBackdrop';
import { normToken } from '../utils/shadowScore';
import { loadYouGlish, youglishQuery, YG_CONSENT_KEY } from '../utils/youglish';
import { recognizeOnce } from '../utils/pronunciationScore';
import { markTokens, type MarkResult } from '../utils/shadowScore';
import { vocabList } from '../utils/knownWords';
import { matchVocab } from '../utils/vocabFind';
import type { Range } from '../utils/podcasts';
import { translateByEngine, translateTerm } from '../utils/exampleBank';
import { recordPractice } from '../utils/practiceTracker';


const ShadowingTrainer = lazy(() => import('./ShadowingTrainer'));

const hasConsent = () => { try { return localStorage.getItem(YG_CONSENT_KEY) === '1'; } catch { return false; } };
const link = 'underline text-primary';
const STRICT_KEY = 'wb_shadow_strict_v1'; // مشترک با تب Shadowing
/** همان تنظیم تب ویدیو: زیرنویس DE/فا و اندازه، در هر دو جا یکی */
const PREFS = 'wb_video_watch_v1';
const GAPS = [0, 1, 2, 3, 5, 7, 10, 15];
const lsGet = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
/** علامت‌های ٪ و کدگذاری داخل زیرنویس YouGlish را پاک می‌کند (۵۰٪ واقعی می‌ماند) */
const cleanCaption = (raw: string) => raw
  .replace(/%u([0-9A-F]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) // مثل ‎%u20AC → €
  .replace(/(%[0-9A-F]{2})+/gi, m => {
    try { return decodeURIComponent(m); }
    catch { return m.replace(/%(..)/g, (_, h) => String.fromCharCode(parseInt(h, 16))); }
  })
  .replace(/<[^>]*>/g, '')
  .replace(/(?<!\d\s?)[%٪]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
/** [[[…]]] = عبارت جستجوشده (علامت‌گذاری خود YouGlish) */
const plainCaption = (s: string) => s.replace(/\[\[\[|\]\]\]/g, '').replace(/\s+/g, ' ').trim();
/** تکه‌های زیرنویس؛ اندیس‌های فرد هایلایت می‌شوند. اگر علامت نبود، خودِ عبارت جستجو پیدا می‌شود. */
const captionParts = (marked: string, q: string): string[] => {
  if (marked.includes('[[[')) return marked.split(/\[\[\[|\]\]\]/);
  const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return marked.split(new RegExp(`(?<![\\p{L}\\p{N}])(${esc})(?![\\p{L}\\p{N}])`, 'iu'));
};
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const faNum = (n: number) => n.toLocaleString('fa-IR');

export const YouGlishPlayer: React.FC<{ query: string; shadow?: boolean; }> = ({ query }) => {
  const [speed, setSpeed] = useState(1);
  const [practice, setPractice] = useState(false);
  const [ok, setOk] = useState(hasConsent);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [autoStop, setAutoStop] = useState(true);
  const [marked, setMarked] = useState('');
  const caption = plainCaption(marked);
  /* YouGlish زمان واژه‌ها را نمی‌دهد: از زمان سپری‌شدهٔ همین زیرنویس تخمین زده می‌شود */
  const [now, setNow] = useState(-1);
  const elapsed = useRef(0);
  /** نویسه در ثانیه؛ از جمله‌های کامل‌شده تنظیم می‌شود */
  const cps = useRef(14);
  const captionRef = useRef('');
  captionRef.current = caption;
  const restart = () => { elapsed.current = 0; setNow(-1); };
  const [heard, setHeard] = useState<(MarkResult & { heard: string }) | null>(null);
  const [listening, setListening] = useState(false);
  const [micErr, setMicErr] = useState('');
  const [total, setTotal] = useState(0);
  const [num, setNum] = useState(0);
  const [videoId, setVideoId] = useState('');
  const [strict, setStrict] = useState(() => Number(lsGet(STRICT_KEY)) || 75);
  const [prefs, setPrefs] = useState(() => ({ de: true, fa: true, size: 1, fsPos: 0, ...get<object>(PREFS, {}) }));
  // فقط همین کلیدها نوشته می‌شوند تا بقیهٔ تنظیمات تب ویدیو دست نخورد
  const set = (p: Partial<{ de: boolean; fa: boolean; size: number; fsPos: number }>) => { put(PREFS, { ...get<object>(PREFS, {}), ...p }); setPrefs(o => ({ ...o, ...p })); };
  const sizeBy = (d: number) => set({ size: Math.round(Math.min(1.8, Math.max(0.7, prefs.size + d)) * 10) / 10 });
  const [fa, setFa] = useState('');
  const [faErr, setFaErr] = useState('');
  const [faTry, setFaTry] = useState(0);
  const [rateOpen, setRateOpen] = useState(false);
  const [gap, setGap] = useState(0);
  const [gapOpen, setGapOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const gapRef = useRef(0);
  gapRef.current = gap;
  const gapTimer = useRef(0);
  const stopGap = () => { const was = !!gapTimer.current; clearTimeout(gapTimer.current); gapTimer.current = 0; setWaiting(false); return was; };
  useEffect(() => () => clearTimeout(gapTimer.current), []);
  const [shadowLink, setShadowLink] = useState('');
  /** پنجرهٔ انتخاب بازه، پیش از ساخت تمرین */
  const [pick, setPick] = useState<{ url: string; copied: boolean } | null>(null);
  const [whole, setWhole] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [range, setRange] = useState<Range>({ from: 0, to: 0 });
  const video = useRef('');
  const lines = useRef<string[]>([]);
  const [qFa, setQFa] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<any>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { fs, enterFs, exitFs } = useVideoFullscreen(stage);
  useEffect(() => { if (!fs) return; lockScroll(); return unlockScroll; }, [fs]);
  const [videoHidden, setVideoHidden] = useState(false);
  const [sizeTools, setSizeTools] = useState(false);
  /** اندازهٔ طبیعی ویجت؛ کادر زوم آن را با CSS مقیاس می‌دهد */
  const [natural, setNatural] = useState({ width: 320, height: 180 });
  const [loop, setLoop] = useState(false);
  const loopRef = useRef(loop);
  loopRef.current = loop;
  const stopRef = useRef(autoStop);
  stopRef.current = autoStop;
  const q = youglishQuery(query);
  const me = useRef(Symbol('yg'));
  /** معنیِ خودِ کاربر از پروفایل واژه؛ بر هر ترجمهٔ ماشینی مقدم است */
  const ownFa = (() => {
    const norm = (s: string) => youglishQuery(s).toLowerCase();
    const want = q.toLowerCase();
    const list = vocabList().filter(w => w.fa?.trim());
    const hit = list.find(w => [w.de, w.de.replace(/\([^)]*\)/g, ' '), `${w.art || ''} ${w.de}`].some(s => norm(s) === want))
      || (q.includes(' ') ? undefined : matchVocab(q, list).sure[0]);
    return hit?.fa || '';
  })();
  // وقتی پخش‌کنندهٔ لایهٔ بالاتر شروع می‌کند، لایهٔ زیرین متوقف می‌شود
  useEffect(() => {
    const stop = (e: Event) => { if ((e as CustomEvent).detail !== me.current) { stopGap(); widget.current?.pause(); } };
    window.addEventListener('wb:yg-play', stop);
    return () => window.removeEventListener('wb:yg-play', stop);
  }, []);

  useEffect(() => (ok && box.current ? noNativeFullscreen(box.current) : undefined), [ok, q]);

  useEffect(() => {
    if (!ok || !q) return;
    let dead = false;
    setStatus('loading'); setSpeed(1); setTotal(0); setNum(0); setMarked(''); setHeard(null); setMicErr('');
    loadYouGlish().then(YG => {
      if (dead || !box.current) return;
      const host = document.createElement('div');
      host.id = `yg-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
      box.current.innerHTML = '';
      box.current.appendChild(host);
      // روی صفحه‌های پهن ارتفاع ویدیو حداکثر حدود ۳۸٪ پنجره (مثل تب ویدیو)
      const avail = stage.current?.clientWidth || 320;
      const width = Math.round(Math.max(200, window.innerWidth >= 768 ? Math.min(avail, window.innerHeight * 0.38 * 16 / 9) : avail));
      setNatural({ width, height: Math.round(width * 9 / 16) });
      box.current.style.width = `${width}px`;
      widget.current = new YG.Widget(host.id, {
        width,
        components: 8, // فقط زیرنویس (برای رویدادش)؛ سرعت را خودمان داریم
        autoStart: 1,
        captionSize: 12,
        // زیرنویس خود YouGlish فقط برای رویدادش روشن است؛ هم‌رنگ زمینه می‌شود تا دیده نشود
        backgroundColor: '#000000', captionColor: '#000000', markerColor: '#000000', queryColor: '#000000',
        keywordColor: '#000000', textColor: '#000000', linkColor: '#000000',
        events: {
          onFetchDone: (e: any) => { if (!dead) { setTotal(e.totalResult || 0); setStatus(e.totalResult === 0 ? 'empty' : 'ready'); } },
          onVideoChange: (e: any) => { if (!dead) { stopGap(); video.current = String(e?.video || ''); setVideoId(video.current); lines.current = []; setNum(Number(e?.trackNumber) || 0); setMarked(''); setHeard(null); } },
          onCaptionChange: (e: any) => {
            if (dead) return;
            const c = cleanCaption(String(e.caption || ''));
            const plain = plainCaption(c);
            if (plain && !lines.current.includes(plain)) lines.current.push(plain);
            restart();
            setMarked(c);
            setHeard(null);
          },
          onCaptionConsumed: () => {
            if (dead) return;
            const took = elapsed.current / 1000;
            const rate = took > 1 ? captionRef.current.length / took : 0;
            if (rate > 8 && rate < 22) cps.current = cps.current * 0.7 + rate * 0.3;
            const wait = gapRef.current;
            if (wait && (loopRef.current || !stopRef.current)) {
              stopGap();
              widget.current?.pause();
              setWaiting(true);
              gapTimer.current = window.setTimeout(() => {
                stopGap();
                if (loopRef.current) { restart(); widget.current?.replay(); } else widget.current?.play();
              }, wait * 1000);
            } else if (loopRef.current) { restart(); widget.current?.replay(); }
            else if (stopRef.current) widget.current?.pause();
          },
          onPlayerStateChange: (e: any) => { if (!dead) { setPlaying(e.state === 1); if (e.state === 1) window.dispatchEvent(new CustomEvent('wb:yg-play', { detail: me.current })); } },
          onSpeedChange: (e: any) => { if (!dead) setSpeed(Number(e.speed) || 1); },
          onError: () => { if (!dead) setStatus('error'); },
        },
      });
      widget.current.fetch(q, 'german');
    }).catch(() => { if (!dead) setStatus('error'); });
    return () => {
      dead = true;
      stopGap();
      try { widget.current?.close(); } catch { /* ignore */ }
      widget.current = null;
      if (box.current) box.current.innerHTML = '';
    };
  }, [ok, q, retry]);

  // ترجمهٔ خودِ عبارت جستجو
  useEffect(() => {
    setQFa('');
    if (!ok || !q || ownFa) return;
    let dead = false;
    translateTerm(q).then(v => { if (!dead) setQFa(v); }).catch(() => { /* بدون ترجمه */ });
    return () => { dead = true; };
  }, [ok, q, ownFa]);

  // ترجمهٔ فارسی زیرنویس فعلی (فقط وقتی «فا» روشن است؛ طبق موتور ترجمهٔ تنظیمات)
  useEffect(() => {
    setFa(''); setFaErr('');
    if (!prefs.fa || !caption) return;
    let dead = false;
    translateByEngine(caption)
      .then(v => { if (!dead) setFa(v); })
      .catch((e: any) => { if (!dead) setFaErr(e?.message || 'ترجمه انجام نشد.'); });
    return () => { dead = true; };
  }, [caption, prefs.fa, faTry]);

  useEffect(() => {
    if (!playing || !caption || !readOn()) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const t = performance.now();
      elapsed.current += (t - last) * speed;
      last = t;
      setNow(wordAt(caption, (elapsed.current / 1000) * cps.current / caption.length));
    }, 100);
    return () => clearInterval(timer);
  }, [playing, caption, speed]);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  const peekPlayer = {
    pause: () => { const pending = stopGap(); const was = pending || playingRef.current; if (was) { playingRef.current = false; widget.current?.pause(); } return was; },
    resume: () => widget.current?.play(),
  };
  const hits = new Set(captionParts(marked, q).filter((_, i) => i % 2).flatMap(p => p.split(/\s+/)).map(normToken));
  const next = () => { stopGap(); setHeard(null); setMicErr(''); widget.current?.next(); };
  const prev = () => { stopGap(); setHeard(null); setMicErr(''); widget.current?.previous(); };
  const again = () => { stopGap(); setHeard(null); setMicErr(''); restart(); widget.current?.replay(); };
  const togglePlay = () => {
    const pending = stopGap();
    if (playing) widget.current?.pause(); else if (!pending) widget.current?.play();
  };
  // صفحه‌کلید مثل تب ویدیو: فاصله = پخش/توقف، ← → = قبلی/بعدی، R = تکرار همین جمله
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  keys.current = e => {
    const t = e.target as HTMLElement;
    if (status !== 'ready' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || t.closest?.('input,textarea,select,button,a,video,[contenteditable],[role="button"]')) return;
    // فقط بالاترین پنجره به کلیدها جواب می‌دهد
    const top = Array.from(document.querySelectorAll('[role="dialog"]')).filter(d => !d.closest('.hidden')).pop();
    if (!stage.current || stage.current.closest('.hidden') || (top && top !== stage.current && !top.contains(stage.current))) return;
    const run = e.code === 'Space' ? togglePlay : e.code === 'ArrowLeft' ? prev : e.code === 'ArrowRight' ? next : e.code === 'KeyR' ? again : null;
    if (run) { e.preventDefault(); run(); }
  };

  const copyLink = async (url: string) => {
    stopGap();
    widget.current?.pause();
    let copied = true;
    try { await navigator.clipboard.writeText(url); } catch { copied = false; }
    setWhole(true); setFrom(''); setTo('');
    setPick({ url, copied });
  };

  const startShadow = () => {
    const num = (v: string) => Math.max(0, Number(v.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٫,]/, '.')) || 0);
    const r = whole ? { from: 0, to: 0 } : { from: num(from), to: num(to) };
    if (!whole && ((!r.from && !r.to) || (r.to && r.to <= r.from))) { showToast('بازه درست نیست؛ «تا» باید بعد از «از» باشد', true); return; }
    setRange(r); setShadowLink(pick!.url); setPick(null);
  };

  const speakBack = async () => {
    if (listening || !caption) return;
    stopGap();
    widget.current?.pause();
    setListening(true); setMicErr(''); setHeard(null);
    try {
      const text = await recognizeOnce({ lang: 'de-DE', maxSec: 14 });
      setHeard({ ...markTokens(caption, text), heard: text });
      recordPractice(1);
    } catch (e: any) { setMicErr(e?.message || 'تشخیص گفتار انجام نشد'); }
    finally { setListening(false); }
  };

  const accept = () => { try { localStorage.setItem(YG_CONSENT_KEY, '1'); } catch { /* ignore */ } setOk(true); };

  const legal = (
    <p className="text-[8px] text-muted leading-3 text-center">
      <a className={link} href="https://youglish.com" target="_blank" rel="noreferrer">Powered by YouGlish.com</a>
      {' | '}<a className={link} href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">شرایط YouTube</a>
      {' | '}<a className={link} href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">حریم خصوصی Google</a>
    </p>
  );

  if (!q) return null;
  if (!ok) {
    return (
      <div className={`${card} space-y-3 text-right`} dir="rtl">
        <p className="text-sm leading-7">ویدیوها از YouGlish و YouTube پخش می‌شوند. این سرویس‌ها روی دستگاه تو کوکی ذخیره می‌کنند و به داده دسترسی دارند.</p>
        <button type="button" onClick={accept} className={`${btnPrimary} w-full`}>موافقم، پخش کن</button>
        {legal}
      </div>
    );
  }

  /** همان دکمه‌های گرد تب ویدیو */
  const round = 'w-8 h-8 min-[430px]:w-10 min-[430px]:h-10 shrink-0 rounded-full border border-line bg-card flex items-center justify-center text-ink disabled:opacity-30';
  const on = '!border-primary !text-primary bg-primary-soft';
  const group = 'flex items-center gap-0.5 min-[430px]:gap-1';
  const pop = `absolute ${fs ? 'bottom-full mb-2' : 'top-full mt-2'} z-30 rounded-2xl border border-line bg-card text-ink p-2 shadow-xl`;
  const toggle = (active: boolean, label: string, click: () => void, body: React.ReactNode) => (
    <button data-no-ico type="button" aria-pressed={active} aria-label={label} title={label} onClick={click} className={`${round} text-2xs font-bold ${active ? on : 'opacity-60'}`}>{body}</button>
  );
  const ready = status === 'ready';
  const source = /^[\w-]{11}$/.test(videoId) ? { url: `https://youtu.be/${videoId}` } : undefined;
  const moveSubs = (d: number) => set({ fsPos: Math.min(10, Math.max(-4, prefs.fsPos + d)) });
  // واژهٔ جستجوشده آبی می‌ماند تا با خردلیِ دنبال‌کردن قاطی نشود (وقتی خوانده می‌شود، دورش خردلی)
  const hitClass = (w: string, _i: number, k: number) => {
    const reading = k === now * 2;
    if (!hits.has(normToken(w))) return reading ? READ_HL : '';
    return `bg-sky-600 !text-white font-extrabold [text-shadow:none] ${reading ? 'ring-[3px] ring-amber-300' : ''}`;
  };
  // همان چیدمان تب ویدیو: جای پهن، همه در یک خط
  const wide = fs
    ? { play: '@min-[43rem]:col-start-3 @min-[43rem]:row-start-1 @min-[43rem]:flex @min-[43rem]:justify-self-start @min-[43rem]:gap-1', subs: '@min-[43rem]:col-span-1 @min-[43rem]:col-start-1 @min-[43rem]:row-start-1 @min-[43rem]:justify-self-end' }
    : { play: '@min-[32rem]:col-start-3 @min-[32rem]:row-start-1 @min-[32rem]:flex @min-[32rem]:justify-self-start @min-[32rem]:gap-1', subs: '@min-[32rem]:col-span-1 @min-[32rem]:col-start-1 @min-[32rem]:row-start-1 @min-[32rem]:justify-self-end' };
  const passed = !!heard && heard.score >= strict;
  const act = 'rounded-xl py-3 px-1 text-2xs font-bold border flex items-center justify-center gap-1 disabled:opacity-40';
  const controls = (
    <div className="@container w-full">
      <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-x-1 gap-y-1 min-[430px]:gap-x-2" dir="ltr">
        <div className={`contents ${wide.play}`}>
        <div className={`${group} col-start-1 row-start-1 justify-self-end`}>
          <button data-no-ico type="button" disabled={!ready} aria-label={`سرعت پخش ${speed}`} aria-expanded={rateOpen} onClick={() => setRateOpen(o => !o)} className={`${round} text-2xs font-bold ${rateOpen ? on : ''}`}>{speed}×</button>
          {rateOpen && (
            <>
              <div aria-hidden className="fixed inset-0 z-20" onClick={() => setRateOpen(false)} />
              <div role="group" aria-label="سرعت پخش" className={`${pop} left-0 w-56 grid grid-cols-4 gap-1`}>
                {SPEEDS.map(r => <button data-no-ico key={r} type="button" aria-pressed={speed === r} onClick={() => { setSpeed(r); widget.current?.setSpeed(r); setRateOpen(false); }} className={`${chip(speed === r)} !px-0`}>{r}</button>)}
              </div>
            </>
          )}
          <button data-no-ico type="button" disabled={!ready} aria-pressed={loop} title="تکرار پشت‌سرهم جمله" aria-label="تکرار پشت‌سرهم جمله"
            className={`${round} ${loop ? on : ''}`} onClick={() => { stopGap(); setLoop(!loop); if (!loop) { restart(); widget.current?.replay(); } }}><Repeat1 size={18} /></button>
        </div>
        <div className={`${group} col-start-3 row-start-1 justify-self-start`}>
          {toggle(gap > 0, 'مکث بین جمله‌ها', () => setGapOpen(o => !o), gap > 0 ? `${gap}s` : <Timer size={17} />)}
          {gapOpen && (
            <>
              <div aria-hidden className="fixed inset-0 z-20" onClick={() => setGapOpen(false)} />
              <div role="group" aria-label="مکث بین جمله‌ها" dir="rtl" className={`${pop} right-0 w-60 space-y-1`}>
                <p className="text-2xs font-bold text-center">مکث پیش از جملهٔ بعد (ثانیه)</p>
                <div className="grid grid-cols-4 gap-1">
                  {GAPS.map(g => <button data-no-ico key={g} type="button" aria-pressed={gap === g} onClick={() => { stopGap(); setGap(g); if (g) setAutoStop(false); setGapOpen(false); }} className={`${chip(gap === g)} !px-0`}>{g || 'بدون'}</button>)}
                </div>
              </div>
            </>
          )}
          {toggle(autoStop, 'توقف بعد از هر جمله', () => { stopGap(); setAutoStop(v => !v); }, <CirclePause size={17} />)}
        </div>
      </div>
        <div className={`${group} col-start-2 row-start-1`}>
          <SkipButton dir="prev" className={fs ? '!text-white' : ''} aria-label="ویدیوی قبلی" disabled={!ready} onClick={prev} />
          <PlayButton playing={playing || waiting} disabled={!ready} onClick={togglePlay} />
          <SkipButton dir="next" className={fs ? '!text-white' : ''} aria-label="ویدیوی بعدی" disabled={!ready} onClick={next} />
        </div>
        <div className={`${group} col-span-3 row-start-2 justify-self-center ${wide.subs}`}>
          {toggle(prefs.de, 'زیرنویس آلمانی', () => set({ de: !prefs.de }), 'DE')}
          {toggle(prefs.fa, 'زیرنویس فارسی', () => set({ fa: !prefs.fa }), 'فا')}
          <button data-no-ico type="button" aria-label="کوچک‌کردن زیرنویس" onClick={() => sizeBy(-0.1)} disabled={prefs.size <= 0.7} className={`${round} text-2xs font-bold`}>A−</button>
          <button data-no-ico type="button" aria-label="بزرگ‌کردن زیرنویس" onClick={() => sizeBy(0.1)} disabled={prefs.size >= 1.8} className={`${round} text-sm font-bold`}>A+</button>
          {fs && <>
            <button data-no-ico type="button" aria-label="بردن زیرنویس به بالا" title="زیرنویس بالاتر" onClick={() => moveSubs(1)} disabled={prefs.fsPos >= 10 || !(prefs.de || prefs.fa)} className={round}><ArrowUp size={17} /></button>
            <button data-no-ico type="button" aria-label="بردن زیرنویس به پایین" title="زیرنویس پایین‌تر" onClick={() => moveSubs(-1)} disabled={prefs.fsPos <= -4 || !(prefs.de || prefs.fa)} className={round}><ArrowDown size={17} /></button>
          </>}
          {fs && <button data-no-ico type="button" onClick={() => void speakBack()} disabled={!ready || !caption || listening} title="تکرار با میکروفون" aria-label="تکرار با میکروفون"
            className={`${round} !text-rose-600 ${listening ? 'animate-pulse' : ''}`}><Mic size={17} /></button>}
        </div>
      </div>
    </div>
  );
  return (
    <div className="space-y-2 text-right" dir="rtl">
      {/* جای ویجت در درخت ثابت است تا تمام‌صفحه/پنهان‌کردن پخش را از نو نسازد */}
      <div ref={stage} role={fs ? 'dialog' : undefined} aria-modal={fs || undefined} aria-label={fs ? 'پخش تمام‌صفحه' : undefined}
        style={fs ? { padding: 'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)' } : undefined}
        className={fs ? 'fixed inset-0 z-[60] !m-0 flex flex-col bg-black' : 'space-y-2'}>
      <div className={fs ? 'flex-1 min-h-0 flex items-center justify-center [container-type:size]' : videoHidden ? 'h-0 overflow-hidden invisible !m-0' : ''}>
        <div className={fs ? 'relative w-full' : 'relative mx-auto rounded-2xl overflow-hidden shadow-sm bg-black'} style={fs ? { width: 'min(100cqw, 100cqh * 16 / 9)', height: 'min(100cqh, 100cqw * 9 / 16)' } : { maxWidth: natural.width }}>
          {!fs && ready && source && (
            <button data-no-ico type="button" aria-label="کپی لینک ویدیو" title="کپی لینک ویدیو" onClick={() => void copyLink(source.url)}
              className="absolute top-1.5 left-1.5 z-20 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center"><Link2 size={16} /></button>
          )}
          <ZoomFrame natural={natural} fill={fs} tools={sizeTools} actions={ready ? { onFs: enterFs, onHide: () => setVideoHidden(true), onTools: () => setSizeTools(v => !v), source } : undefined} initialHeight={null} nativeControls>
            <div ref={box} dir="ltr" className="min-h-[180px]" />
          </ZoomFrame>
          {fs && caption && (prefs.de || prefs.fa) && (
            <FsSubtitle pos={prefs.fsPos} scale={prefs.size} text={caption} showDe={prefs.de} fa={prefs.fa ? fa || (faErr ? 'ترجمه در دسترس نیست' : '') : ''} player={peekPlayer} seq={`${num}|${caption}`} wordClass={hitClass} now={now} />
          )}
        </div>
      </div>
      {fs ? (
        <div data-fs-bar className="shrink-0 p-1.5">
          {controls}
          {heard && <p className="text-xs font-bold text-center text-white">{passed ? '✓ عالی' : '✕ دوباره امتحان کن'} · {faNum(heard.score)}٪</p>}
          {micErr && <p className="text-xs text-danger text-center">{micErr}</p>}
          {legal}
        </div>
      ) : (
        <>
          {ready && videoHidden && <VideoShowBar onShow={() => setVideoHidden(false)} onFs={enterFs} source={source} />}
          {controls}
        </>
      )}
      {fs && (
        <button data-no-ico type="button" data-back aria-label="بستن تمام‌صفحه" onClick={exitFs} className="absolute right-2 z-20 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" style={{ top: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}><X size={22} /></button>
      )}
      </div>
      {!fs && (
        <div dir="ltr" className="flex items-baseline justify-between gap-3 px-1">
          <p className="min-w-0 text-left">
            <span lang="de" className="text-lg font-extrabold [overflow-wrap:anywhere]">{q}</span>
            {ready && total > 0 && <span className="ml-2 text-2xs text-muted tabular-nums">{num ? `${num} / ${total}` : total}</span>}
          </p>
          <p dir="rtl" className="min-w-0 text-right text-base font-bold text-primary">{ownFa || qFa}</p>
        </div>
      )}
      {status === 'loading' && <p className="text-xs text-muted text-center py-2">در حال جستجوی «<bdi>{q}</bdi>»…</p>}
      {status === 'empty' && <p className={`${card} text-sm`}>این عبارت در YouGlish نبود: «<bdi>{q}</bdi>». عبارت کوتاه‌تری را در کادر بالا جستجو کن.</p>}
      {status === 'error' && (
        <div className={`${card} text-sm space-y-2`}>
          <p>پخش YouGlish بارگذاری نشد. اینترنت را بررسی کن.</p>
          <button type="button" onClick={() => setRetry(n => n + 1)} className={btnPrimary}>دوباره امتحان کن</button>
        </div>
      )}
      <div className={!fs && ready ? 'rounded-xl border border-line bg-card' : 'contents'}>
      {ready && (prefs.de || prefs.fa) && (
        <div style={{ zoom: prefs.size }} className="p-3 min-h-[5rem] space-y-1">
          {prefs.de && (
            <FitLine dir="ltr" noLookup className={`text-center text-lg font-bold leading-8 ${prefs.size > 1 ? '!whitespace-normal' : ''}`}>
              {caption ? <span lang="de"><PeekWords text={caption} float player={peekPlayer} resetKey={`${num}|${caption}`}
                wordClass={hitClass} /></span> : '…'}
            </FitLine>
          )}
          {prefs.fa && caption && (
            <FitLine dir="rtl" noLookup className={`text-center text-sm text-muted leading-7 ${prefs.size > 1 ? '!whitespace-normal' : ''}`}>
              {fa ? <FaRead de={caption} fa={fa} index={now} /> : (faErr ? <button data-no-ico type="button" onClick={() => setFaTry(n => n + 1)} className="text-danger font-bold">{faErr} دوباره امتحان کن</button> : '…')}
            </FitLine>
          )}
        </div>
      )}
      </div>
      <div className="grid grid-cols-2 gap-2" dir="rtl">
        <button data-no-ico type="button" aria-expanded={practice} onClick={() => setPractice(v => !v)} className="w-full flex items-center gap-2 p-2 rounded-2xl border border-line bg-card text-right disabled:opacity-40">
          <span className="w-9 h-9 shrink-0 flex items-center justify-center rounded-xl bg-primary-soft text-primary"><Mic size={18} /></span>
          <span className="flex-1 text-xs font-bold">تمرین تلفظ</span>
          <ChevronDown size={16} className={`text-muted ${practice ? 'rotate-180' : ''}`} />
        </button>
        <button data-no-ico type="button" disabled={!ready || !source} onClick={() => source && void copyLink(source.url)} className="w-full flex items-center gap-2 p-2 rounded-2xl border border-line bg-card text-right disabled:opacity-40">
          <span className="w-9 h-9 shrink-0 flex items-center justify-center rounded-xl bg-primary-soft text-primary"><Link2 size={18} /></span>
          <span className="flex-1 text-xs font-bold">ساخت تمرین شدوئینگ</span>
        </button>
      </div>
      {pick && (
        <ModalBackdrop onClose={() => setPick(null)} role="presentation" className="flex items-center justify-center p-4 bg-black/50">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-page text-ink p-4 space-y-3" dir="rtl">
            <h3 className="font-extrabold text-sm">بازهٔ تمرین از این ویدیو</h3>
            <p className="text-2xs text-muted break-all">{pick.copied ? 'لینک کپی شد ✓' : <bdi dir="ltr">{pick.url}</bdi>}</p>
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={whole} onChange={e => setWhole(e.target.checked)} /> کل این ویدیو</label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-2xs">از دقیقه<input dir="ltr" inputMode="decimal" disabled={whole} value={from} onChange={e => setFrom(e.target.value)} placeholder="0" className={`${inp} w-full disabled:opacity-40`} /></label>
              <label className="text-2xs">تا دقیقه<input dir="ltr" inputMode="decimal" disabled={whole} value={to} onChange={e => setTo(e.target.value)} placeholder="آخر" className={`${inp} w-full disabled:opacity-40`} /></label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={startShadow} className={btnPrimary}>ساخت تمرین</button>
              <button type="button" onClick={() => setPick(null)} className="rounded-xl border border-line text-sm font-bold">انصراف</button>
            </div>
          </div>
        </ModalBackdrop>
      )}
      <div className={!practice ? 'hidden' : 'space-y-2'}>
        <button type="button" onClick={() => void speakBack()} disabled={!ready || !caption || listening}
          className={`w-full h-12 rounded-xl bg-rose-600 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40 ${listening ? 'animate-pulse' : ''}`}><Mic size={18} /> تکرار با میکروفون</button>
      {listening && <p className="text-2xs text-muted text-center">در حال گوش دادن…</p>}
      {micErr && <p className="text-xs text-danger text-center">{micErr}</p>}
      {heard && (
        <div className={`${card} space-y-1 text-center`}>
          <div className="text-xs font-bold">{passed ? '✓ عالی' : '✕ دوباره امتحان کن'}</div>
          <div className="text-2xs text-muted">میزان تطابق: <b className={passed ? 'text-emerald-600' : 'text-rose-500'}>{faNum(heard.score)}٪</b> · نیاز: {faNum(strict)}٪</div>
          <div dir="ltr" className="text-2xs text-subtle">{heard.heard}</div>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={again} disabled={!ready} className={`${act} bg-card border-line text-ink`}><RotateCcw size={13} /> تلاش دوباره</button>
        <button type="button" onClick={next} disabled={!ready} className={`${act} bg-danger-soft text-danger border-red-200 dark:border-red-900`}>نتونستم بگم، بعدی</button>
        <button type="button" onClick={next} disabled={!ready} className={`${act} bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900`}>یاد گرفتم، بعدی</button>
      </div>
      <div className={`${card} space-y-1`}>
        <div className="flex items-center justify-between text-xs font-bold"><span>سخت‌گیری تشخیص تلفظ</span><span className="text-primary" dir="ltr">{faNum(strict)}٪</span></div>
        <input type="range" min={50} max={100} step={5} value={strict} dir="ltr" aria-label="سخت‌گیری تشخیص تلفظ" className="w-full accent-[var(--color-primary,#7c3aed)]"
          onChange={e => { const v = Number(e.target.value); setStrict(v); lsSet(STRICT_KEY, String(v)); }} />
        <div className="flex justify-between text-2xs text-subtle"><span>آسان</span><span>سخت</span></div>
      </div>
      </div>
      {shadowLink && (
        <ModalBackdrop onClose={() => setShadowLink('')} closeOnBackdrop={false} role="presentation" className="overflow-y-auto bg-page text-ink">
          <div className="max-w-none mx-auto p-3 pb-24 space-y-3" role="dialog" aria-modal="true">
            <Suspense fallback={<p className="text-xs text-muted text-center">در حال بارگذاری…</p>}>
              <ShadowingTrainer initialLink={shadowLink} initialRange={range} onClose={() => setShadowLink('')} />
            </Suspense>
          </div>
        </ModalBackdrop>
      )}
      {legal}
    </div>
  );
};

export const YouGlishModal: React.FC<{ query: string; onClose: () => void }> = ({ query, onClose }) => {
  const [text, setText] = useState(() => youglishQuery(query));
  const [q, setQ] = useState(text);
  return (
  <ModalBackdrop onClose={onClose} closeOnBackdrop={false} role="presentation" className="overflow-y-auto bg-page text-ink">
    <div className="max-w-none mx-auto p-3 pb-24 space-y-3" role="dialog" aria-modal="true" aria-label="YouGlish">
      <div className="flex items-center justify-between gap-2" dir="rtl">
        <h3 className="font-extrabold text-base">در ویدیو بشنو</h3>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} aria-label="بستن" className="w-10 h-10 rounded-xl border border-line text-red-500 text-lg">✕</button>
        </div>
      </div>
      <form className="flex gap-2" dir="ltr" onSubmit={e => { e.preventDefault(); if (youglishQuery(text)) setQ(text); }}>
        <input dir="ltr" value={text} onChange={e => setText(e.target.value)} aria-label="عبارت جستجو" enterKeyHint="search" className={`${inp} flex-1 min-w-0 text-left`} />
        <button type="submit" disabled={!text.trim()} className={btnPrimary}>جستجو</button>
      </form>
      <YouGlishPlayer query={q} />
    </div>
  </ModalBackdrop>
  );
};