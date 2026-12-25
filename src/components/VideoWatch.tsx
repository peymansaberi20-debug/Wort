/** صفحهٔ تماشا: پخش ویدیو + زیرنویس آلمانی/فارسی، حرکت جمله‌به‌جمله و ساخت تمرین از یک بازه */
import { cueContext } from '../utils/separable';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Captions, ChevronDown, ChevronRight, ChevronUp, ExternalLink, Maximize, Mic, Pause, Play, Repeat, Scaling, SkipBack, SkipForward, Star, X } from 'lucide-react';
import { ZoomFrame } from './ShadowingCropper';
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
import { SubtitleFetcher } from './SubtitleFetcher';
import { card, chip, btnPrimary } from './ui';
import { parseSubs, type Cue, type VideoHit } from '../utils/videoSearch';
import { parseTranscript, type Seg } from '../utils/shadowSubtitles';
import { cachedSubs, dropSubs, keepSubs } from '../utils/shadowFetchSubs';
import { segIndexAt } from '../utils/shadowSegmenter';
import { getFa, translateAhead, AHEAD, useFa } from '../utils/podFa';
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
  const p = hit.src === 'youtube' ? parseTranscript(cachedSubs(hit.id)?.srt || '') : null;
  return p?.kind === 'timed' ? p.segs.map(s => ({ start: s.start, end: s.end, text: s.de })) : [];
};

export const VideoWatch: React.FC<{ hit: VideoHit; onBack: () => void; onPractice: Practice }> = ({ hit, onBack, onPractice }) => {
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
  const [prefs, setPrefs] = useState(() => ({ de: true, fa: true, auto: false, rate: 1, ...get<object>(PREFS, {}) }));
  const set = (p: Partial<typeof prefs>) => setPrefs(o => { const n = { ...o, ...p }; put(PREFS, n); return n; });

  /** جملهٔ فعلی؛ بعد از توقف، همان جملهٔ تمام‌شده می‌ماند */
  const [idx, setIdx] = useState(-1);
  const st = useRef({ lines, auto: prefs.auto, rate: prefs.rate });
  st.current = { lines, auto: prefs.auto, rate: prefs.rate };
  const nav = useRef({ prev: 0, floor: 0, once: -1, held: -1, heldAt: 0 });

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
    if (hit.src !== 'mediathek') return;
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
      if (end >= 0 && ((st.current.auto && st.current.lines[end].eos) || n.once === end)) {
        d.pause();
        n.once = -1; n.held = end; n.heldAt = now;
      } else if (n.held >= 0 && (now - n.heldAt > 0.35 || n.heldAt - now > 0.5)) n.held = -1;
      setIdx(n.held >= 0 ? n.held : segIndexAt(st.current.lines, now + 0.1));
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
  const playLine = (i: number, once = false) => {
    stopWatch();
    const d = driver.current, s = lines[i];
    if (!d || !s) return;
    nav.current = { prev: s.start, floor: i, once: once ? i : -1, held: -1, heldAt: 0 };
    setIdx(i); setSeq(x => x + 1);
    d.seek(s.start); applyRate();
    d.play().catch(() => undefined);
  };

  const cur = lines[idx];
  useFa();
  const fa = cur ? getFa(cur.de) : '';
  const [faErr, setFaErr] = useState('');
  // جملهٔ فعلی و چند جملهٔ بعد از پیش ترجمه می‌شوند (پیش از شروع: از اول متن)
  useEffect(() => {
    if (!prefs.fa || !lines.length || faErr) return;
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
    setSeq(x => x + 1);
    if (isPlaying()) d.pause(); else { applyRate(); d.play().catch(() => undefined); }
    setPlaying(!playing);
  };

  /** توقف موقت هنگام دیدن معنی واژه؛ خروجی true یعنی داشت پخش می‌شد */
  const player = useMemo(() => ({
    pause: () => { const was = isPlaying() || yt.current?.getPlayerState?.() === 3; if (was) driver.current?.pause(); return was; },
    resume: () => void driver.current?.play()?.catch(() => undefined),
  }), [hit]);

  const findWord = (token: string) => findVocabWord(token, wordPool.current);

  /** باز کردن پنجره از زیرنویس؛ پخش وقتی ادامه می‌یابد که همهٔ پنجره‌های تازه (افزودن، فرم، پروفایل) بسته شوند */
  const openThenResume = (event: string, detail: unknown, wasPlaying: boolean) => {
    stopWatch();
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
  const quickAdd = (word: string, key: string, wasPlaying: boolean) =>
    openThenResume('wb-quick-add', { de: word, art: '', onSaved: () => markVideoAdded([key]) }, wasPlaying);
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
    setAdding(false); setNote('');
  };

  const round = 'w-10 h-10 shrink-0 rounded-full border border-line bg-card flex items-center justify-center text-ink disabled:opacity-30';
  const rangeRow = (label: string, value: number, pick: (i: number) => void) => (
    <div className="flex items-center gap-2">
      <label className="flex items-center gap-2 flex-1 min-w-0 text-xs font-bold">
        <span className="w-8 shrink-0">{label}</span>
        <select aria-label={`${label} بازه`} dir="ltr" value={value} onChange={e => pick(Number(e.target.value))} className="flex-1 min-w-0 w-full bg-card border border-line rounded-xl px-2 py-2 text-xs">
          {lines.map((s, i) => <option key={i} value={i}>{i + 1}. {prefs.de ? s.de.slice(0, 40) : clock(s.start)}</option>)}
        </select>
      </label>
      <button data-no-ico type="button" disabled={idx < 0} onClick={() => pick(idx)} className={`${chip(false)} disabled:opacity-40`}>فعلی</button>
    </div>
  );

  const controls = (
    <div className="relative flex items-center justify-center gap-2 max-[359px]:gap-1" dir="ltr">
      <button data-no-ico type="button" aria-label={`سرعت پخش ${prefs.rate}`} aria-expanded={rateOpen} onClick={() => setRateOpen(o => !o)} className={`${round} text-2xs font-bold ${rateOpen ? '!border-primary !text-primary' : ''}`}>{prefs.rate}×</button>
      {rateOpen && (
        <>
          <div aria-hidden className="fixed inset-0 z-20" onClick={() => setRateOpen(false)} />
          <div role="group" aria-label="سرعت پخش" className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-64 grid grid-cols-5 gap-1 rounded-2xl border border-line bg-card p-2 shadow-xl">
            {SPEEDS.map(r => <button data-no-ico key={r} type="button" aria-pressed={prefs.rate === r} onClick={() => { set({ rate: r }); setRateOpen(false); }} className={`${chip(prefs.rate === r)} !px-0`}>{r}</button>)}
          </div>
        </>
      )}
      {lines.length > 0 && <button data-no-ico type="button" aria-label="جملهٔ قبل" disabled={idx <= 0} onClick={() => playLine(idx - 1)} className={round}><SkipBack size={18} /></button>}
      <button data-no-ico type="button" aria-label={playing ? 'توقف' : 'پخش'} onClick={togglePlay} className={round}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
      {lines.length > 0 && <>
        <button data-no-ico type="button" aria-label="تکرار جمله" disabled={idx < 0} onClick={() => playLine(idx, true)} className={round}><Repeat size={18} /></button>
        <button data-no-ico type="button" aria-label="جملهٔ بعد" disabled={idx >= last} onClick={() => playLine(idx + 1)} className={round}><SkipForward size={18} /></button>
        <span className="text-2xs text-muted min-w-12 text-center">{faNum(idx + 1)}/{faNum(lines.length)}</span>
      </>}
    </div>
  );
  const langChips = (
    <>
      <button data-no-ico type="button" aria-pressed={prefs.de} onClick={() => set({ de: !prefs.de })} className={chip(prefs.de)}>آلمانی</button>
      <button data-no-ico type="button" aria-pressed={prefs.fa} onClick={() => { setFaErr(''); set({ fa: !prefs.fa }); }} className={chip(prefs.fa)}>فارسی</button>
    </>
  );
  const faText = fa || (faErr ? <button data-no-ico type="button" onClick={() => setFaErr('')} className="pointer-events-auto text-danger font-bold">{faErr} دوباره امتحان کن</button> : '…');
  const action = 'flex-1 min-w-0 max-w-[15rem] h-11 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5';
  const tool = `${chip(false)} inline-flex items-center gap-1 !px-2`;

  return (
    <div ref={root} className="space-y-3 text-right min-w-0" dir="rtl">
      <div className="flex items-center gap-2 min-w-0">
        <button data-no-ico type="button" data-back onClick={onBack} className="shrink-0 flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
        <p dir="ltr" title={hit.title} className="flex-1 min-w-0 truncate text-left text-sm font-bold">{hit.title}</p>
        {saved && <FolderSelect id={vid(hit)} className="shrink-0 w-20 min-[430px]:w-28" />}
        <FollowButton hit={hit} compact />
        <button data-no-ico type="button" aria-label={saved ? 'ذخیره شد' : 'ذخیره'} aria-pressed={!!saved} onClick={() => toggleSave(hit)} className="h-9 min-w-9 px-2 min-[430px]:px-3 shrink-0 flex items-center justify-center gap-1.5 rounded-full bg-primary-soft text-primary text-xs font-bold"><Star size={16} fill={saved ? 'currentColor' : 'none'} /><span className="hidden min-[430px]:inline">{saved ? 'ذخیره شد' : 'ذخیره'}</span></button>
      </div>

      {fs && <div aria-hidden style={{ height: spacer }} />}
      {/* جای پخش‌کننده در درخت ثابت است تا تمام‌صفحه/پنهان‌کردن پخش را از نو نسازد */}
      <div ref={stage} role={fs ? 'dialog' : undefined} aria-modal={fs || undefined} aria-label={fs ? 'پخش تمام‌صفحه' : undefined}
        style={fs ? { padding: 'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)' } : { top }}
        className={fs ? 'fixed inset-0 z-[60] !m-0 flex flex-col bg-black' : 'sticky z-[15] bg-card py-1 space-y-1 [--vmax:45dvh] md:[--vmax:60dvh] [@media(max-height:500px)]:[--vmax:32dvh]! ' + (hidden ? '' : '[@media(max-height:500px)]:flex [@media(max-height:500px)]:items-center [@media(max-height:500px)]:gap-2 [@media(max-height:500px)]:space-y-0')}>
        <div className={fs ? 'flex-1 min-h-0 flex items-center justify-center [container-type:size]' : hidden ? 'h-0 overflow-hidden invisible !m-0' : 'flex-1 min-w-0'}>
          <div className="relative w-full" style={fs ? { width: 'min(100cqw, 100cqh * 16 / 9)', height: 'min(100cqh, 100cqw * 9 / 16)' } : undefined}>
            <ZoomFrame fill={fs} tools={tools} nativeControls={hit.src === 'mediathek'} dimZoom maxHeight="var(--vmax)" initialHeight={null} autoClass="md:max-w-[calc(38dvh*16/9)] [@media(max-height:500px)]:max-w-[calc(32dvh*16/9)]">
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
              <FsSubtitle text={cur.de} context={cueContext(lines.map(l => l.de), idx)} showDe={prefs.de} fa={prefs.fa ? fa || (faErr ? 'ترجمه در دسترس نیست' : '') : ''} player={player} seq={seq} onAdd={quickAdd} findWord={findWord} onProfile={openProfile} />
            )}
          </div>
        </div>
        {fs ? (
          <div className="shrink-0 flex flex-wrap items-center justify-center gap-1.5 p-1.5">{controls}<div className="flex gap-1.5">{langChips}</div></div>
        ) : (
          <div className={`relative flex items-center justify-center gap-1.5 px-10 ${hidden ? '' : '[@media(max-height:500px)]:flex-col [@media(max-height:500px)]:items-stretch'}`}>
            <button data-no-ico type="button" onClick={goFs} className={tool}><Maximize size={14} />تمام‌صفحه</button>
            <button data-no-ico type="button" aria-expanded={!hidden} onClick={() => setHidden(h => !h)} className={tool}>{hidden ? <ChevronDown size={14} /> : <ChevronUp size={14} />}{hidden ? 'نمایش ویدیو' : 'پنهان‌کردن'}</button>
            {!hidden && <button data-no-ico type="button" aria-pressed={tools} onClick={() => setTools(t => !t)} className={`${chip(tools)} inline-flex items-center gap-1 !px-2`}><Scaling size={14} />اندازه</button>}
            <a href={hit.page} target="_blank" rel="noreferrer" aria-label={`منبع اصلی: ${hit.by}`} title={`منبع اصلی: ${hit.by}`} className={`${chip(false)} !px-2 h-8 flex items-center absolute right-0 top-1/2 -translate-y-1/2 ${hidden ? '' : '[@media(max-height:500px)]:static [@media(max-height:500px)]:translate-y-0 [@media(max-height:500px)]:justify-center'}`}><ExternalLink size={14} /></a>
          </div>
        )}
        {fs && (
          <button data-no-ico type="button" data-back aria-label="بستن تمام‌صفحه" onClick={exitFs} className="absolute right-2 z-20 w-11 h-11 rounded-full bg-black/60 text-white flex items-center justify-center" style={{ top: 'calc(0.5rem + env(safe-area-inset-top, 0px))' }}><X size={22} /></button>
        )}
      </div>

      {lines.length > 0 && (
        <div className="rounded-xl border border-line bg-card overflow-hidden">
          {(prefs.de || prefs.fa) && (
            <div className="p-3 min-h-[5rem] space-y-1 border-b border-line">
              {prefs.de && (
                <FitLine dir="ltr" noLookup className="text-left text-lg font-bold leading-8">
                  {cur ? <PeekWords text={cur.de} context={cueContext(lines.map(l => l.de), idx)} float player={player} resetKey={seq} findWord={findWord} onAdd={quickAdd} onProfile={openProfile} /> : '…'}
                </FitLine>
              )}
              {prefs.fa && cur && <FitLine dir="rtl" noLookup className="text-sm text-muted leading-7">{faText}</FitLine>}
            </div>
          )}
          <div ref={list} className="relative max-h-[min(9rem,20dvh)] overflow-y-auto overscroll-contain space-y-1 p-1.5">
            {first > 0 && <button data-no-ico type="button" onClick={() => setExtra(e => ({ ...e, up: e.up + 40 }))} className="w-full min-h-9 text-xs font-bold text-primary">جمله‌های قبلی</button>}
            {lines.slice(first, end).map((s, k) => { const i = first + k; return (
              <div key={i} data-i={i} dir="ltr" className={`flex gap-2 p-2 rounded-xl text-left text-sm ${i === idx ? 'bg-primary-soft font-bold' : 'text-muted'}`}>
                <button data-no-ico type="button" onClick={() => playLine(i)} aria-label={`پخش از جملهٔ ${i + 1}`} className="shrink-0 w-7 h-7 rounded-full border border-line flex items-center justify-center text-primary"><Play size={12} /></button>
                <FitLine noLookup className="flex-1 leading-7">{prefs.de ? <PeekWords text={s.de} context={cueContext(lines.map(l => l.de), i)} float player={player} resetKey={seq} findWord={findWord} onAdd={quickAdd} onProfile={openProfile} /> : '•••'}</FitLine>
              </div>
            ); })}
            {end < lines.length && <button data-no-ico type="button" onClick={() => setExtra(e => ({ ...e, down: e.down + 40 }))} className="w-full min-h-9 text-xs font-bold text-primary">مشاهده بیشتر</button>}
          </div>
        </div>
      )}

      <div className="rounded-xl bg-sunken p-2 space-y-2">
        {controls}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {lines.length > 0 && <button data-no-ico type="button" aria-pressed={prefs.auto} onClick={() => set({ auto: !prefs.auto })} className={chip(prefs.auto)}>توقف بعد از هر جمله</button>}
          {langChips}
        </div>
      </div>

      {hit.src === 'youtube' && (
        <>
          <p className="text-2xs text-muted leading-5">
            {lines.length ? 'برای ترجمه روی کلمه‌های زیرنویس بالا بزن؛ کلمه‌های داخل پخش‌کنندهٔ یوتیوب لمس‌پذیر نیستند.' : 'کلمه‌های داخل پخش‌کنندهٔ یوتیوب لمس‌پذیر نیستند. برای زیرنویس لمسی، زیرنویس زمان‌دار آلمانی را اضافه کن.'}
          </p>
        </>
      )}

      {note && <p className="text-2xs text-muted" role="status">{note}</p>}

      <div className="space-y-2">
        <div className="flex justify-center gap-2">
          {hit.src === 'youtube' && (
            <button data-no-ico type="button" aria-expanded={adding} onClick={() => { if (lines.length) { dropSubs(hit.id); setCues([]); } setAdding(true); }} className={`${action} ${lines.length ? 'bg-primary-soft text-primary' : 'bg-primary-solid text-white'}`}>
              <Captions size={16} className="shrink-0" />{lines.length ? 'تعویض زیرنویس' : 'افزودن زیرنویس آلمانی'}
            </button>
          )}
          {(lines.length > 0 || hit.src === 'youtube') && (
            <button data-no-ico type="button" aria-expanded={lines.length ? practice : undefined} onClick={() => (lines.length ? setPractice(p => !p) : onPractice(hit))} className={`${action} ${lines.length ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`}>
              <Mic size={16} className="shrink-0" />تمرین شدوئینگ{lines.length > 0 && (practice ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
            </button>
          )}
        </div>
        {hit.src === 'youtube' && adding && <SubtitleFetcher ytId={hit.id} hasText={false} onText={addSubs} timedOnly />}
        {lines.length > 0 && practice && (
          <div className={`${card} !p-3 space-y-2`}>
            {rangeRow('از', from, pickFrom)}
            {rangeRow('تا', to, pickTo)}
            <button data-no-ico type="button" className={`${btnPrimary} w-full`} onClick={() => onPractice(hit, cuesInRange(raw, lines, from, to), whole ? '' : `${from + 1}–${to + 1}`)}>
              ساختن ({whole ? 'همهٔ جمله‌ها' : `جملهٔ ${faNum(from + 1)} تا ${faNum(to + 1)}`})
            </button>
          </div>
        )}
      </div>

      {lines.length > 0
        ? long && !analyze
          ? <button data-no-ico type="button" onClick={() => setAnalyze(true)} className={`${btnPrimary} w-full`}>تحلیل واژه‌های این فیلم</button>
          : <VideoSmart key={sentences[0] + sentences.length} sentences={sentences} />
        : !loadingSubs && <p className="rounded-2xl border border-line bg-card p-3 text-xs leading-6">این ویدیو زیرنویس زمان‌دار ندارد؛ برآورد سختی، فهرست واژه‌های تازه و کوییز فقط با زیرنویس آلمانی کار می‌کنند.</p>}
    </div>
  );
};
