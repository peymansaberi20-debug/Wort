/** صفحهٔ تماشا: پخش ویدیو + زیرنویس آلمانی/فارسی، حرکت جمله‌به‌جمله و ساخت تمرین از یک بازه */
import { BackButton } from './BackIcon';
import { cueContext } from '../utils/separable';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Captions, ChevronDown, CirclePause, ChevronUp, Mic, Pause, Play, Repeat1, SkipBack, SkipForward, Star, Timer, X } from 'lucide-react';
import { PlayButton, SkipButton } from './Transport';
import { ZoomFrame, VideoShowBar } from './ShadowingCropper';
import { lockScroll, unlockScroll } from './ModalBackdrop';
import { useVideoFullscreen } from '../utils/useVideoFullscreen';
import { loadYouTubeApi, htmlDriver, youTubeDriver, ytErrorMessage, type MediaDriver } from '../utils/shadowDriver';
import { EXTRAS_EVENT } from '../utils/extrasStore';
import { loadLib, patch, toggleSave, useVideoLib, vid } from '../utils/videoLib';
import { FolderSelect } from './VideoLibrary';
import { FollowButton } from './FollowButton';
import { VideoSmart } from './VideoSmart';
import { markVideoAdded } from '../utils/videoSmart';
import { findVocabWord } from '../utils/vocabFind';
import { wordPool } from './QuickAddPopup';
import type { Word } from '../types';
import { FitLine, FsSubtitle } from './FsSubtitle';
import { PeekWords } from './PeekWords';
import { FaRead, readClass, readIndex } from '../utils/readWord';
import { SubtitleFetcher } from './SubtitleFetcher';
import { card, chip, btnPrimary } from './ui';
import { SubEditor } from './SubEditor';
import { WordSearch } from './WordSearch';
import { digitsEn, type WordPlay } from '../utils/wordHits';
import { parseSubs, type Cue, type VideoHit } from '../utils/videoSearch';
import { parseTranscript, type Seg } from '../utils/shadowSubtitles';
import { googleStream, GOOGLE_FAIL } from '../utils/faTranslate';
import { cachedSubs, dropSubs, fetchSubs, keepSubs } from '../utils/shadowFetchSubs';
import { segIndexAt } from '../utils/shadowSegmenter';
import { getFa, translateAhead, AHEAD, useFa, setFaMany } from '../utils/podFa';
import { get, put } from '../utils/podStudy';
import { cleanCues, crossedEnd, cuesInRange, toLines, toSentences } from '../utils/videoSubs';

/** cues = تکه‌های زیرنویسِ بازهٔ انتخابی؛ بدون آن (یوتیوبِ بی‌زیرنویس) مسیر دستی ساخت باز می‌شود */
export type Practice = (hit: VideoHit, cues?: Seg[], part?: string) => void;

const PREFS = 'wb_video_watch_v1';
/** ۰٫۵ تا ۱٫۵ با گام ۰٫۰۵ */
const SPEEDS = Array.from({ length: 21 }, (_, i) => (50 + i * 5) / 100);
const faNum = (n: number | string) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const savedSubs = (hit: VideoHit): Cue[] => {
  const p = parseTranscript(cachedSubs(hit.id)?.srt || '');
  return p?.kind === 'timed' ? p.segs.map(s => ({ start: s.start, end: s.end, text: s.de })) : [];
};

export const VideoWatch: React.FC<{ hit: VideoHit; onBack: () => void; onPractice?: Practice; autoSubs?: boolean; topLeft?: React.ReactNode }> = ({ hit, onBack, onPractice, autoSubs, topLeft }) => {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const { fs, enterFs, exitFs } = useVideoFullscreen(stage);
  const [spacer, setSpacer] = useState(0);
  const goFs = () => { setSpacer(stage.current?.offsetHeight || 0); enterFs(); };
  useEffect(() => { if (!fs) return; lockScroll(); return unlockScroll; }, [fs]);
  const [hidden, setHidden] = useState(false);
  const [tools, setTools] = useState(false);
  const [practice, setPractice] = useState(false);
  const [rateOpen, setRateOpen] = useState(false);
  // ویدیو زیر سربرگ برنامه می‌چسبد؛ داخل پنجرهٔ تمام‌قد سربرگی نیست
  const [top, setTop] = useState(0);
  useEffect(() => {
    const head = root.current?.closest('[aria-modal], .fixed.overflow-y-auto') ? null : document.querySelector<HTMLElement>('header.sticky');
    if (!head) return;
    const measure = () => setTop(head.offsetHeight);
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(head);
    return () => ro?.disconnect();
  }, []);
  const video = useRef<HTMLVideoElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const driver = useRef<MediaDriver | null>(null);
  const yt = useRef<any>(null);
  const [cues, setCues] = useState<Cue[]>(() => savedSubs(hit));
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);
  const saved = useVideoLib().find(r => r.id === vid(hit))?.saved;
  const lastSave = useRef(0);
  const [startAt] = useState(() => { const r = loadLib().find(x => x.id === vid(hit)); return r?.pos && r.pos < (r.dur || Infinity) * 0.95 ? Math.floor(r.pos) : 0; });
  const keep = (pos: number, dur: number) => { if (pos > 0) patch(vid(hit), { hit, pos, dur: dur || 0, seen: Date.now() }, true); };

  const raw = useMemo(() => cleanCues(cues), [cues]);
  const lines = useMemo(() => toLines(raw), [raw]);
  /** جمله‌های کامل برای برآورد سختی و کوییز */
  const full = useMemo(() => toSentences(raw), [raw]);
  const [prefs, setPrefs] = useState(() => ({ de: true, fa: true, auto: false, rate: 1, size: 1, gap: 0, fsPos: 0, ...get<object>(PREFS, {}) }));
  const set = (p: Partial<typeof prefs>) => setPrefs(o => { const n = { ...o, ...p }; put(PREFS, n); return n; });

  // زیرنویس خودکار در پس‌زمینه (بدون پرسش)
  useEffect(() => {
    if (!autoSubs || hit.src !== 'youtube' || cues.length) return;
    let live = true;
    setNote('در حال گرفتن زیرنویس…');
    fetchSubs(hit.id, 'de').then(r => {
      const p = parseTranscript(r.srt);
      if (!live) return;
      if (!r.lang.startsWith('de') || p.kind !== 'timed') { setNote('زیرنویس آلمانی پیدا نشد.'); return; }
      keepSubs(hit.id, p.segs);
      setCues(p.segs.map(s => ({ start: s.start, end: s.end, text: s.de })));
      setNote('');
    }).catch((e: any) => live && setNote(e?.message || 'دریافت زیرنویس ناموفق بود.'));
    return () => { live = false; };
  }, [hit, autoSubs]); // eslint-disable-line react-hooks/exhaustive-deps

  // ترجمهٔ همهٔ جمله‌ها با موتور گوگل
  useEffect(() => {
    if (!autoSubs || !lines.length) return;
    let live = true;
    googleStream(lines.map(l => l.de).filter(d => !getFa(d)), m => { if (live) setFaMany([...m]); return live; })
      .then(left => { if (live && left) setNote(GOOGLE_FAIL); });
    return () => { live = false; };
  }, [lines, autoSubs]);

  /** جملهٔ فعلی؛ بعد از توقف، همان جملهٔ تمام‌شده می‌ماند */
  const [idx, setIdx] = useState(-1);
  /** تکرار پشت‌سرهم جمله + مکث میان جمله‌ها */
  const [loop, setLoop] = useState(false);
  const [gapOpen, setGapOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [now_, setNow] = useState(-1);
  const gapTimer = useRef(0);
  const stopGap = () => { const was = !!gapTimer.current; clearTimeout(gapTimer.current); gapTimer.current = 0; setWaiting(false); return was; };
  const sentenceStart = (i: number) => { while (i > 0 && !lines[i - 1].eos) i--; return i; };
  const st = useRef({ lines, auto: prefs.auto, rate: prefs.rate, loop, gap: prefs.gap });
  st.current = { lines, auto: prefs.auto, rate: prefs.rate, loop, gap: prefs.gap };
  const nav = useRef({ prev: 0, floor: 0, once: -1, held: -1, heldAt: 0 });

  /** پخش پشت‌سرهم همهٔ جمله‌های دارای یک واژه */
  const queue = useRef({ key: '', list: [] as [number, number][], at: 0, timer: 0 });
  const [playingWord, setPlayingWord] = useState<WordPlay | null>(null);
  const stopQueue = () => { stopGap(); clearTimeout(queue.current.timer); queue.current.list = []; setPlayingWord(null); };
  const nextRef = useRef<() => void>(() => undefined);
  useEffect(() => stopQueue, [hit, lines]);
  const applyRate = () => driver.current?.setRate(st.current.rate);
  useEffect(applyRate, [prefs.rate]);

  useEffect(() => {
    if (hit.src !== 'youtube') { driver.current = video.current ? htmlDriver(video.current) : null; applyRate(); return () => { driver.current = null; }; }
    let dead = false, p: any, timer = 0;
    const save = () => { try { keep(p.getCurrentTime(), p.getDuration()); } catch { /* هنوز آماده نیست */ } };
    loadYouTubeApi().then(YT => {
      if (dead || !box.current) return;
      const host = document.createElement('div');
      box.current.appendChild(host);
      p = new YT.Player(host, {
        videoId: hit.id, width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com',
        playerVars: { playsinline: 1, rel: 0, cc_load_policy: cues.length ? 0 : 1, cc_lang_pref: 'de', hl: 'de', fs: 0, start: startAt },
        events: {
          onReady: () => { if (!dead) { yt.current = p; driver.current = youTubeDriver(p); applyRate(); } },
          onError: (e: any) => setNote(ytErrorMessage(Number(e?.data))),
        },
      });
      timer = window.setInterval(save, 5000);
    }).catch(() => setNote('پخش‌کنندهٔ یوتیوب بارگذاری نشد؛ اتصال اینترنت را بررسی کن.'));
    if (!navigator.onLine) setNote('اینترنت وصل نیست؛ بعد از وصل‌شدن دوباره ویدیو را باز کن.');
    return () => { dead = true; driver.current = null; yt.current = null; clearInterval(timer); save(); try { p?.destroy(); } catch { /* ignore */ } if (box.current) box.current.innerHTML = ''; };
  }, [hit]);

  useEffect(() => {
    if (hit.src !== 'mediathek' || cachedSubs(hit.id)) return;
    if (!hit.subs) { setNote('این ویدیو زیرنویس ندارد.'); return; }
    let live = true;
    fetch(hit.subs).then(r => { if (!r.ok) throw 0; return r.text(); })
      .then(t => { if (!live) return; const c = parseSubs(t); setCues(c); if (!c.length) setNote('زیرنویس خوانده نشد.'); })
      .catch(() => live && setNote(navigator.onLine ? 'سرور اصلی اجازهٔ دریافت زیرنویس را نداد.' : 'اینترنت وصل نیست؛ زیرنویس دریافت نشد.'));
    return () => { live = false; };
  }, [hit]);

  // دنبال‌کردن زمان؛ rAF تا توقف پایان جمله دقیق باشد
  useEffect(() => {
    if (!lines.length) { setIdx(-1); return; }
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const d = driver.current, n = nav.current;
      if (!d) return;
      const now = d.time();
      const end = crossedEnd(st.current.lines, n.prev, now, n.floor);
      n.prev = now;
      const o = st.current, eos = end >= 0 && o.lines[end].eos;
      if (end >= 0 && ((eos && (o.auto || o.loop || o.gap > 0)) || n.once === end)) {
        const queued = queue.current.list.length > 0, single = n.once === end;
        d.pause();
        n.once = -1; n.held = end; n.heldAt = now;
        if (queued) queue.current.timer = window.setTimeout(() => nextRef.current(), Math.max(0.7, o.gap) * 1000);
        else if (!single && (o.loop || (!o.auto && end < o.lines.length - 1))) {
          setWaiting(true);
          gapTimer.current = window.setTimeout(() => {
            stopGap();
            if (st.current.loop) playLine(sentenceStart(end));
            else d.play().catch(() => undefined);
          }, Math.max(0.3, o.gap) * 1000);
        }
      } else if (n.held >= 0 && (now - n.heldAt > 0.35 || n.heldAt - now > 0.5)) n.held = -1;
      const at = n.held >= 0 ? n.held : segIndexAt(st.current.lines, now + 0.1);
      const line = st.current.lines[at];
      setIdx(at);
      setNow(line && n.held < 0 ? readIndex(line.de, now, line.start, line.end) : -1);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lines]);

  /** انتظار برای بسته‌شدن پنجره‌های افزودن واژه */
  const watch = useRef(0);
  const stopWatch = () => clearInterval(watch.current);
  useEffect(() => stopWatch, [hit]);

  /** هر دستور پخش از دکمه‌ها؛ حباب ترجمهٔ تمام‌صفحه را می‌بندد */
  const [seq, setSeq] = useState(0);
  /** once = فقط همین جمله پخش شود و بایستد */
  const playLine = (i: number, once: boolean | number = false, queued = false) => {
    if (!queued) stopQueue();
    stopWatch();
    const d = driver.current, s = lines[i];
    if (!d || !s) return;
    nav.current = { prev: s.start, floor: i, once: once === true ? i : once === false ? -1 : once, held: -1, heldAt: 0 };
    setIdx(i); setSeq(x => x + 1);
    d.seek(s.start); applyRate();
    d.play().catch(() => undefined);
  };

  nextRef.current = () => {
    const q = queue.current, r = q.list[q.at];
    if (!r) { stopQueue(); return; }
    q.at++;
    setPlayingWord({ key: q.key, at: q.at, total: q.list.length });
    playLine(r[0], r[1], true);
  };
  /** key = کلید واژه یا عبارت؛ دوباره زدن = توقف */
  const playWord = (key: string, hits: [number, number][]) => {
    const same = playingWord?.key === key;
    stopQueue();
    if (same) { driver.current?.pause(); return; }
    setHidden(false);
    queue.current = { key, list: hits, at: 0, timer: 0 };
    nextRef.current();
  };

  const cur = lines[idx];
  // صفحه‌کلید: فاصله = پخش/توقف، ← → = جملهٔ قبل/بعد، R = تکرار همین جمله
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  useFa();
  const fa = cur ? getFa(cur.de) : '';
  const [faErr, setFaErr] = useState('');
  // جملهٔ فعلی و چند جملهٔ بعد از پیش ترجمه می‌شوند (پیش از شروع: از اول متن)
  useEffect(() => {
    if (autoSubs || !prefs.fa || !lines.length || faErr) return;
    const at = Math.max(0, idx);
    const t = window.setTimeout(() => {
      translateAhead(lines.slice(at, at + AHEAD + 1).map(l => l.de))
        // خطای جمله‌های جلوتر تا وقتی جملهٔ فعلی ترجمه دارد نشان داده نمی‌شود
        .catch((e: any) => { if (lines[at] && !getFa(lines[at].de)) setFaErr(e?.message || 'ترجمه ناموفق بود'); });
    }, 150);
    return () => clearTimeout(t);
  }, [lines, idx, prefs.fa, faErr]);

  const isPlaying = () => (hit.src === 'youtube' ? yt.current?.getPlayerState?.() === 1 : !!video.current && !video.current.paused);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { const t = window.setInterval(() => setPlaying(isPlaying()), 300); return () => clearInterval(t); }, [hit]);
  // جای پخش بی‌صدا ذخیره می‌شود؛ با توقف، ترک صفحه یا رفتن به پس‌زمینه همگام‌سازی را خبر می‌کنیم
  useEffect(() => {
    const push = () => window.dispatchEvent(new CustomEvent(EXTRAS_EVENT));
    if (!playing) push();
    const onHide = () => { if (document.visibilityState === 'hidden') push(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); window.setTimeout(push, 0); };
  }, [playing, hit]);
  const togglePlay = () => {
    const d = driver.current;
    if (!d) return;
    stopWatch();
    const wasWaiting = !!gapTimer.current;
    stopQueue();
    setSeq(x => x + 1);
    if (wasWaiting && !isPlaying()) return;
    if (isPlaying()) d.pause(); else { applyRate(); d.play().catch(() => undefined); }
    setPlaying(!playing);
  };

  keys.current = e => {
    const t = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || t.closest('input,textarea,select,button,a,video,[contenteditable]') || !root.current?.offsetParent) return;
    if (document.querySelector('[role="dialog"]:not(.hidden)') && !fs) return;
    const i = e.code === 'ArrowLeft' ? idx - 1 : e.code === 'ArrowRight' ? idx + 1 : e.code === 'KeyR' ? idx : null;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (i !== null && lines[i]) { e.preventDefault(); playLine(i); }
  };

  /** توقف موقت هنگام دیدن معنی واژه؛ خروجی true یعنی داشت پخش می‌شد */
  const player = useMemo(() => ({
    pause: () => { const pending = stopGap(); const was = pending || isPlaying() || yt.current?.getPlayerState?.() === 3; if (was) driver.current?.pause(); return was; },
    resume: () => void driver.current?.play()?.catch(() => undefined),
  }), [hit]);

  const findWord = (token: string) => findVocabWord(token, wordPool.current);

  /** باز کردن پنجره از زیرنویس؛ پخش وقتی ادامه می‌یابد که همهٔ پنجره‌های تازه (افزودن، فرم، پروفایل) بسته شوند */
  const openThenResume = (event: string, detail: unknown, wasPlaying: boolean) => {
    stopWatch();
    stopGap();
    const dialogs = () => Array.from(document.querySelectorAll('[role="dialog"]')).filter(d => d !== stage.current && !d.closest('.hidden'));
    const before = new Set(dialogs());
    window.dispatchEvent(new CustomEvent(event, { detail }));
    if (!wasPlaying) return;
    watch.current = window.setInterval(() => {
      if (dialogs().some(d => !before.has(d))) return;
      stopWatch();
      setSeq(x => x + 1);
      driver.current?.play()?.catch(() => undefined);
    }, 300);
  };
  const quickAdd = (word: string, key: string, wasPlaying: boolean, art = '', meaning?: string) =>
    openThenResume('wb-quick-add', { de: word, art, meaning, onSaved: () => markVideoAdded([key]) }, wasPlaying);
  const openProfile = (word: Word, wasPlaying: boolean) => openThenResume('wb-open-word-profile', word, wasPlaying);

  useEffect(() => {
    const c = list.current, el = c?.querySelector<HTMLElement>(`[data-i="${idx}"]`);
    if (c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight / 3, behavior: 'smooth' });
  }, [idx]);

  const [range, setRange] = useState<{ from: number; to: number | null }>({ from: 0, to: null });
  useEffect(() => setRange({ from: 0, to: null }), [lines]);
  const last = lines.length - 1;
  const from = Math.min(range.from, last);
  const to = Math.min(range.to ?? last, last);
  const pickFrom = (i: number) => setRange({ from: i, to: i > to ? i : range.to });
  const pickTo = (i: number) => setRange({ from: Math.min(from, i), to: i });
  const whole = from === 0 && to === last;

  const sentences = useMemo(() => full.map(l => l.de), [full]);
  // فیلم کامل هزاران خط دارد؛ فقط خط‌های دور و بر جملهٔ فعلی ساخته می‌شوند (وگرنه گوشی هنگ می‌کند)
  const [extra, setExtra] = useState({ up: 0, down: 0 });
  const base = Math.floor(Math.max(idx, 0) / 20) * 20;
  const first = Math.max(0, base - 10 - extra.up), end = Math.min(lines.length, base + 30 + extra.down);
  const long = lines.length > 300;
  const [analyze, setAnalyze] = useState(false);
  const loadingSubs = hit.src === 'mediathek' && !!hit.subs && !cues.length && !note;

  const addSubs = (text: string) => {
    const p = parseTranscript(text);
    if (p.kind !== 'timed') return;
    keepSubs(hit.id, p.segs);
    setCues(p.segs.map(s => ({ start: s.start, end: s.end, text: s.de })));
    setNote('');
  };

  const round = 'w-8 h-8 min-[430px]:w-10 min-[430px]:h-10 shrink-0 rounded-full border border-line bg-card flex items-center justify-center text-ink disabled:opacity-30';
  /** «۱۲» = دقیقهٔ ۱۲ ، «12:30» = دقیقه و ثانیه */
  const byTime = (v: string) => {
    const [m, s = '0'] = digitsEn(v).trim().split(':');
    const t = Number(m) * 60 + Number(s);
    if (!v.trim() || !Number.isFinite(t)) return -1;
    const k = lines.findIndex(l => l.end > t);
    return k < 0 ? last : k;
  };
  const field = 'shrink-0 bg-card border border-line rounded-xl px-1 py-2 text-xs text-center';
  const commit = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); };
  const rangeRow = (label: string, value: number, pick: (i: number) => void) => (
    <div className="flex items-center gap-1 min-w-0">
      <span className="w-5 shrink-0 text-xs font-bold">{label}</span>
      <select aria-label={`${label} بازه`} dir="ltr" value={value} onChange={e => pick(Number(e.target.value))} className="flex-1 min-w-0 w-0 bg-card border border-line rounded-xl px-1 py-2 text-xs">
        {lines.map((s, i) => <option key={i} value={i}>{i + 1}. {prefs.de ? s.de.slice(0, 40) : clock(s.start)}</option>)}
      </select>
      <input key={`n${value}`} dir="ltr" inputMode="numeric" aria-label={`${label}: شمارهٔ جمله`} title="شمارهٔ جمله" defaultValue={value + 1} onKeyDown={commit}
        onBlur={e => { const n = Number(digitsEn(e.target.value)); if (n >= 1 && n !== value + 1) pick(Math.min(Math.floor(n) - 1, last)); }} className={`${field} w-11`} />
      <input key={`t${value}`} dir="ltr" aria-label={`${label}: دقیقه`} title="دقیقه یا دقیقه:ثانیه" defaultValue={clock(lines[value]?.start || 0)} onKeyDown={commit}
        onBlur={e => { if (e.target.value === clock(lines[value]?.start || 0)) return; const k = byTime(e.target.value); if (k >= 0) pick(k); }} className={`${field} w-14`} />
      <button data-no-ico type="button" disabled={idx < 0} onClick={() => pick(idx)} className={`${chip(false)} !px-2 shrink-0 disabled:opacity-40`}>فعلی</button>
    </div>
  );

  const toggleBtn = (on: boolean, label: string, click: () => void, body: React.ReactNode) => (
    <button data-no-ico type="button" aria-pressed={on} aria-label={label} title={label} onClick={click} className={`${round} text-2xs font-bold ${on ? '!border-primary !text-primary bg-primary-soft' : 'opacity-60'}`}>{body}</button>
  );
  const sizeBy = (d: number) => set({ size: Math.round(Math.min(1.8, Math.max(0.7, prefs.size + d)) * 10) / 10 });
  const sizeBtns = lines.length > 0 && (
    <div className="contents">
      <button data-no-ico type="button" aria-label="کوچک‌کردن زیرنویس" onClick={() => sizeBy(-0.1)} disabled={prefs.size <= 0.7} className={`${round} text-2xs font-bold`}>A−</button>
      <button data-no-ico type="button" aria-label="بزرگ‌کردن زیرنویس" onClick={() => sizeBy(0.1)} disabled={prefs.size >= 1.8} className={`${round} text-sm font-bold`}>A+</button>
    </div>
  );
  const moveSubs = (d: number) => set({ fsPos: Math.min(10, Math.max(-4, prefs.fsPos + d)) });
  const group = 'flex items-center gap-0.5 min-[430px]:gap-1';
  /** جای باریک: خط اول پخش (پخش در وسط) و خط دوم زیرنویس؛ جای پهن: همه در یک خط */
  const wide = fs
    ? { play: '@min-[43rem]:col-start-3 @min-[43rem]:row-start-1 @min-[43rem]:flex @min-[43rem]:justify-self-start @min-[43rem]:gap-1', subs: '@min-[43rem]:col-span-1 @min-[43rem]:col-start-1 @min-[43rem]:row-start-1 @min-[43rem]:justify-self-end' }
    : { play: '@min-[32rem]:col-start-3 @min-[32rem]:row-start-1 @min-[32rem]:flex @min-[32rem]:justify-self-start @min-[32rem]:gap-1', subs: '@min-[32rem]:col-span-1 @min-[32rem]:col-start-1 @min-[32rem]:row-start-1 @min-[32rem]:justify-self-end' };
  const controls = (
    <div className="@container w-full">
    <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-x-1 gap-y-1 min-[430px]:gap-x-2" dir="ltr">
      <div className={`contents ${wide.play}`}>
      <div className={`${group} col-start-1 row-start-1 justify-self-end`}>
      <button data-no-ico type="button" aria-label={`سرعت پخش ${prefs.rate}`} aria-expanded={rateOpen} onClick={() => setRateOpen(o => !o)} className={`${round} text-2xs font-bold ${rateOpen ? '!border-primary !text-primary' : ''}`}>{prefs.rate}×</button>
      {rateOpen && (
        <>
          <div aria-hidden className="fixed inset-0 z-20" onClick={() => setRateOpen(false)} />
          <div role="group" aria-label="سرعت پخش" className={`absolute ${fs ? 'bottom-full mb-2' : 'top-full mt-2'} left-1/2 -translate-x-1/2 z-30 w-64 grid grid-cols-5 gap-1 rounded-2xl border border-line bg-card text-ink p-2 shadow-xl`}>
            {SPEEDS.map(r => <button data-no-ico key={r} type="button" aria-pressed={prefs.rate === r} onClick={() => { set({ rate: r }); setRateOpen(false); }} className={`${chip(prefs.rate === r)} !px-0`}>{r}</button>)}
          </div>
        </>
      )}
      {lines.length > 0 && (
        <button data-no-ico type="button" aria-label="تکرار پشت‌سرهم جمله" title="تکرار پشت‌سرهم جمله" aria-pressed={loop} disabled={idx < 0 && !loop}
          onClick={() => { if (loop) { setLoop(false); stopQueue(); } else { setLoop(true); playLine(sentenceStart(idx)); } }} className={`${round} ${loop ? '!border-primary !text-primary bg-primary-soft' : ''}`}><Repeat1 size={18} /></button>
      )}
      </div>
      <div className={`${group} col-start-3 row-start-1 justify-self-start`}>
      {lines.length > 0 && toggleBtn(prefs.gap > 0, 'مکث بین جمله‌ها', () => setGapOpen(o => !o), prefs.gap > 0 ? `${prefs.gap}s` : <Timer size={17} />)}
      {gapOpen && (
        <>
          <div aria-hidden className="fixed inset-0 z-20" onClick={() => setGapOpen(false)} />
          <div role="group" aria-label="مکث بین جمله‌ها" dir="rtl" className={`absolute ${fs ? 'bottom-full mb-2' : 'top-full mt-2'} right-0 z-30 w-60 rounded-2xl border border-line bg-card p-2 shadow-xl space-y-1`}>
            <p className="text-2xs font-bold text-ink text-center">مکث پیش از جملهٔ بعد (ثانیه)</p>
            <div className="grid grid-cols-4 gap-1">
              {[0, 1, 2, 3, 5, 7, 10, 15].map(g => <button data-no-ico key={g} type="button" aria-pressed={prefs.gap === g} onClick={() => { stopGap(); set(g ? { gap: g, auto: false } : { gap: 0 }); setGapOpen(false); }} className={`${chip(prefs.gap === g)} !px-0`}>{g || 'بدون'}</button>)}
            </div>
          </div>
        </>
      )}
      {lines.length > 0 && toggleBtn(prefs.auto, 'توقف بعد از هر جمله', () => { stopGap(); set({ auto: !prefs.auto }); }, <CirclePause size={17} />)}
      </div>
      </div>
      <div className={`${group} col-start-2 row-start-1`}>
      {lines.length > 0 && <SkipButton dir="prev" className={fs ? '!text-white' : ''} aria-label="جملهٔ قبل" disabled={idx <= 0} onClick={() => playLine(idx - 1)} />}
      <PlayButton playing={!!(playing || waiting)} onClick={togglePlay} />
      {lines.length > 0 && (
        <SkipButton dir="next" className={fs ? '!text-white' : ''} aria-label="جملهٔ بعد" disabled={idx >= last} onClick={() => playLine(idx + 1)} />
      )}
      </div>
      <div className={`${group} col-span-3 row-start-2 justify-self-center ${wide.subs}`}>
      {toggleBtn(prefs.de, 'زیرنویس آلمانی', () => set({ de: !prefs.de }), 'DE')}
      {toggleBtn(prefs.fa, 'زیرنویس فارسی', () => { setFaErr(''); set({ fa: !prefs.fa }); }, 'فا')}
        {sizeBtns}
        {fs && lines.length > 0 && <>
          <button data-no-ico type="button" aria-label="بردن زیرنویس به بالا" title="زیرنویس بالاتر" onClick={() => moveSubs(1)} disabled={prefs.fsPos >= 10 || !(prefs.de || prefs.fa)} className={round}><ArrowUp size={17} /></button>
          <button data-no-ico type="button" aria-label="بردن زیرنویس به پایین" title="زیرنویس پایین‌تر" onClick={() => moveSubs(-1)} disabled={prefs.fsPos <= -4 || !(prefs.de || prefs.fa)} className={round}><ArrowDown size={17} /></button>
        </>}
      </div>
    </div>
    </div>
  );
  const faText = fa || (faErr ? <button data-no-ico type="button" onClick={() => setFaErr('')} className="pointer-events-auto text-danger font-bold">{faErr} دوباره امتحان کن</button> : '…');
  const action = 'flex-1 min-w-0 max-w-[15rem] h-11 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5';
  const source = { url: hit.page, label: `منبع اصلی: ${hit.by}` };

  return (
    <div ref={root} className="space-y-3 text-right min-w-0" dir="rtl">
      <div className="flex items-center gap-2 min-w-0">
        <BackButton onClick={onBack} />
        <p dir="ltr" title={hit.title} className="flex-1 min-w-0 truncate text-left text-sm font-bold">{hit.title}</p>
        {saved && <FolderSelect id={vid(hit)} className="shrink-0 w-20 min-[430px]:w-28" />}
        <FollowButton hit={hit} compact />
        <button data-no-ico type="button" aria-label={saved ? 'ذخیره شد' : 'ذخیره'} aria-pressed={!!saved} onClick={() => toggleSave(hit)} className="h-9 min-w-9 px-2 min-[430px]:px-3 shrink-0 flex items-center justify-center gap-1.5 rounded-full bg-primary-soft text-primary text-xs font-bold"><Star size={16} fill={saved ? 'currentColor' : 'none'} /><span className="hidden min-[430px]:inline">{saved ? 'ذخیره شد' : 'ذخیره'}</span></button>
        {topLeft}
      </div>

      {fs && <div aria-hidden style={{ height: spacer }} />}
      {/* جای پخش‌کننده در درخت ثابت است تا تمام‌صفحه/پنهان‌کردن پخش را از نو نسازد */}
      <div ref={stage} role={fs ? 'dialog' : undefined} aria-modal={fs || undefined} aria-label={fs ? 'پخش تمام‌صفحه' : undefined}
        style={fs ? { padding: 'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)' } : { top }}
        className={fs ? 'fixed inset-0 z-[60] !m-0 flex flex-col bg-black' : 'sticky z-[15] bg-card py-1 space-y-0.5 [--vmax:45dvh] md:[--vmax:60dvh] [@media(max-height:500px)]:[--vmax:32dvh]!'}>
        <div className={fs ? 'flex-1 min-h-0 flex items-center justify-center [container-type:size]' : hidden ? 'h-0 overflow-hidden invisible !m-0' : ''}>
          <div className="relative w-full" style={fs ? { width: 'min(100cqw, 100cqh * 16 / 9)', height: 'min(100cqh, 100cqw * 9 / 16)' } : undefined}>
            <ZoomFrame fill={fs} tools={tools} actions={{ onFs: goFs, onHide: () => setHidden(true), onTools: () => setTools(t => !t), source }} nativeControls={hit.src === 'mediathek'} maxHeight="var(--vmax)" initialHeight={null} autoClass="md:max-w-[calc(38dvh*16/9)] [@media(max-height:500px)]:max-w-[calc(32dvh*16/9)]">
              {hit.src === 'youtube' ? (
                <div className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full" ref={box} />
              ) : (
                <video ref={video} className="w-full h-full object-contain" src={hit.video} controls controlsList="nofullscreen" playsInline onLoadedMetadata={e => { if (startAt) e.currentTarget.currentTime = startAt; applyRate(); }}
                  onError={() => setNote(navigator.onLine ? 'پخش ویدیو ممکن نشد.' : 'اینترنت وصل نیست؛ ویدیو بارگذاری نشد.')}
                  onPause={e => keep(e.currentTarget.currentTime, e.currentTarget.duration)}
                  onTimeUpdate={e => { const v = e.currentTarget; if (Date.now() - lastSave.current > 5000) { lastSave.current = Date.now(); keep(v.currentTime, v.duration); } }} />
              )}
            </ZoomFrame>
            {fs && cur && (prefs.de || prefs.fa) && (
              <FsSubtitle pos={prefs.fsPos} scale={prefs.size} text={cur.de} context={cueContext(lines.map(l => l.de), idx)} showDe={prefs.de} fa={prefs.fa ? fa || (faErr ? 'ترجمه در دسترس نیست' : '') : ''} player={player} seq={seq} onAdd={quickAdd} findWord={findWord} onProfile={openProfile} now={now_} />
            )}
          </div>
        </div>
        {fs ? (
          <div data-fs-bar className="shrink-0 p-1.5">{controls}</div>
        ) : (
          <>
            {hidden && <VideoShowBar onShow={() => setHidden(false)} onFs={goFs} source={source} />}
            {controls}
          </>
        )}
        {fs && (
          <button data-no-ico type="button" data-back aria-label="بستن تمام‌صفحه" onClick={exitFs} className="absolute right-2 z-20 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" style={{ top: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}><X size={22} /></button>
        )}
      </div>

      {note && <p className="text-2xs text-muted" role="status">{note}</p>}

      {lines.length > 0 && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          {(prefs.de || prefs.fa) && (
            <div style={{ zoom: prefs.size }} className="p-3 min-h-[5rem] space-y-1 border-b border-line">
              {prefs.de && (
                <FitLine dir="ltr" noLookup className={`text-center text-lg font-bold leading-8 ${prefs.size > 1 ? '!whitespace-normal' : ''}`}>
                  {cur ? <PeekWords wordClass={readClass(now_)} text={cur.de} context={cueContext(lines.map(l => l.de), idx)} float player={player} resetKey={seq} findWord={findWord} onAdd={quickAdd} onProfile={openProfile} /> : '…'}
                </FitLine>
              )}
              {prefs.fa && cur && <FitLine dir="rtl" noLookup className={`text-center text-sm text-muted leading-7 ${prefs.size > 1 ? '!whitespace-normal' : ''}`}>{fa ? <FaRead de={cur.de} fa={fa} index={now_} /> : faText}</FitLine>}
            </div>
          )}
          <div ref={list} className="relative max-h-[min(9rem,20dvh)] overflow-y-auto overscroll-contain space-y-1 p-1.5">
            {first > 0 && <button data-no-ico type="button" onClick={() => setExtra(e => ({ ...e, up: e.up + 40 }))} className="w-full min-h-9 text-xs font-bold text-primary">جمله‌های قبلی</button>}
            {lines.slice(first, end).map((s, k) => { const i = first + k; return (
              <div key={i} data-i={i} dir="ltr" className={`flex gap-2 p-2 rounded-xl text-left text-sm ${i === idx ? 'bg-primary-soft font-bold' : 'text-muted'}`}>
                <button data-no-ico type="button" onClick={() => playLine(i)} aria-label={`پخش از جملهٔ ${i + 1}`} className="shrink-0 w-7 h-7 rounded-full border border-line flex items-center justify-center text-primary"><Play size={12} /></button>
                <div style={{ zoom: prefs.size }} className="flex-1 min-w-0"><FitLine noLookup className={`leading-7 ${prefs.size > 1 ? '!whitespace-normal' : ''}`}>{prefs.de ? <PeekWords text={s.de} context={cueContext(lines.map(l => l.de), i)} float player={player} resetKey={seq} findWord={findWord} onAdd={quickAdd} onProfile={openProfile} /> : '•••'}</FitLine></div>
              </div>
            ); })}
            {end < lines.length && <button data-no-ico type="button" onClick={() => setExtra(e => ({ ...e, down: e.down + 40 }))} className="w-full min-h-9 text-xs font-bold text-primary">مشاهده بیشتر</button>}
          </div>
        </div>
      )}

      {lines.length > 0 && <p className="text-center text-2xs text-muted">{idx < 0 ? '—' : faNum(idx + 1)}/{faNum(lines.length)}</p>}

      {hit.src === 'youtube' && (
        <>
          <p className="text-2xs text-muted leading-5">
            {lines.length ? 'برای ترجمه روی کلمه‌های زیرنویس بالا بزن؛ کلمه‌های داخل پخش‌کنندهٔ یوتیوب لمس‌پذیر نیستند.' : 'کلمه‌های داخل پخش‌کنندهٔ یوتیوب لمس‌پذیر نیستند. برای زیرنویس لمسی، زیرنویس زمان‌دار آلمانی را اضافه کن.'}
          </p>
        </>
      )}

      <div className="space-y-2">
        <div className="flex justify-center gap-2">
          {(hit.src === 'youtube' || lines.length > 0) && (
            <button data-no-ico type="button" aria-expanded={adding} onClick={() => { driver.current?.pause(); stopQueue(); setAdding(true); }} className={`${action} ${lines.length ? 'bg-primary-soft text-primary' : 'bg-primary-solid text-white'}`}>
              <Captions size={16} className="shrink-0" />{lines.length ? 'تعویض / ویرایش زیرنویس' : 'افزودن زیرنویس آلمانی'}
            </button>
          )}
          {onPractice && (lines.length > 0 || hit.src === 'youtube') && (
            <button data-no-ico type="button" aria-expanded={lines.length ? practice : undefined} onClick={() => (lines.length ? setPractice(p => !p) : onPractice?.(hit))} className={`${action} ${lines.length ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`}>
              <Mic size={16} className="shrink-0" />تمرین شدوئینگ{lines.length > 0 && (practice ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
            </button>
          )}
        </div>
        {adding && <SubEditor ytId={hit.src === 'youtube' ? hit.id : ''} lines={lines} onText={addSubs} onClose={() => setAdding(false)}
          onSave={next => { if (next.length) { keepSubs(hit.id, next); setCues(next.map(s => ({ start: s.start, end: s.end, text: s.de }))); } else { dropSubs(hit.id); setCues([]); } }} />}
        {lines.length > 0 && practice && (
          <div className={`${card} !p-3 space-y-2`}>
            {rangeRow('از', from, pickFrom)}
            {rangeRow('تا', to, pickTo)}
            <button data-no-ico type="button" className={`${btnPrimary} w-full`} onClick={() => onPractice?.(hit, cuesInRange(raw, lines, from, to), whole ? '' : `${from + 1}–${to + 1}`)}>
              ساختن ({whole ? 'همهٔ جمله‌ها' : `جملهٔ ${faNum(from + 1)} تا ${faNum(to + 1)}`})
            </button>
          </div>
        )}
      </div>

      {lines.length > 0 && <WordSearch lines={lines} playing={playingWord} onPlay={playWord} player={player} findWord={findWord} onAdd={quickAdd} onProfile={openProfile} />}

      {lines.length > 0
        ? long && !analyze
          ? <button data-no-ico type="button" onClick={() => setAnalyze(true)} className={`${btnPrimary} w-full`}>تحلیل واژه‌های این فیلم</button>
          : <VideoSmart key={sentences[0] + sentences.length} sentences={sentences} lines={lines} playing={playingWord} onPlay={playWord} />
        : !loadingSubs && <p className="rounded-2xl border border-line bg-card p-3 text-xs leading-6">این ویدیو زیرنویس زمان‌دار ندارد؛ برآورد سختی، فهرست واژه‌های تازه و کوییز فقط با زیرنویس آلمانی کار می‌کنند.</p>}
    </div>
  );
};
