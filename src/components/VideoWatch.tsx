/** صفحهٔ تماشا: پخش ویدیو + زیرنویس آلمانی/فارسی، حرکت جمله‌به‌جمله و ساخت تمرین از یک بازه */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Play, Repeat, SkipBack, SkipForward, Star } from 'lucide-react';
import { loadYouTubeApi, htmlDriver, youTubeDriver, ytErrorMessage, RATES, type MediaDriver } from '../utils/shadowDriver';
import { loadLib, patch, toggleSave, useVideoLib, vid } from '../utils/videoLib';
import { FolderSelect } from './VideoLibrary';
import { FollowButton } from './FollowButton';
import { VideoSmart } from './VideoSmart';
import { SubtitleFetcher } from './SubtitleFetcher';
import { ClickableWords, OPEN_LOOKUP_EVENT } from './WordLookup';
import { card, chip, btnPrimary } from './ui';
import { parseSubs, type Cue, type VideoHit } from '../utils/videoSearch';
import { parseTranscript, type Seg } from '../utils/shadowSubtitles';
import { cachedSubs, dropSubs, keepSubs } from '../utils/shadowFetchSubs';
import { segIndexAt } from '../utils/shadowSegmenter';
import { getFa, translateOne, useFa } from '../utils/podFa';
import { get, put } from '../utils/podStudy';
import { cleanCues, crossedEnd, cuesInRange, toSentences } from '../utils/videoSubs';

/** cues = تکه‌های زیرنویسِ بازهٔ انتخابی؛ بدون آن (یوتیوبِ بی‌زیرنویس) مسیر دستی ساخت باز می‌شود */
export type Practice = (hit: VideoHit, cues?: Seg[], part?: string) => void;

const PREFS = 'wb_video_watch_v1';
const faNum = (n: number | string) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const savedSubs = (hit: VideoHit): Cue[] => {
  const p = hit.src === 'youtube' ? parseTranscript(cachedSubs(hit.id)?.srt || '') : null;
  return p?.kind === 'timed' ? p.segs.map(s => ({ start: s.start, end: s.end, text: s.de })) : [];
};

export const VideoWatch: React.FC<{ hit: VideoHit; onBack: () => void; onPractice: Practice }> = ({ hit, onBack, onPractice }) => {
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
  const lines = useMemo(() => toSentences(raw), [raw]);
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
        playerVars: { playsinline: 1, rel: 0, cc_load_policy: cues.length ? 0 : 1, cc_lang_pref: 'de', hl: 'de', start: startAt },
        events: {
          onReady: () => { if (!dead) { yt.current = p; driver.current = youTubeDriver(p); applyRate(); } },
          onError: (e: any) => setNote(ytErrorMessage(Number(e?.data))),
        },
      });
      timer = window.setInterval(save, 5000);
    }).catch(() => setNote('پخش‌کنندهٔ یوتیوب بارگذاری نشد.'));
    return () => { dead = true; driver.current = null; yt.current = null; clearInterval(timer); save(); try { p?.destroy(); } catch { /* ignore */ } if (box.current) box.current.innerHTML = ''; };
  }, [hit]);

  useEffect(() => {
    if (hit.src !== 'mediathek') return;
    if (!hit.subs) { setNote('این ویدیو زیرنویس ندارد.'); return; }
    let live = true;
    fetch(hit.subs).then(r => { if (!r.ok) throw 0; return r.text(); })
      .then(t => { if (!live) return; const c = parseSubs(t); setCues(c); if (!c.length) setNote('زیرنویس خوانده نشد.'); })
      .catch(() => live && setNote('سرور اصلی اجازهٔ دریافت زیرنویس را نداد.'));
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
      if (end >= 0 && (st.current.auto || n.once === end)) {
        d.pause();
        n.once = -1; n.held = end; n.heldAt = now;
      } else if (n.held >= 0 && (now - n.heldAt > 0.35 || n.heldAt - now > 0.5)) n.held = -1;
      setIdx(n.held >= 0 ? n.held : segIndexAt(st.current.lines, now + 0.1));
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lines]);

  /** once = فقط همین جمله پخش شود و بایستد */
  const playLine = (i: number, once = false) => {
    const d = driver.current, s = lines[i];
    if (!d || !s) return;
    nav.current = { prev: s.start, floor: i, once: once ? i : -1, held: -1, heldAt: 0 };
    setIdx(i);
    d.seek(s.start); applyRate();
    d.play().catch(() => undefined);
  };

  const cur = lines[idx];
  useFa();
  const fa = cur ? getFa(cur.de) : '';
  const [faErr, setFaErr] = useState('');
  // ترجمه فقط برای جملهٔ فعلی و بعدی؛ در کش مشترک متن پادکست می‌ماند
  useEffect(() => {
    if (!prefs.fa || !cur || faErr) return;
    const t = window.setTimeout(() => {
      translateOne(cur.de)
        .then(() => { const next = lines[idx + 1]; if (next) return translateOne(next.de); })
        .catch((e: any) => setFaErr(e?.message || 'ترجمه ناموفق بود'));
    }, 250);
    return () => clearTimeout(t);
  }, [cur?.de, prefs.fa, faErr]);

  const tap = (word: string, sentence: string) => {
    const playing = hit.src === 'youtube' ? yt.current?.getPlayerState?.() === 1 : !!video.current && !video.current.paused;
    driver.current?.pause();
    window.dispatchEvent(new CustomEvent(OPEN_LOOKUP_EVENT, { detail: { word, sentence, onClosed: playing ? () => void driver.current?.play()?.catch(() => undefined) : undefined } }));
  };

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

  const sentences = useMemo(() => lines.map(l => l.de), [lines]);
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

  return (
    <div className="space-y-3 text-right min-w-0" dir="rtl">
      <div className="flex items-center justify-between gap-2">
        <button data-no-ico type="button" data-back onClick={onBack} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
        <div className="flex items-center gap-2 min-w-0">
          {saved && <FolderSelect id={vid(hit)} />}
          <button data-no-ico type="button" aria-pressed={!!saved} onClick={() => toggleSave(hit)} className="h-9 px-3 shrink-0 flex items-center gap-1.5 rounded-full bg-primary-soft text-primary text-xs font-bold"><Star size={16} fill={saved ? 'currentColor' : 'none'} />{saved ? 'ذخیره شد' : 'ذخیره'}</button>
        </div>
      </div>
      {hit.src === 'youtube' ? (
        <div className="w-full aspect-video rounded-xl overflow-hidden mx-auto md:max-w-[calc(38dvh*16/9)] [&>iframe]:w-full [&>iframe]:h-full" ref={box} />
      ) : (
        <video ref={video} className="w-full rounded-xl mx-auto md:max-h-[38dvh]" src={hit.video} controls playsInline onLoadedMetadata={e => { if (startAt) e.currentTarget.currentTime = startAt; applyRate(); }}
          onPause={e => keep(e.currentTarget.currentTime, e.currentTarget.duration)}
          onTimeUpdate={e => { const v = e.currentTarget; if (Date.now() - lastSave.current > 5000) { lastSave.current = Date.now(); keep(v.currentTime, v.duration); } }} />
      )}

      {lines.length > 0 && (
        <>
          {(prefs.de || prefs.fa) && (
            <div className={`${card} !p-3 min-h-[5rem] space-y-1`}>
              {prefs.de && (
                <p dir="ltr" className="text-left text-lg font-bold leading-8 break-words">
                  {cur ? <ClickableWords text={cur.de} onWord={w => tap(w, cur.de)} /> : '…'}
                </p>
              )}
              {prefs.fa && cur && (
                <p data-no-lookup dir="rtl" className="text-sm text-muted leading-7">
                  {fa || (faErr ? <button data-no-ico type="button" onClick={() => setFaErr('')} className="text-danger font-bold">{faErr} دوباره امتحان کن</button> : 'در حال ترجمه…')}
                </p>
              )}
            </div>
          )}
          <div className="rounded-xl bg-sunken p-2 space-y-2">
            <div className="flex items-center justify-center gap-3" dir="ltr">
              <button data-no-ico type="button" aria-label="جملهٔ قبل" disabled={idx <= 0} onClick={() => playLine(idx - 1)} className={round}><SkipBack size={18} /></button>
              <button data-no-ico type="button" aria-label="تکرار جمله" disabled={idx < 0} onClick={() => playLine(idx, true)} className={round}><Repeat size={18} /></button>
              <button data-no-ico type="button" aria-label="جملهٔ بعد" disabled={idx >= last} onClick={() => playLine(idx + 1)} className={round}><SkipForward size={18} /></button>
              <span className="text-2xs text-muted min-w-12 text-center">{faNum(idx + 1)}/{faNum(lines.length)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button data-no-ico type="button" aria-pressed={prefs.auto} onClick={() => set({ auto: !prefs.auto })} className={chip(prefs.auto)}>توقف بعد از هر جمله</button>
              <button data-no-ico type="button" aria-pressed={prefs.de} onClick={() => set({ de: !prefs.de })} className={chip(prefs.de)}>آلمانی</button>
              <button data-no-ico type="button" aria-pressed={prefs.fa} onClick={() => { setFaErr(''); set({ fa: !prefs.fa }); }} className={chip(prefs.fa)}>فارسی</button>
            </div>
            <div role="group" aria-label="سرعت پخش" className="grid grid-cols-4 gap-1.5" dir="ltr">
              {RATES.map(r => <button data-no-ico key={r} type="button" aria-pressed={prefs.rate === r} onClick={() => set({ rate: r })} className={`${chip(prefs.rate === r)} !shrink !px-1`}>{r}×</button>)}
            </div>
          </div>
        </>
      )}

      {hit.src === 'youtube' && (
        <>
          <p className="text-2xs text-muted leading-5">
            {lines.length ? 'برای ترجمه روی کلمه‌های زیرنویس پایین بزن؛ کلمه‌های داخل پخش‌کنندهٔ یوتیوب لمس‌پذیر نیستند.' : 'کلمه‌های داخل پخش‌کنندهٔ یوتیوب لمس‌پذیر نیستند. برای زیرنویس لمسی، زیرنویس زمان‌دار آلمانی را اضافه کن.'}
          </p>
          {adding
            ? <SubtitleFetcher ytId={hit.id} hasText={false} onText={addSubs} timedOnly />
            : <button data-no-ico type="button" onClick={() => { if (lines.length) { dropSubs(hit.id); setCues([]); } setAdding(true); }} className={chip(false)}>{lines.length ? 'تعویض زیرنویس' : 'افزودن زیرنویس آلمانی'}</button>}
        </>
      )}

      <p dir="ltr" className="text-sm font-bold text-left break-words">{hit.title}</p>
      <a className="text-2xs text-primary underline" href={hit.page} target="_blank" rel="noreferrer">منبع اصلی: {hit.by}</a>
      <FollowButton hit={hit} />
      {note && <p className="text-2xs text-muted">{note}</p>}

      {lines.length > 0 && (
        <div className={`${card} !p-3 space-y-2`}>
          <p className="text-xs font-extrabold">تمرین شدوئینگ از یک بازه</p>
          {rangeRow('از', from, pickFrom)}
          {rangeRow('تا', to, pickTo)}
          <button data-no-ico type="button" className={`${btnPrimary} w-full py-3`} onClick={() => onPractice(hit, cuesInRange(raw, lines, from, to), whole ? '' : `${from + 1}–${to + 1}`)}>
            🎙️ ساخت تمرین شدوئینگ ({whole ? 'همهٔ جمله‌ها' : `جملهٔ ${faNum(from + 1)} تا ${faNum(to + 1)}`})
          </button>
        </div>
      )}
      {!lines.length && hit.src === 'youtube' && (
        <button data-no-ico type="button" className={`${btnPrimary} w-full py-3`} onClick={() => onPractice(hit)}>🎙️ ساخت تمرین شدوئینگ</button>
      )}

      {lines.length > 0 && (
        <div ref={list} className="relative max-h-72 overflow-y-auto overscroll-contain space-y-1">
          {lines.map((s, i) => (
            <div key={i} data-i={i} dir="ltr" className={`flex gap-2 p-2 rounded-xl text-left text-sm ${i === idx ? 'bg-primary-soft font-bold' : 'text-muted'}`}>
              <button data-no-ico type="button" onClick={() => playLine(i)} aria-label={`پخش از جملهٔ ${i + 1}`} className="shrink-0 w-7 h-7 rounded-full border border-line flex items-center justify-center text-primary"><Play size={12} /></button>
              <p className="min-w-0 flex-1 leading-7 break-words">{prefs.de ? <ClickableWords text={s.de} onWord={w => tap(w, s.de)} /> : '•••'}</p>
            </div>
          ))}
        </div>
      )}

      {lines.length > 0
        ? <VideoSmart key={sentences[0] + sentences.length} sentences={sentences} />
        : !loadingSubs && <p className="rounded-2xl border border-line bg-card p-3 text-xs leading-6">این ویدیو زیرنویس زمان‌دار ندارد؛ برآورد سختی، فهرست واژه‌های تازه و کوییز فقط با زیرنویس آلمانی کار می‌کنند.</p>}
    </div>
  );
};
