/**
 * ShadowingTrainer.tsx — تب «Shadowing» زیر تمرین‌ها (کنار Hören و Sprechen)
 *
 * اصل طراحی: صدا همیشه ضبط واقعیِ انسان است (فایل خودت، لینک فایل، یا ویدیوی یوتیوب با پخش‌کنندهٔ رسمی).
 * این تب عمداً از متن صدا نمی‌سازد؛ خروجی TTS مصنوعی است و برای Shadowing فایده ندارد.
 *
 * جریان: کتابخانه → افزودن کلیپ (فایل یا لینک + زیرنویس/متن) → بازبینی جمله‌ها (جمع‌شده) → تمرین جمله‌به‌جمله → پایان
 *  • پخش هر جمله پس از پایان خودکار می‌ایستد تا نوبت تکرار تو باشد («فقط تماشا» توقف را خاموش می‌کند)
 *  • سرعت ۰٫۵× / ۰٫۷۵× / ۱× با حفظ زیروبمی
 *  • تکرار با میکروفون → درصد تطابق و رنگ هر واژه؛ برای کلیپ بدون متن: ضبط و پخش صدای خودت
 *  • لمس هر واژهٔ آلمانی ترجمه می‌دهد و به کتابخانه اضافه می‌کند (لایهٔ سراسری برنامه)
 */
import { usableFa, withFa } from '../utils/shadowFa';
import { PodcastPicker } from './PodcastPicker';
import { HANDOFF_EVENT, peekHandoff, takeHandoff, findTranscript, inRange, markDone, rangeLabel, type Episode, type Range } from '../utils/podcasts';
import { aiName, transcribe } from '../utils/whisper';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play, Repeat, Repeat1, RotateCcw, SkipBack, SkipForward, Mic, Square, Trash2, Pencil, Plus, Eye, EyeOff, Merge, ChevronDown, FolderOpen, Sparkles, Link2, X, Search, Settings, ArrowDown, ArrowUp, Timer, MonitorPlay } from 'lucide-react';
import { PlayButton, SkipButton } from './Transport';
import type { Word } from '../types';
import { ExerciseHeader } from './ExerciseHeader';
import { IconBtn } from './IconBtn';
import { LevelChips, LEVEL_LIST, useLevel } from './LevelChips';
import { GenreChips } from './GenreChips';
import { genreLabel, resolveCat, useCats } from '../utils/shadowCats';
import { PitchCompare } from './PitchCompare';
import { SkillQuestTimer } from './SkillQuestTimer';
import { card, cardStack, chip, inp, btnPrimary } from './ui';
import { askConfirm, showToast } from '../utils/feedback';
import { recognizeOnce } from '../utils/pronunciationScore';
import { recordPractice } from '../utils/practiceTracker';
import { fixSegs, parseTranscript, titleFromFileName, type ParsedTranscript, type Seg } from '../utils/shadowSubtitles';
import { alignLines, segIndexAt, segmentBySilence } from '../utils/shadowSegmenter';
import { chunkSegs, chunkText } from '../utils/shadowChunk';
import { markTokens, normToken, type MarkResult } from '../utils/shadowScore';
import { analyzeMedia, probeDuration, type WaveData } from '../utils/shadowWave';
import { fetchMediaBlob, fetchYouTubeTitle, fileNameFromUrl, fixedWindows, isHttpUrl, kindFromUrlOrType, parseYouTubeId, splitSeg } from '../utils/shadowSource';
import { htmlDriver, loadYouTubeApi, youTubeDriver, ytErrorMessage, RATES, type MediaDriver } from '../utils/shadowDriver';
import { VideoHub } from './VideoHub';
import { FolderSelect, VideoLibrary } from './VideoLibrary';
import type { VideoHit } from '../utils/videoSearch';
import { findSameClip } from '../utils/videoSubs';
import { AHEAD, getFa } from '../utils/podFa';
import { getTrEngine, googleLines } from '../utils/faTranslate';
import { PublicLibrary } from './PublicLibrary';
import { publishClip } from '../utils/shadowLibrary';
import { removeClipId } from '../utils/shadowStore';
import { FullScreen } from './FullScreen';
import { ModalBackdrop } from './ModalBackdrop';
import { subsFa, autoFa } from '../utils/shadowFa';
import { PeekWords } from './PeekWords';
import { FsSubtitle } from './FsSubtitle';
import { VideoSmart } from './VideoSmart';
import { wordHits, type WordPlay } from '../utils/wordHits';
import { cueContext } from '../utils/separable';
import { cleanToken } from './WordLookup';
import { FaRead, READ_HL, readIndex } from '../utils/readWord';
import { AddSubtitle } from './AddSubtitle';
import { SubtitleFetcher } from './SubtitleFetcher';
import { googleStream } from '../utils/faTranslate';
import { PersianSubtitleTools } from './PersianSubtitleTools';
import { fetchSubs, getSubKey } from '../utils/shadowFetchSubs';
import { transcribeWithGemini, ShadowAiError } from '../utils/shadowAI';
import { ShadowingCropper, ZoomFrame, VideoShowBar, type VideoActions } from './ShadowingCropper';
import { useVideoFullscreen } from '../utils/useVideoFullscreen';
import {
  learnedCount, loadClips, mediaDelete, mediaGet, mediaPut, newClipId, packPeaks, saveClips, unpackPeaks, upsertClip,
  type ShadowClip, type ShadowGenre, type ShadowRating, type ShadowSource
} from '../utils/shadowStore';

type View = 'library' | 'import' | 'edit' | 'play' | 'done' | 'review';
/** مکث کوچک بعد از مرز جمله تا انتهای واژهٔ آخر بریده نشود */
const TAIL = 0.08;
const SHOW_KEY = 'wb_shadow_show_v1';
const STRICT_KEY = 'wb_shadow_strict_v1';
type ShowMode = 'always' | 'after' | 'hidden';

const faNum = (n: number | string) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lsGet = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const r2 = (n: number) => Math.round(n * 100) / 100;

/** فرم‌های شناخته‌شدهٔ واژه‌های کتابخانه (ریشه، صرف، جمع، …) برای تشخیص «واژهٔ جدید» */
function buildKnown(words: Word[]): { known: Set<string>; hard: Set<string> } {
  const known = new Set<string>();
  const hard = new Set<string>();
  const add = (form: string | undefined, isHard: boolean) => {
    if (!form) return;
    form.split(/[|,/;]/).forEach(p => {
      const t = normToken(p.replace(/\[[^\]]*\]|\([^)]*\)|\*/g, ' ').trim().split(/\s+/).pop() || '');
      if (t.length >= 2) { known.add(t); if (isHard) hard.add(t); }
    });
  };
  for (const w of words) {
    const isHard = (w.bad || 0) > 3;
    add(w.de, isHard); add(w.pl, isHard); add(w.prat, isHard); add(w.perf, isHard);
    add(w.conj, isHard); add(w.komparativ, isHard); add(w.superlativ, isHard);
    add(w.imperativDu, isHard); add(w.imperativIhr, isHard); add(w.imperativSie, isHard);
  }
  return { known, hard };
}

/* ───────────────────────── نمودار موج ───────────────────────── */
const Wave: React.FC<{
  peaks?: number[]; segs: Seg[]; cur: number; t: number; duration: number; onSeek: (time: number) => void;
}> = ({ peaks, segs, cur, t, duration, onSeek }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext('2d');
    if (!g) return;
    g.scale(dpr, dpr);
    g.clearRect(0, 0, W, H);
    g.fillStyle = getComputedStyle(c).color;
    const dur = duration || 1;
    const s = segs[cur];
    if (peaks && peaks.length) {
      const bw = W / peaks.length;
      peaks.forEach((p, i) => {
        const time = ((i + 0.5) / peaks.length) * dur;
        const inCur = s && time >= s.start && time <= s.end;
        g.globalAlpha = time <= t ? 1 : inCur ? 0.65 : 0.3;
        const h = Math.max(2, p * (H - 8));
        g.fillRect(i * bw + 0.5, (H - h) / 2, Math.max(1, bw - 1.5), h);
      });
    } else {
      // بدون نمودار (یوتیوب / پخش مستقیم): بلوک‌های جمله‌ها
      segs.forEach((sg, i) => {
        g.globalAlpha = i === cur ? 1 : 0.3;
        g.fillRect((sg.start / dur) * W, H / 2 - 8, Math.max(2, ((sg.end - sg.start) / dur) * W - 1), 16);
      });
    }
    g.globalAlpha = 1;
    g.fillRect((t / dur) * W - 1, 0, 2, H);
  }, [peaks, segs, cur, t, duration]);
  return (
    <canvas
      ref={ref}
      className="w-full h-9 rounded-lg text-primary"
      onPointerDown={e => {
        const r = e.currentTarget.getBoundingClientRect();
        onSeek(((e.clientX - r.left) / r.width) * (duration || 1));
      }}
    />
  );
};

/* ───────────────────────── منبع و صحنهٔ پخش ───────────────────────── */
type MediaState = 'loading' | 'ok' | 'missing';

/** فایل محلی از IndexedDB، لینک مستقیم (stream) یا یوتیوب (بدون فایل) */
const useMediaSource = (clip: ShadowClip) => {
  const [src, setSrc] = useState<string | null>(null);
  const [state, setState] = useState<MediaState>('loading');
  const [nonce, setNonce] = useState(0);
  const s = clip.source;
  const key = s ? (s.type === 'youtube' ? `y:${s.id}` : `u:${s.url}:${s.stream ? 1 : 0}`) : 'f';
  useEffect(() => {
    if (s?.type === 'youtube') { setSrc(null); setState('ok'); return; }
    if (s?.type === 'url' && s.stream) { setSrc(s.url); setState('ok'); return; }
    let alive = true; let u = '';
    setState('loading');
    mediaGet(clip.id).then(b => {
      if (!alive) return;
      if (!b) { setState('missing'); setSrc(null); return; }
      u = URL.createObjectURL(b); setSrc(u); setState('ok');
    });
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip.id, key, nonce]);
  return { src, state, reload: () => setNonce(n => n + 1) };
};

interface StageProps {
  clip: ShadowClip; src: string | null;
  onDriver: (d: MediaDriver | null) => void; onEnded: () => void; onError: (msg: string) => void;
  fill?: boolean;
  tools?: boolean;
  actions?: VideoActions;
}
const MediaStage: React.FC<StageProps> = ({ clip, src, onDriver, onEnded, onError, fill, tools, actions }) => {
  const cb = useRef({ onDriver, onEnded, onError });
  cb.current = { onDriver, onEnded, onError };
  const ytId = clip.source?.type === 'youtube' ? clip.source.id : null;
  const elRef = useRef<HTMLMediaElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (ytId || !src) return;
    const el = elRef.current;
    if (!el) return;
    cb.current.onDriver(htmlDriver(el));
    return () => cb.current.onDriver(null);
  }, [ytId, src]);

  useEffect(() => {
    if (!ytId) return;
    let cancelled = false;
    let player: any = null;
    loadYouTubeApi().then(YT => {
      const box = boxRef.current;
      if (cancelled || !box) return;
      const host = document.createElement('div');
      box.appendChild(host);
      player = new YT.Player(host, {
        videoId: ytId, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => { if (!cancelled) cb.current.onDriver(youTubeDriver(player)); },
          onStateChange: (e: any) => { if (e?.data === 0) cb.current.onEnded(); },
          onError: (e: any) => cb.current.onError(ytErrorMessage(Number(e?.data))),
        },
      });
    }).catch(() => cb.current.onError('بارگذاری پخش‌کنندهٔ یوتیوب ممکن نشد؛ اینترنت را چک کن.'));
    return () => {
      cancelled = true;
      cb.current.onDriver(null);
      try { player?.destroy?.(); } catch { /* ignore */ }
      if (boxRef.current) boxRef.current.innerHTML = '';
    };
  }, [ytId]);

  if (ytId) return (
    <ZoomFrame key={ytId} fill={fill} tools={tools} actions={actions} initialHeight={null} autoClass="md:max-w-[calc(38dvh*16/9)] lg:max-w-[calc(max(16rem,100dvh-25rem)*16/9)]">
      <div ref={boxRef} className="w-full h-full" />
    </ZoomFrame>
  );
  const common = { src: src || undefined, preload: 'auto' as const, onEnded: () => cb.current.onEnded(), onError: () => { if (src) cb.current.onError('پخش فایل/لینک ممکن نشد (قالب پشتیبانی نمی‌شود یا لینک بسته است).'); } };
  return clip.kind === 'video'
    ? <ShadowingCropper
        fill={fill}
        tools={tools}
        actions={actions}
        videoSrc={src || ''}
        onDriver={d => cb.current.onDriver(d)}
        onEnded={() => cb.current.onEnded()}
        onError={m => cb.current.onError(m)}
      />
    : <audio ref={elRef as React.Ref<HTMLAudioElement>} {...common} className="hidden" />;
};

/* ───────────────────────── صفحهٔ اصلی ───────────────────────── */
interface Props { onClose?: () => void; onBack?: () => void; words?: Word[]; initialLink?: string; /** دقیقه‌ها؛ با دادن آن، ساخت تمرین خودکار شروع می‌شود */ initialRange?: Range; startImport?: boolean; /** تب «ویدیو»: فهرست بزرگ + پخش مستقیم تمام‌صفحه */ videoTab?: boolean; onShadowing?: () => void }

export const ShadowingTrainer: React.FC<Props> = ({ onClose, onBack, words = [], initialLink = '', initialRange, startImport, videoTab, onShadowing }) => {
  /** ویدیویی که قبلاً اضافه شده، دوباره ساخته نمی‌شود */
  const [existing] = useState(() => {
    const id = parseYouTubeId(initialLink);
    return id ? loadClips().find(c => c.source?.type === 'youtube' && c.source.id === id && (initialRange && rangeLabel(initialRange) ? c.title.endsWith(rangeLabel(initialRange)) : !c.title.endsWith(' min)')))?.id || null : null;
  });
  const [view, setView] = useState<View>(existing ? 'play' : initialLink || startImport ? 'import' : 'library');
  const [clips, setClips] = useState<ShadowClip[]>(() => loadClips());
  const [activeId, setActiveId] = useState<string | null>(existing);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pub, setPub] = useState(false);
  /** کلیپ‌های لینک‌دار خودکار به کتابخانهٔ عمومی می‌روند */
  const share = (c: ShadowClip) => { if (c.source?.type === 'url' && c.source.tv) return; publishClip(c).then(r => {
    if (r === 'login') showToast('برای آمدن در کتابخانهٔ عمومی وارد حساب شو', true);
    if (r === 'error') showToast('در کتابخانهٔ عمومی ثبت نشد', true);
  }); };
  const active = clips.find(c => c.id === activeId) || null;

  const [gear, setGear] = useState(false);
  const [queue, setQueue] = useState<{ id: string; i: number }[]>([]);
  const [qi, setQi] = useState(0);
  const hardItems = clips.flatMap(c => c.segs.map((_, i) => ({ id: c.id, i })).filter(({ i }) => {
    const p = c.prog?.[i];
    return !!p && !p.learned && (p.learned === false || !!p.tries);
  }));
  const item = queue[qi];
  const qClip = item ? clips.find(c => c.id === item.id) : undefined;
  const nextReview = () => {
    if (qi + 1 < queue.length) { setQi(qi + 1); return; }
    recordPractice(1); showToast('مرور تمام شد'); setView('library');
  };
  const refresh = useCallback(() => setClips(loadClips()), []);
  const persist = useCallback((clip: ShadowClip) => { setClips(upsertClip(clip)); }, []);

  const [info, setInfo] = useState(false);
  const [watch, setWatch] = useState<VideoHit | null>(null);
  // صفحهٔ جستجو داخل خود صفحه باز می‌شود؛ پس از بالا شروع شود، نه از جای اسکرول فهرست
  useEffect(() => { if (videoTab && view === 'import') window.scrollTo(0, 0); }, [videoTab, view]);
  const back = () => {
    if (startImport && view === 'import' && onBack) { onBack(); return; }
    // از YouGlish آمده‌ایم: فلشِ صفحهٔ ورود مستقیم به همان‌جا برمی‌گردد
    if (initialLink && onClose && (view === 'import' || (view === 'play' && activeId === existing))) { onClose(); return; }
    setView(view === 'done' && !videoTab ? 'play' : 'library');
  };
  const titles: Record<View, string> = { library: 'Shadowing', import: 'کلیپ جدید', edit: 'ویرایش جمله‌ها', play: active?.title || 'Shadowing', done: 'پایان تمرین', review: 'مرور جمله‌های سخت' };

  return (
    <>
    {/* تب «ویدیو»: صفحهٔ جستجو تمام‌قد نیست تا هدر برنامه و تب‌های پایین دیده بمانند */}
    <FullScreen on={view === 'play' || view === 'review' || (!!videoTab && view !== 'library' && view !== 'import')} onClose={back}>
    <div className="space-y-3 text-right" dir="rtl">
      {!(videoTab && view === 'library') && <SkillQuestTimer kind="speaking" />}
      {videoTab && view === 'library' ? null : (
      <div className={view === 'play' || view === 'review' ? 'sticky top-0 z-30 bg-page h-14 flex items-center' : ''}>
      <ExerciseHeader
        title={videoTab && view === 'import' ? (watch ? 'ویدیو' : 'جستجوی ویدیو') : titles[view]}
        onClose={view === 'library' ? onClose : undefined}
        onBack={view === 'library' ? onBack : back}
        onHelp={() => setHelpOpen(h => !h)}
        trailing={view === 'import' && <IconBtn title="اطلاعات منابع" onClick={() => setInfo(true)}><b className="text-primary">!</b></IconBtn>}
        className={view === 'play' || view === 'review' ? 'w-full !my-0 [&_h3]:truncate' : ''}
      />
      </div>
      )}
      {info && <ModalBackdrop onClose={() => setInfo(false)} className="bg-black/50 flex items-center justify-center p-4"><div className={`${card} max-w-md text-xs leading-6 text-ink`} dir="rtl">ویدیوها مستقیم از سرور ناشر پخش می‌شوند و دانلود نمی‌شوند. با «ساخت تمرین» فقط لینک و متن جمله‌ها در تمرین‌های خودت ذخیره می‌شود. همهٔ حقوق متعلق به ناشر است؛ فقط برای یادگیری شخصی. فهرست تلویزیون: MediathekViewWeb. یوتیوب: <a className="underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">شرایط استفاده</a> · <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">حریم خصوصی Google</a></div></ModalBackdrop>}
      {helpOpen && (
        <ModalBackdrop onClose={() => setHelpOpen(false)} className="bg-black/50 flex items-center justify-center p-4"><div className={`${card} text-xs leading-6 space-y-1.5 max-w-md max-h-[85dvh] overflow-y-auto text-ink`} dir="rtl">
          <p><b>کلید یوتیوب (جستجو):</b> در console.cloud.google.com پروژه بساز، YouTube Data API v3 را Enable کن، از Credentials یک API key بساز و در تب «جستجو» ذخیره کن.</p>
          <p><b>کلید زیرنویس (از جمله فارسی):</b> در supadata.ai ثبت‌نام کن و کلید رایگان را در بخش زیرنویس ذخیره کن. اگر ویدیو زیرنویس فارسی نداشت، دستی وارد کن یا ترجمهٔ هوش مصنوعی را تأیید کن.</p>
          <div className="font-extrabold text-sm">Shadowing چیست و چطور کار می‌کند؟</div>
          <p>جمله را از صدای یک گوینده می‌شنوی، پخش خودکار در پایان جمله می‌ایستد و تو همان را با همان ریتم و لحن تکرار می‌کنی.</p>
          <p><b>منبع صدا:</b> فایل از گوشی، لینک مستقیم فایل صوتی/ویدیویی (mp3، mp4، …) یا لینک یوتیوب. تب Shadowing از متنِ تنها صدا نمی‌سازد، چون صدای مصنوعی برای تقلید مناسب نیست.</p>
          <p><b>یوتیوب:</b> ویدیو با پخش‌کنندهٔ رسمی خود یوتیوب پخش می‌شود (دانلود نمی‌شود)، پس جمله‌ها باید از متن زمان‌دار بیایند: «Show transcript» یوتیوب را کپی کن، یا دکمهٔ «گرفتن متن با هوش مصنوعی» را بزن.</p>
          <p><b>زیرنویس:</b> SRT/VTT یا متن زمان‌دار → جمله‌های دقیق. فقط متن ساده (هر خط یک جمله) هم می‌شود؛ مرز جمله‌ها از مکث‌های صدا پیدا می‌شود (برای فایل/لینک دانلودشده).</p>
          <p><b>ذخیره:</b> فایل رسانه فقط روی همین دستگاه می‌ماند؛ متن‌ها، لینک‌ها و پیشرفت در پشتیبان و ابر هم هستند. کلیپ‌های لینک‌دار (عنوان، لینک، جمله‌ها) در کتابخانهٔ عمومی برای همه دیده می‌شوند.</p>
        </div></ModalBackdrop>
      )}
      {view === 'library' && !videoTab && (<>
        <div className="grid grid-cols-3 gap-1.5">
          {[false, true].map(v => (
            <button key={String(v)} type="button" aria-pressed={pub === v} onClick={() => setPub(v)} className={`rounded-xl border py-2 text-2xs font-bold ${pub === v ? 'border-primary text-primary' : 'border-line text-muted'}`}>{v ? 'کتابخانهٔ عمومی' : 'تمرین‌های من'}</button>
          ))}
          <button type="button" disabled={!hardItems.length} onClick={() => { setQueue(hardItems); setQi(0); setView('review'); }} className="rounded-xl border border-line py-2 text-2xs font-bold text-primary disabled:opacity-40">مرور جملات سخت ({faNum(hardItems.length)})</button>
        </div>
      </>)}
      {view === 'library' && pub && <PublicLibrary mine={clips} onAdd={c => { persist(c); showToast('به تمرین‌های من اضافه شد'); }} />}
      {view === 'review' && qClip && (
        <>
          <div className="text-2xs text-muted flex justify-between">
            <span>{faNum(qi + 1)} از {faNum(queue.length)} · {qClip.title}</span>
            <button type="button" onClick={nextReview} className="text-primary font-bold">رد کردن</button>
          </div>
          <PlayView gear={gear} onGearOpen={() => setGear(true)} onGearClose={() => setGear(false)} key={`${qClip.id}-${item.i}`} only={item.i} clip={qClip} words={words} onChange={persist} onFinish={nextReview} onEdit={() => { setActiveId(qClip.id); setView('edit'); }} />
        </>
      )}
      {videoTab && view === 'library' && (
        <VideoLibrary onShadowing={onShadowing} clips={clips} onWatch={h => { setWatch(h); setView('import'); }} onClip={id => { setActiveId(id); setView('play'); }}
          renderClips={list => <Library video clips={list} onOpen={id => { setActiveId(id); setView('play'); }} onEdit={() => {}} onNew={() => {}} onDelete={() => {}} extra={c => <FolderSelect id={`clip:${c.id}`} />} />} />
      )}
      {view === 'library' && !pub && !videoTab && (
        <Library
          clips={clips}
          onOpen={id => { setActiveId(id); setView('play'); }}
          onEdit={id => { setActiveId(id); setView('edit'); }}
          onNew={() => setView('import')}
          onDelete={async id => {
            const c = clips.find(x => x.id === id);
            if (!c) return;
            if (!(await askConfirm('حذف کلیپ', `«${c.title}» حذف شود؟`, 'حذف'))) return;
            await mediaDelete(id);
            removeClipId(id);
            saveClips(clips.filter(x => x.id !== id));
            refresh();
          }}
        />
      )}
      {view === 'import' && (
        <ImportView searchOnly={videoTab} watch={watch} onExit={() => { setWatch(null); setView('library'); }} initialLink={initialLink} initialRange={initialRange} onCreated={(clip, play) => { persist(clip); share(clip); setActiveId(clip.id); setView(play ? 'play' : 'edit'); }} />
      )}
      {view === 'edit' && active && (
        <EditView clip={active} onSave={c => { persist(c); share(c); showToast('ذخیره شد'); setView('play'); }} />
      )}
      {view === 'play' && active && (
        <PlayView autoFs={videoTab} onExitFs={videoTab ? () => setView('library') : undefined} gear={gear} onGearOpen={() => setGear(true)} onGearClose={() => setGear(false)} clip={active} words={words} onChange={persist} onFinish={() => setView('done')} onEdit={() => setView('edit')} />
      )}
      {view === 'done' && active && (
        <DoneView
          clip={active}
          onRate={(r: ShadowRating) => persist({ ...active, rating: r })}
          onAgain={() => setView('play')}
          onBack={() => setView('library')}
        />
      )}
    </div>
    </FullScreen>
    {videoTab && view === 'library' && createPortal(
      <button data-no-ico data-pod-fab type="button" aria-label="جستجوی ویدیو" onClick={() => { setWatch(null); setView('import'); }}
        className="wb-glass wb-glass-accent fixed z-[35] right-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:right-[calc(var(--wb-nav-w,270px)+2.75rem)] md:bottom-4 w-12 h-12 rounded-full flex items-center justify-center active:scale-95">
        <Search size={20} />
      </button>,
      document.body,
    )}
    </>
  );
};

/* ───────────────────────── کتابخانه ───────────────────────── */
const clipIcon = (c: ShadowClip) => (c.source?.type === 'youtube' ? '📺' : c.kind === 'video' ? '🎬' : '🎧');

const Library: React.FC<{
  clips: ShadowClip[]; onOpen: (id: string) => void; onEdit: (id: string) => void; onNew: () => void; onDelete: (id: string) => void; video?: boolean; extra?: (c: ShadowClip) => React.ReactNode;
}> = ({ clips, onOpen, onEdit, onNew, onDelete, video, extra }) => {
  const [lvl, setLvl] = useLevel('wb_shadow_lvl');
  const [q, setQ] = useState('');
  const [genreRaw, setGenre] = useLevel('wb_shadow_genre');
  const genre = genreRaw as ShadowGenre | '';
  const cats = useCats();
  const wanted = resolveCat(genre, cats);
  const shown = clips.filter(c => (!lvl || c.lvl === lvl) && (!wanted || resolveCat(c.genre, cats) === wanted) && (video || c.title.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <div className="space-y-3">
      {!video && <input dir="auto" type="search" className={inp} value={q} onChange={e => setQ(e.target.value)} placeholder="جستجو در تمرین‌ها" />}
      {clips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <LevelChips value={lvl} onChange={setLvl} all label={false} />
          <GenreChips value={genre} onChange={setGenre} all />
        </div>
      )}
      {clips.length > 0 && !shown.length && <div className="text-xs text-muted text-center py-4">{video ? 'ویدیویی با این فیلتر نیست.' : 'تمرینی با این فیلتر نیست. با دکمهٔ ✏️ می‌توانی نوع و سطح هر کلیپ را تعیین کنی.'}</div>}
      {clips.length === 0 && (
        <div className={`${card} text-center text-sm text-muted space-y-1 py-8`}>
          <div className="text-3xl">🎙️</div>
          <div className="font-bold text-ink">هنوز کلیپی نداری</div>
          <div className="text-xs">یک فایل یا لینک با صدای طبیعی اضافه کن؛ جمله‌ها را یکی‌یکی می‌شنوی و تکرار می‌کنی.</div>
        </div>
      )}
      <div className={video ? 'grid gap-3 lg:grid-cols-2 pb-16' : 'contents'}>
      {shown.map(c => {
        const thumb = `${video ? 'w-48 max-w-[52%]' : 'w-24'} aspect-video rounded-lg flex-shrink-0`;
        const done = learnedCount(c);
        return (
          <div key={c.id} className={`${card} flex items-center gap-3 ${extra ? 'flex-wrap' : ''}`}>
            <button type="button" onClick={() => onOpen(c.id)} className="flex-1 min-w-0 text-right flex items-center gap-3">
              {c.source?.type === 'youtube'
                ? <img src={`https://i.ytimg.com/vi/${c.source.id}/mqdefault.jpg`} alt="" loading="lazy" className={`${thumb} object-cover bg-sunken`} />
                : video && c.kind === 'video' && c.source?.type === 'url' && c.source.stream
                  ? <video src={`${c.source.url}#t=5`} preload="metadata" muted playsInline tabIndex={-1} className={`${thumb} object-cover bg-black pointer-events-none`} />
                  : <span className={`${thumb} bg-primary-soft flex items-center justify-center ${video ? 'text-4xl' : 'text-xl'}`}>{clipIcon(c)}</span>}
              <span className="min-w-0 flex-1">
                <span className={`font-bold text-sm ${video ? 'line-clamp-3' : 'block truncate'}`} dir="auto">{c.title}</span>
                <span className="block text-2xs text-muted mt-0.5">
                  {c.lvl && <b className="text-primary ml-1.5">{c.lvl}</b>}{c.genre && <span className="ml-1.5">{genreLabel(c.genre)}</span>}{faNum(done)} از {faNum(c.segs.length)} جمله{c.duration ? ` · ${fmt(c.duration)}` : ''}
                </span>
                <span className="block h-1.5 rounded-full bg-sunken overflow-hidden mt-1"><span className="block h-full bg-emerald-500" style={{ width: `${c.segs.length ? (done / c.segs.length) * 100 : 0}%` }} /></span>
              </span>
            </button>
            {!video && <>
            <IconBtn title="ویرایش جمله‌ها" onClick={() => onEdit(c.id)}><Pencil size={16} className="text-primary" /></IconBtn>
            <IconBtn title="حذف" danger onClick={() => onDelete(c.id)}><Trash2 size={16} /></IconBtn>
            </>}
            {extra?.(c)}
          </div>
        );
      })}
      </div>
    </div>
  );
};

/* ───────────────────────── افزودن کلیپ ───────────────────────── */
const NO_TEXT_WARN = 'چون متن وارد نکردی، موقع Shadowing هم متنی نمایش داده نمی‌شود و ارزیابی تلفظ هم ممکن نیست؛ فقط می‌شنوی و صدای خودت را ضبط و با گوینده مقایسه می‌کنی. ادامه بدهم؟';

type SourceTab = 'file' | 'url' | 'youtube' | 'search' | 'podcast';
const SOURCE_TABS: [SourceTab, string, string][] = [['file', '📁', 'فایل'], ['url', '🔗', 'لینک فایل'], ['youtube', '▶️', 'لینک یوتیوب'], ['search', '🔎', 'جستجو'], ['podcast', '🎙', 'پادکست']];

const ImportView: React.FC<{ onCreated: (c: ShadowClip, play?: boolean) => void; initialLink?: string; initialRange?: Range; searchOnly?: boolean; watch?: VideoHit | null; onExit?: () => void }> = ({ onCreated, initialLink = '', initialRange, searchOnly, watch, onExit }) => {
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState(initialLink);
  const [title, setTitle] = useState('');
  const [lvl, setLvl] = useState('');
  const [genre, setGenre] = useState<ShadowGenre | ''>('');
  const [text, setText] = useState('');
  const [faText, setFaText] = useState('');
  const [merge, setMerge] = useState(true);
  const [busy, setBusy] = useState('');
  const ytId = parseYouTubeId(link);
  const [tab, setTab] = useState<SourceTab>(() => (searchOnly ? 'search' : peekHandoff('shadow') ? 'podcast' : parseYouTubeId(initialLink) ? 'youtube' : initialLink ? 'url' : 'file'));
  /** هر منبع جداست؛ با عوض کردن تب، فایل/لینک تب قبلی پنهان باقی نمی‌ماند */
  const switchTab = (t: SourceTab) => { if (t === tab) return; setTab(t); setFile(null); setLink(''); };
  const changeLink = (v: string) => {
    setLink(v); if (v) setFile(null);
    if (tab === 'url' && parseYouTubeId(v)) setTab('youtube');
  };
  const textStep = React.useRef<HTMLDivElement>(null);

  const pickText = async (f: File | undefined) => {
    if (!f) return;
    try { setText(await f.text()); } catch { showToast('فایل متن خوانده نشد', true); }
  };

  const aiFill = async () => {
    if (!ytId && !file) { showToast('اول لینک یوتیوب بگذار یا فایل را انتخاب کن', true); return; }
    setBusy('در حال گرفتن متن با هوش مصنوعی (ممکن است یک دقیقه طول بکشد)…');
    try {
      const out = await transcribeWithGemini(ytId ? { youtubeUrl: link.trim() } : { blob: file as File });
      setText(out);
      showToast('متن زمان‌دار پر شد؛ بررسی کن و «ساخت جمله‌ها» را بزن');
    } catch (e: any) {
      showToast(e instanceof ShadowAiError ? e.message : 'گرفتن متن ناموفق بود', true);
    } finally { setBusy(''); }
  };

  /** مرز جمله‌ها: زیرنویس زمان‌دار ← مکث‌های صدا (+ خطوط متن) ← تقسیم مساوی (با تأیید) */
  const makeSegs = async (parsed: ParsedTranscript, wave: WaveData | null, duration: number): Promise<{ segs: Seg[]; note: string } | null> => {
    if (parsed.kind === 'timed') return { segs: fixSegs(merge ? chunkSegs(parsed.segs) : parsed.segs, duration), note: '' };
    if (wave) {
      const auto = segmentBySilence(wave.frames, wave.frameSec, duration, merge ? { minSilence: 0.35, maxSeg: 7 } : {});
      if (parsed.kind === 'plain') {
        const r = alignLines(auto, merge ? parsed.lines.flatMap(chunkText) : parsed.lines);
        return { segs: r.segs, note: r.exact ? '' : 'تعداد جمله‌ها با مکث‌های صدا نخواند؛ مرزها را در صفحهٔ بعد بازبینی کن.' };
      }
      return { segs: auto, note: '' };
    }
    if (duration > 0) {
      const ok = await askConfirm('تقسیم مساوی', 'برای این منبع تشخیص مرز جمله‌ها از روی صدا ممکن نیست. جمله‌ها به بازه‌های ۸ ثانیه‌ای تقسیم شوند؟ بعداً با ویرایش و دکمهٔ + اصلاحشان کن.', 'تقسیم کن', 'primary');
      if (!ok) return null;
      let segs = fixedWindows(duration);
      if (parsed.kind === 'plain') segs = alignLines(segs, merge ? parsed.lines.flatMap(chunkText) : parsed.lines).segs;
      return { segs, note: 'مرزها تقریبی‌اند؛ در صفحهٔ بعد اصلاح کن.' };
    }
    showToast('مرز جمله‌ها قابل تشخیص نبود؛ زیرنویس زمان‌دار لازم است.', true);
    return null;
  };

  const oneStep = useRef(false);
  const finish = (clip: ShadowClip, note: string) => {
    const p = parseTranscript(text);
    const fa = p.kind === 'plain' ? usableFa(clip.segs, merge ? p.lines.flatMap(chunkText) : p.lines, faText) : faText;
    onCreated({ ...clip, segs: withFa(clip.segs, fa) }, oneStep.current); if (note) showToast(note);
  };

  const buildFromBlob = async (blob: Blob, name: string, source: ShadowSource | undefined, parsed: ParsedTranscript, sig?: AbortSignal) => {
    const kind = kindFromUrlOrType(name, blob.type);
    setBusy('در حال تحلیل صدا…');
    const wave = await analyzeMedia(blob);
    const duration = wave?.duration || await probeDuration(blob, kind);
    const r = await makeSegs(parsed, wave, duration);
    if (!r || sig?.aborted) return;
    if (!r.segs.length) { showToast('جمله‌ای پیدا نشد؛ زیرنویس را بررسی کن', true); return; }
    const id = newClipId();
    setBusy('در حال ذخیره فایل…');
    if (!(await mediaPut(id, blob))) { showToast('ذخیرهٔ فایل در مرورگر ممکن نشد (حافظه یا حالت خصوصی).', true); return; }
    if (sig?.aborted) return; // کلیپ لغوشده باز نشود
    finish({
      id, title: title.trim() || titleFromFileName(name), lvl, genre, kind, mime: blob.type || '', size: blob.size,
      duration, createdAt: Date.now(), segs: r.segs, prog: {}, peaks: wave ? packPeaks(wave.peaks) : undefined, source,
    }, r.note);
  };

  const buildFromUrl = async (url: string, parsed: ParsedTranscript, name = '', sig?: AbortSignal) => {
    setBusy('در حال دریافت فایل از لینک…');
    const got = await fetchMediaBlob(url, p => !sig?.aborted && setBusy(p == null ? 'در حال دریافت فایل از لینک…' : `در حال دریافت فایل… ${faNum(p)}٪`));
    if (sig?.aborted) return;
    if (got.ok) { await buildFromBlob(got.blob, name ? `${name.replace(/\./g, ' ')}.mp3` : fileNameFromUrl(url) || url, { type: 'url', url }, parsed, sig); return; }
    if (got.reason === 'size') throw new Error('فایل بزرگ‌تر از ۲۰۰ مگابایت است.');
    if (got.reason === 'type') throw new Error('این لینک فایل صوتی/ویدیویی نیست (صفحهٔ وب است). لینک مستقیم فایل را بگذار، مثلاً آدرسی که به .mp3 یا .mp4 ختم می‌شود.');
    if (got.reason === 'http') throw new Error(`لینک باز نشد (کد ${got.status}).`);
    // سرور مبدأ دانلود از مرورگر را مجاز نکرده (CORS) → پخش مستقیم
    const kind = kindFromUrlOrType(url);
    setBusy('در حال بررسی لینک…');
    const duration = await probeDuration(url, kind);
    if (!duration) throw new Error('این لینک قابل پخش نیست. لینک مستقیم فایل mp3/mp4 لازم است (نه صفحهٔ وب)، و باید با https شروع شود.');
    const r = await makeSegs(parsed, null, duration);
    if (!r || sig?.aborted) return;
    finish({
      id: newClipId(), title: title.trim() || name || titleFromFileName(fileNameFromUrl(url)) || 'کلیپ لینک', lvl, genre, kind, mime: '', size: 0,
      duration, createdAt: Date.now(), segs: r.segs, prog: {}, source: { type: 'url', url, stream: true },
    }, 'سرور این لینک دانلود را مجاز نکرده؛ مستقیم پخش می‌شود (بدون نمودار موج). ' + r.note);
  };

  const buildYouTube = async (id: string, url: string, parsed: ParsedTranscript) => {
    if (parsed.kind !== 'timed') return;
    setBusy('در حال آماده‌سازی…');
    const t = title.trim() || (await fetchYouTubeTitle(url)) || 'ویدیوی یوتیوب';
    const part = initialRange && id === parseYouTubeId(initialLink) ? initialRange : null;
    const lines = part ? inRange(parsed.segs, part) : parsed.segs;
    if (!lines.length) { showToast('در این بازه جمله‌ای نیست؛ دقیقه‌ها را تغییر بده', true); return; }
    const segs = fixSegs(merge ? chunkSegs(lines) : lines, 0);
    if (!segs.length) { showToast('جمله‌ای پیدا نشد؛ متن زمان‌دار را بررسی کن', true); return; }
    finish({
      id: newClipId(), title: t + (part ? rangeLabel(part) : ''), lvl, genre, kind: 'video', mime: '', size: 0, duration: 0, createdAt: Date.now(),
      segs, prog: {}, source: { type: 'youtube', id, url },
    }, '');
  };

  /** ویدیوی تلویزیون: پخش مستقیم از ناشر + جمله‌ها از زیرنویس خودش؛ یوتیوب: مسیر معمول یوتیوب */
  /** پادکست: فقط متن خود ناشر؛ با زمان → ساخت مستقیم، بی‌زمان یا نبودن متن → مرحلهٔ ۲ */
  const job = useRef<AbortController | null>(null);
  const cancelEpisode = () => { job.current?.abort(); setBusy(''); };
  const buildFromEpisode = async (ep: Episode, range: Range) => {
    const { signal } = (job.current = new AbortController());
    try {
      const name = ep.title + rangeLabel(range);
      // اگر قبلاً ساخته شده، همان کلیپ با پیشرفتش باز می‌شود
      const old = loadClips().find(c => (c.source?.type === 'url' && c.source.url === ep.url && c.title === name) || c.title === aiName(ep, range));
      const prior = old || loadClips().find(c => (c.source?.type === 'url' && c.source.url === ep.url) || c.title.startsWith(ep.title));
      if (prior) {
        if (await askConfirm('قبلاً ساخته شده', 'از این پادکست قبلاً تمرین Shadowing ساخته شده. می‌خواهی وارد همان تمرین شوی؟', 'ورود به تمرین')) { markDone(ep); onCreated(prior, true); return; }
        // همان بازه دوباره ساخته نمی‌شود تا تمرین تکراری نشود
        if (old || !await askConfirm('ساخت تمرین تازه', 'یک تمرین تازه از این قسمت (مثلاً بازهٔ دیگر) ساخته شود؟', 'بساز')) return;
      }
      setBusy('در حال پیدا کردن متن ناشر…');
      const found = await findTranscript(ep);
      if (signal.aborted) return;
      if (!found) { // فقط وقتی ناشر هیچ متنی ندارد
        setBusy('ناشر متن ندارد؛ در حال متن‌کردن با Whisper (چند ده ثانیه)…');
        const ai = await transcribe(ep, range, signal);
        if (signal.aborted) return;
        const title = aiName(ep, range).replace(/\./g, ' ');
        await buildFromBlob(ai.audio, `${title}.mp3`, undefined, parseTranscript(ai.srt), signal);
        if (!signal.aborted) markDone(ep);
        return;
      }
      if (found?.timed) {
        const parsed = parseTranscript(found.text);
        if (parsed.kind !== 'timed') return;
        const segs = inRange(parsed.segs, range);
        if (!segs.length) { showToast('در این بازه جمله‌ای نیست؛ دقیقه‌ها را تغییر بده', true); return; }
        await buildFromUrl(ep.url, { kind: 'timed', segs }, name, signal);
        if (!signal.aborted) markDone(ep);
        return;
      }
      setTab('url'); setFile(null); setLink(ep.url); setTitle(name); setText(found?.text || '');
      showToast(found
        ? 'متن پیدا شد (بدون زمان). بخش‌های اضافه را پاک کن و «ساخت جمله‌ها» را بزن'
        : 'ناشر متنی نگذاشته؛ اگر متن را داری در مرحلهٔ ۲ بچسبان', !found);
      setTimeout(() => textStep.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } catch (e: any) { if (!signal.aborted) showToast(e?.message || 'افزودن پادکست ناموفق بود', true); }
    finally { if (!signal.aborted) setBusy(''); }
  };

  // قسمتی که از تب «پادکست» فرستاده شده
  React.useEffect(() => {
    if (searchOnly) return;
    let t = 0;
    const run = () => { t = window.setTimeout(() => { const h = takeHandoff('shadow'); if (h) { setTab('podcast'); void buildFromEpisode(h.ep, h.range); } }, 0); };
    run();
    window.addEventListener(HANDOFF_EVENT, run);
    return () => { window.clearTimeout(t); window.removeEventListener(HANDOFF_EVENT, run); };
  }, []);

  const buildFromHit = (hit: VideoHit, cues?: Seg[], part?: string) => {
    if (!cues) { // یوتیوب بدون زیرنویس: مسیر دستی
      setTab('youtube'); setFile(null); setTitle(hit.title); setLink(hit.page);
      setTimeout(() => textStep.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
      return;
    }
    const segs = fixSegs(chunkSegs(cues), 0);
    if (!segs.length || (hit.src === 'mediathek' && !hit.video)) { showToast('جمله‌ای در زیرنویس پیدا نشد', true); return; }
    const source: ShadowSource = hit.src === 'youtube'
      ? { type: 'youtube', id: hit.id, url: hit.page }
      : { type: 'url', url: hit.video!, stream: true, tv: true };
    const name = part ? `${hit.title} · ${part}` : hit.title;
    const old = findSameClip(loadClips(), source, name, segs);
    if (old) { onCreated(old, true); return; }
    onCreated({
      id: newClipId(), title: name, lvl, genre, kind: 'video', mime: '', size: 0, duration: 0, createdAt: Date.now(),
      segs: segs.map(s => { const fa = getFa(s.de); return fa ? { ...s, fa } : s; }), prog: {}, source,
    }, true);
  };

  /** چسباندن لینک → گرفتن خودکار زیرنویس → شروع تمرین */
  const quickStart = async () => {
    if (!ytId) return;
    setBusy('در حال گرفتن زیرنویس…');
    try {
      let out: string;
      if (getSubKey()) {
        const r = await fetchSubs(ytId);
        if (r.lang && !r.lang.startsWith('de')) throw new Error('زیرنویس آلمانی برای این ویدیو پیدا نشد.');
        out = r.srt;
      } else out = await transcribeWithGemini({ youtubeUrl: link.trim() });
      setText(out);
      oneStep.current = true;
      await buildYouTube(ytId, link.trim(), parseTranscript(out));
    } catch (e: any) {
      showToast(e?.message || 'گرفتن زیرنویس ناموفق بود؛ از مرحلهٔ ۲ استفاده کن', true);
    } finally { oneStep.current = false; setBusy(''); }
  };

  const autoRan = useRef(false);
  React.useEffect(() => {
    if (!initialRange || !ytId || autoRan.current) return;
    autoRan.current = true;
    void quickStart();
  }, []);

  const build = async () => {
    const url = link.trim();
    if (!file && !url) { showToast('فایل را انتخاب کن یا لینک بگذار', true); return; }
    if (url && !ytId && !isHttpUrl(url)) { showToast('لینک معتبر نیست؛ باید با https:// شروع شود', true); return; }
    const parsed = parseTranscript(text);
    if (ytId && parsed.kind !== 'timed') {
      showToast('برای لینک یوتیوب، متن باید زمان داشته باشد (مثل «۰:۰۴ جمله»). «Show transcript» یوتیوب را بچسبان یا «گرفتن متن با هوش مصنوعی» را بزن.', true);
      return;
    }
    if (parsed.kind === 'empty' && !(await askConfirm('بدون متن', NO_TEXT_WARN, 'ادامه', 'primary'))) return;
    try {
      if (ytId) await buildYouTube(ytId, url, parsed);
      else if (file) await buildFromBlob(file, file.name, undefined, parsed);
      else await buildFromUrl(url, parsed);
    } catch (e: any) {
      showToast(e?.message || 'ساخت کلیپ انجام نشد', true);
    } finally { setBusy(''); }
  };

  return (
    <div className={cardStack}>
      <div className="space-y-2">
        {searchOnly && tab !== 'search' && <button type="button" onClick={() => switchTab('search')} className="text-sm font-bold text-primary">→ بازگشت به نتایج جستجو</button>}
        {!searchOnly && <><div className="text-xs font-bold">۱. منبع صدا را انتخاب کن</div>
        <div className="grid grid-cols-5 gap-1">
          {SOURCE_TABS.map(([id, icon, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => switchTab(id)}
              className={`rounded-xl border py-2 text-2xs font-bold leading-5 ${tab === id ? 'border-primary bg-primary-soft text-primary' : 'border-line text-muted'}`}>
              <span className="block text-base" aria-hidden>{icon}</span>{label}
            </button>
          ))}
        </div></>}
        {tab === 'file' && <>
        <label className={`block rounded-2xl border-2 border-dashed p-2 text-center cursor-pointer transition-colors ${file ? 'border-primary bg-primary-soft' : 'border-primary/50 hover:bg-primary-soft'}`}>
          {file
            ? <><div className="text-sm font-extrabold text-primary break-all" dir="auto">{file.name}</div><div className="text-2xs text-muted mt-0.5">برای تغییر فایل دوباره بزن</div></>
            : <><div className="text-sm font-extrabold text-primary">برای انتخاب فایل صوتی یا ویدیویی اینجا بزن</div><div className="text-2xs text-muted mt-0.5">mp3 · m4a · mp4 · mov · wav …</div></>}
          <input
            type="file" className="hidden"
            accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.mp4,.mov,.m4v,.webm"
            onChange={e => { const f = e.target.files?.[0] || null; setFile(f); if (f) { setLink(''); if (!title) setTitle(titleFromFileName(f.name)); } }}
          />
        </label>
        <div className="text-2xs text-muted leading-5">فایل فقط روی همین دستگاه ذخیره می‌شود و جایی ارسال نمی‌شود.</div>
        </>}
        {(tab === 'url' || tab === 'youtube') && (
          <div className="relative">
            <Link2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              dir="ltr" className={`${inp} !pr-9`} inputMode="url"
              placeholder={tab === 'youtube' ? 'لینک ویدیوی یوتیوب' : 'لینک مستقیم mp3 / mp4'}
              value={link} onChange={e => changeLink(e.target.value)}
            />
          </div>
        )}
        {(tab === 'url' || tab === 'youtube') && <>
        {ytId && (
          <button type="button" onClick={quickStart} disabled={!!busy} className={`${btnPrimary} w-full py-3 disabled:opacity-50`}>{busy || 'گرفتن زیرنویس و شروع تمرین'}</button>
        )}
        {link.trim() && (
          <div className="text-2xs text-muted leading-5">
            {ytId
              ? 'یوتیوب: با پخش‌کنندهٔ رسمی پخش می‌شود و دانلود نمی‌شود؛ پس متن زمان‌دار لازم است (پایین).'
              : isHttpUrl(link) ? 'لینک مستقیم: اگر سرور اجازه دهد فایل دانلود و ذخیره می‌شود (با نمودار موج)، وگرنه مستقیم پخش می‌شود.' : 'لینک باید با https:// شروع شود.'}
          </div>
        )}
        </>}
        {tab === 'podcast' && <PodcastPicker action="🎤 تمرین Shadowing" busy={busy} onPick={buildFromEpisode} onCancel={cancelEpisode} />}
        {tab === 'search' && <>
          <VideoHub onPractice={buildFromHit} initial={watch} onExit={onExit} fab={searchOnly} />
        </>}
      </div>
      {tab !== 'search' && tab !== 'podcast' && <>
      <div className="grid grid-cols-1 gap-2">
        <input dir="auto" className={inp} placeholder="عنوان کلیپ (اختیاری)" value={title} onChange={e => setTitle(e.target.value)} />
        <LevelChips value={lvl} onChange={setLvl} levels={LEVEL_LIST} all={false} label="سطح (اختیاری)" extra={[{ value: '', label: 'بدون سطح' }]} />
        <div className="text-2xs font-bold text-muted">نوع (اختیاری)</div>
        <GenreChips value={genre} onChange={setGenre} />
      </div>
      <div ref={textStep} className="space-y-1">
        <div className="text-xs font-bold">۲. زیرنویس یا متن (توصیه‌شده)</div>
        {ytId && <SubtitleFetcher ytId={ytId} existing={text} hasText={!!text.trim()} onText={setText} />}
        <textarea
          dir="ltr" rows={6} className={`${inp} font-mono text-xs`} value={text} onChange={e => setText(e.target.value)}
          placeholder={'SRT / VTT یا متن کپی‌شده از Show transcript یوتیوب:\n0:04  Entschuldigung, mein Auto steht drin.\n0:07  Könnten Sie mir helfen?\n\nیا فقط جمله‌ها، هر خط یکی (برای فایل/لینک دانلودشده).'}
        />
        <PersianSubtitleTools ytId={ytId || ''} de={text} fa={faText} onText={setFaText} merge={merge} auto />
        <textarea dir="rtl" rows={4} className={`${inp} text-xs`} value={faText} onChange={e => setFaText(e.target.value)} placeholder="زیرنویس فارسی (اختیاری): SRT یا هر خط یک جمله" />
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-2xs text-primary font-bold underline cursor-pointer">
            انتخاب فایل زیرنویس (.srt .vtt .txt)
            <input type="file" accept=".srt,.vtt,.txt,text/*" className="hidden" onChange={e => pickText(e.target.files?.[0])} />
          </label>
          {(ytId || file) && (
            <button type="button" disabled={!!busy} onClick={aiFill} className="text-2xs font-bold text-primary flex items-center gap-1 underline">
              <Sparkles size={13} /> گرفتن متن با هوش مصنوعی
            </button>
          )}
          <label className="text-2xs flex items-center gap-1.5 mr-auto">
            <input type="checkbox" checked={merge} onChange={e => setMerge(e.target.checked)} />
            جمله‌ها را کوتاه و مناسب شدوئینگ کن
          </label>
        </div>
      </div>
      <button type="button" disabled={(!file && !link.trim()) || !!busy} onClick={build} className={`${btnPrimary} w-full py-3`}>
        {busy || 'ساخت جمله‌ها'}
      </button>
      </>}
    </div>
  );
};

/* ───────────────────────── بازبینی / ویرایش جمله‌ها ───────────────────────── */
const MissingMedia: React.FC<{ clip: ShadowClip; onAttached: () => void }> = ({ clip, onAttached }) => {
  const [busy, setBusy] = useState('');
  const url = clip.source?.type === 'url' ? clip.source.url : '';
  return (
    <div className={`${cardStack} text-sm`}>
      <div className="font-bold">فایل این کلیپ روی این دستگاه نیست</div>
      <div className="text-xs text-muted leading-6">متن و پیشرفت از پشتیبان/ابر آمده، ولی خودِ فایل فقط روی دستگاهی است که اضافه شده. همان فایل را دوباره انتخاب کن تا جمله‌ها و زمان‌ها همان بمانند.</div>
      {url && (
        <button
          type="button" disabled={!!busy} className={`${btnPrimary} w-full`}
          onClick={async () => {
            setBusy('در حال دریافت…');
            const g = await fetchMediaBlob(url, p => setBusy(p == null ? 'در حال دریافت…' : `در حال دریافت… ${faNum(p)}٪`));
            if (g.ok && (await mediaPut(clip.id, g.blob))) { showToast('فایل دریافت شد'); onAttached(); }
            else showToast('دریافت از لینک ممکن نشد؛ فایل را دستی انتخاب کن', true);
            setBusy('');
          }}
        >{busy || 'دریافت دوباره از لینک'}</button>
      )}
      <input type="file" accept="audio/*,video/*" className="text-xs" onChange={async e => {
        const f = e.target.files?.[0];
        if (!f) return;
        if (await mediaPut(clip.id, f)) { showToast('فایل افزوده شد'); onAttached(); } else showToast('ذخیرهٔ فایل ممکن نشد', true);
      }} />
    </div>
  );
};

const EditView: React.FC<{ clip: ShadowClip; onSave: (c: ShadowClip) => void }> = ({ clip, onSave }) => {
  const [segs, setSegs] = useState<Seg[]>(clip.segs);
  // ترجمهٔ خودکار گوگل در پس‌زمینه؛ فقط کادرهای خالی پر می‌شوند
  useEffect(() => {
    if (lsGet(`wb_shadow_noai_${clip.id}`, '')) return;
    let on = true;
    void googleStream(clip.segs.filter(s => s.de.trim() && !s.fa).map(s => s.de), m => {
      if (!on) return false;
      setSegs(a => a.map(s => (!s.fa && m.has(s.de) ? { ...s, fa: m.get(s.de) } : s)));
      return true;
    });
    return () => { on = false; };
  }, [clip.id]);
  const [title, setTitle] = useState(clip.title);
  const [lvl, setLvl] = useState(clip.lvl);
  const [genre, setGenre] = useState<ShadowGenre | ''>(clip.genre || '');
  const [open, setOpen] = useState(false);
  const [stageErr, setStageErr] = useState('');
  const { src, state, reload } = useMediaSource(clip);
  const dRef = useRef<MediaDriver | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); dRef.current?.pause(); }, []);

  const playRange = (s: Seg) => {
    const d = dRef.current;
    if (!d) { showToast('پخش‌کننده هنوز آماده نیست', true); return; }
    if (timer.current) clearInterval(timer.current);
    d.seek(s.start); d.setRate(1); d.play().catch(() => undefined);
    timer.current = window.setInterval(() => {
      if (d.time() >= s.end + TAIL) { d.pause(); if (timer.current) clearInterval(timer.current); }
    }, 60);
  };
  const upd = (i: number, patch: Partial<Seg>) => setSegs(a => a.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const num = (v: string, fallback: number) => { const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? Math.max(0, r2(n)) : fallback; };
  /** «+» زیر هر جمله: همان جمله را (زمان و متن) نصف می‌کند؛ هر چندبار */
  const splitAt = (i: number) => setSegs(a => { const [x, y] = splitSeg(a[i]); return [...a.slice(0, i), x, y, ...a.slice(i + 1)]; });

  const save = () => {
    const clean = segs.filter(s => s.end - s.start >= 0.2).sort((a, b) => a.start - b.start);
    if (!clean.length) { showToast('دست‌کم یک جمله لازم است', true); return; }
    const same = JSON.stringify(clean.map(s => [s.start, s.end, s.de])) === JSON.stringify(clip.segs.map(s => [s.start, s.end, s.de]));
    // اگر کاربر فارسی را پاک کرده، دوباره خودکار پر نشود
    if (clip.segs.some(s => s.fa) && !clean.some(s => s.fa)) lsSet(`wb_shadow_noai_${clip.id}`, '1');
    onSave({ ...clip, title: title.trim() || clip.title, lvl, genre, segs: clean, prog: same ? clip.prog : {}, updatedAt: Date.now() });
  };


  if (state === 'missing') return <MissingMedia clip={clip} onAttached={reload} />;

  return (
    <div className="space-y-3">
      <div className={cardStack}>
        <input dir="auto" className={inp} value={title} onChange={e => setTitle(e.target.value)} placeholder="عنوان" />
        <LevelChips value={lvl} onChange={setLvl} all={false} label={false} extra={[{ value: '', label: 'بدون سطح' }]} />
        <GenreChips value={genre} onChange={setGenre} />
      </div>

      <button
        type="button" className="w-full rounded-xl py-2 text-xs font-bold border border-primary text-primary"
        onClick={() => {
          const next = chunkSegs(segs);
          if (next.length === segs.length) { showToast('جمله‌ها همین حالا کوتاه‌اند'); return; }
          setSegs(next); setOpen(true);
          showToast('جمله‌ها کوتاه شدند؛ بررسی کن و «ذخیره» را بزن');
        }}
      >✂️ کوتاه‌کردن جمله‌ها</button>

      <AddSubtitle ytId={clip.source?.type === 'youtube' ? clip.source.id : ''} duration={clip.duration} segs={segs} onApply={s => { setSegs(s); setOpen(true); }} />

      <button
        type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className={`${card} w-full flex items-center justify-between text-sm font-bold`}
      >
        <span>جمله‌ها ({faNum(segs.length)}) <span className="text-2xs font-normal text-muted">— برای بازبینی و اصلاح بزن</span></span>
        <ChevronDown size={18} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="space-y-2">
          <MediaStage clip={clip} src={src} onDriver={d => { dRef.current = d; }} onEnded={() => undefined} onError={setStageErr} />
          {stageErr && <div className="text-xs text-danger">{stageErr}</div>}
          <div className="text-2xs text-muted leading-5">▶ همان بازه را پخش می‌کند. اگر ابتدا یا انتهای جمله بریده می‌شود، شروع/پایان را کمی تغییر بده. دکمهٔ + زیر هر جمله آن را (هم زمان، هم متن) به دو نیم می‌شکند؛ هر چندبار که لازم باشد.</div>
          <div className="max-h-[55dvh] overflow-y-auto overscroll-contain space-y-2">
          {segs.map((s, i) => (
            <React.Fragment key={i}>
              <div className={`${card} space-y-2`}>
                <div className="flex items-center gap-2">
                  <span className="text-2xs font-bold text-muted w-6">{faNum(i + 1)}</span>
                  <IconBtn title="پخش این جمله" onClick={() => playRange(s)}><Play size={16} className="text-primary" /></IconBtn>
                  <label className="text-2xs text-muted">شروع
                    <input type="number" step="0.1" min="0" dir="ltr" value={s.start} onChange={e => upd(i, { start: num(e.target.value, s.start) })} className={`${inp} !w-20 !py-1 mr-1`} />
                  </label>
                  <label className="text-2xs text-muted">پایان
                    <input type="number" step="0.1" min="0" dir="ltr" value={s.end} onChange={e => upd(i, { end: num(e.target.value, s.end) })} className={`${inp} !w-20 !py-1 mr-1`} />
                  </label>
                  <div className="mr-auto flex items-center gap-1.5">
                    {i < segs.length - 1 && (
                      <IconBtn title="ادغام با جملهٔ بعد" onClick={() => setSegs(a => [...a.slice(0, i), { start: a[i].start, end: a[i + 1].end, de: `${a[i].de} ${a[i + 1].de}`.trim(), fa: [a[i].fa, a[i + 1].fa].filter(Boolean).join(' ') || undefined }, ...a.slice(i + 2)])}><Merge size={16} className="text-primary" /></IconBtn>
                    )}
                    <IconBtn title="حذف جمله" danger onClick={() => setSegs(a => a.filter((_, k) => k !== i))}><Trash2 size={16} /></IconBtn>
                  </div>
                </div>
                <textarea dir="ltr" rows={2} className={inp} value={s.de} placeholder="متن آلمانی این جمله (خالی = فقط شنیدن و تکرار)" onChange={e => upd(i, { de: e.target.value })} />
                <textarea dir="rtl" rows={2} className={`${inp} text-xs`} value={s.fa || ''} placeholder="ترجمهٔ فارسی این جمله" onChange={e => upd(i, { fa: e.target.value || undefined })} />
              </div>
              <div className="flex justify-center">
                <button
                  type="button" aria-label={`شکستن جملهٔ ${faNum(i + 1)} به دو بخش`} title="شکستن این جمله به دو بخش"
                  onClick={() => splitAt(i)}
                  className="w-8 h-8 rounded-full border border-dashed border-primary text-primary flex items-center justify-center bg-card active:scale-95"
                ><Plus size={16} /></button>
              </div>
            </React.Fragment>
          ))}
          </div>
        </div>
      )}
      <button type="button" className={`${btnPrimary} w-full py-3`} onClick={save} >ذخیره و شروع تمرین ←</button>
    </div>
  );
};

/* ───────────────────────── تمرین جمله‌به‌جمله ───────────────────────── */
const PlayView: React.FC<{
  clip: ShadowClip; words: Word[]; onChange: (c: ShadowClip) => void; onFinish: () => void; onEdit: () => void; only?: number; gear: boolean; onGearOpen: () => void; onGearClose: () => void; autoFs?: boolean; onExitFs?: () => void;
}> = ({ clip, words, onChange, onFinish, onEdit, only, gear, onGearOpen, onGearClose, autoFs, onExitFs }) => {
  const { src, state, reload } = useMediaSource(clip);
  const dRef = useRef<MediaDriver | null>(null);
  const [ready, setReady] = useState(false);
  const [stageErr, setStageErr] = useState('');
  const [idx, setIdx] = useState(only ?? 0);
  const [mode, setMode] = useState<'shadow' | 'dict' | 'role'>('shadow');
  const [side, setSide] = useState(1);
  const [typed, setTyped] = useState('');
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [menu, setMenu] = useState<'rate' | 'reps' | 'gap' | null>(null);
  const [watchOnly, setWatchOnly] = useState(false);
  const [loop, setLoop] = useState(false);
  const [show, setShow] = useState<ShowMode>(() => (lsGet(SHOW_KEY, 'always') as ShowMode));
  const [strict, setStrict] = useState<number>(() => Number(lsGet(STRICT_KEY, '75')) || 75);
  const [res, setRes] = useState<(MarkResult & { heard: string }) | null>(null);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState('');
  const [peek, setPeek] = useState(false);
  const [showFa, setShowFa] = useState(false);
  const [subSize, setSubSize] = useState(() => { try { return Number(localStorage.getItem('wb_shadow_subsize')) || 1; } catch { return 1; } });
  const sizeBy = (d: number) => setSubSize(v => {
    const n = Math.round(Math.min(1.8, Math.max(0.7, v + d)) * 10) / 10;
    try { localStorage.setItem('wb_shadow_subsize', String(n)); } catch { /* ignore */ }
    return n;
  });
  const [faFail, setFaFail] = useState('');
  const onePending = useRef(new Map<string, Promise<void>>());
  const usedEye = useRef(false);
  const [rec, setRec] = useState<'idle' | 'rec'>('idle');
  const [reps, setReps] = useState(() => Number(lsGet('wb_shadow_reps_v1', '1')) || 1);
  const [gap, setGap] = useState(() => Number(lsGet('wb_shadow_gap_v1', '0')) || 0);
  const [round, setRound] = useState(0);
  const posKey = `wb_shadow_pos_${clip.id}`;
  const [resume, setResume] = useState(() => Number(lsGet(posKey, '0')) || 0);
  const autoRef = useRef(0);
  const roundRef = useRef(0);
  const abRef = useRef(false);
  const mine = useRef(new Map<number, string>());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finishRef = useRef(onFinish); finishRef.current = onFinish;
  const recRef = useRef<{ mr: MediaRecorder; stream: MediaStream; timer: number } | null>(null);
  const clipRef = useRef(clip); clipRef.current = clip;
  const st = useRef({ idx, watchOnly, loop, rate, reps, gap, mode, side });
  st.current = { idx, watchOnly, loop, rate, reps, gap, mode, side };
  const { known, hard } = useMemo(() => buildKnown(words), [words]);
  const peaks = useMemo(() => unpackPeaks(clip.peaks), [clip.peaks]);

  const off = clip.offset || 0;
  const segs = useMemo(() => off ? clip.segs.map(x => ({ ...x, start: Math.max(0, x.start + off), end: Math.max(0.2, x.end + off) })) : clip.segs, [clip.segs, off]);
  const segsRef = useRef(segs); segsRef.current = segs;
  useEffect(() => { if (idx > 0 && only === undefined) lsSet(posKey, String(idx)); }, [idx, posKey]);
  const seg = segs[Math.min(idx, segs.length - 1)];
  const hasText = !!seg?.de.trim();
  const dur = clip.duration || segs[segs.length - 1]?.end || 1;

  const handleDriver = useCallback((d: MediaDriver | null) => {
    dRef.current = d; setReady(!!d);
    if (d) {
      d.setRate(st.current.rate);
      const du = d.duration();
      if (du > 0 && !clipRef.current.duration) onChange({ ...clipRef.current, duration: du });
    }
  }, [onChange]);

  const clearAuto = useCallback(() => { clearTimeout(autoRef.current); autoRef.current = 0; abRef.current = false; audioRef.current?.pause(); }, []);
  const stopRec = useCallback(() => { const r = recRef.current; if (r && r.mr.state === 'recording') r.mr.stop(); }, []);
  const playMine = () => {
    const u = mine.current.get(st.current.idx);
    if (!u) return;
    audioRef.current?.pause();
    audioRef.current = new Audio(u);
    audioRef.current.play().catch(() => undefined);
  };

  /** «Neue Wörter»: پخش پشت‌سرهم جمله‌های دارای یک واژه */
  const wordQueue = useRef({ list: [] as number[], at: 0 });
  const [playingWord, setPlayingWord] = useState<WordPlay | null>(null);
  const stopWord = () => { wordQueue.current = { list: [], at: 0 }; setPlayingWord(null); };

  const playSeg = useCallback(async (i: number, n = 0, sound = false, queued = false) => {
    if (!queued) stopWord();
    clearAuto(); stopRec(); roundRef.current = n; setRound(n);
    const d = dRef.current;
    const s = segsRef.current[i];
    st.current.idx = i; setResume(0);
    setIdx(i); setStopped(false); setRes(null); setErr(''); setPeek(false); setShowFa(false); setTyped('');
    if (!d || !s) return;
    try {
      d.seek(Math.max(0, s.start)); setT(s.start);
      d.setRate(st.current.rate);
      d.setMuted(!sound && st.current.mode === 'role' && i % 2 === st.current.side);
      await d.play();
      setPlaying(true);
    } catch { setPlaying(false); }
  }, [clearAuto, stopRec]);

  /** پایان جمله: مقایسه با صدای من، تکرار ۳/۵ بار، یا مکث و رفتن خودکار به بعدی */
  const segEnd = () => {
    setStopped(true);
    if (abRef.current) { abRef.current = false; playMine(); return; }
    const { idx: i, reps: n, gap: g, rate: rt, watchOnly: wo } = st.current;
    const s = segsRef.current[i];
    const q = wordQueue.current;
    if (q.list.length) {
      clearTimeout(autoRef.current);
      autoRef.current = window.setTimeout(() => { autoRef.current = 0; nextWordRef.current(); }, 700);
      return;
    }
    if (autoRef.current || wo || !s) return;
    const again = roundRef.current + 1 < n;
    const role = st.current.mode === 'role' && only === undefined;
    if (!again && !g && !role) return;
    autoRef.current = window.setTimeout(() => {
      autoRef.current = 0;
      if (again) playSeg(i, roundRef.current + 1);
      else if (only === undefined && i < segsRef.current.length - 1) playSeg(i + 1);
      else { if (only === undefined) recordPractice(1); finishRef.current(); }
    }, role && !g ? 400 : ((s.end - s.start) / rt) * (g || 1) * 1000);
  };
  const segEndRef = useRef(segEnd); segEndRef.current = segEnd;
  const nextWord = () => {
    const q = wordQueue.current, i = q.list[q.at];
    if (i === undefined) { stopWord(); return; }
    q.at++;
    setPlayingWord(p => p && { ...p, at: q.at });
    void playSeg(i, 0, true, true);
  };
  const nextWordRef = useRef(nextWord); nextWordRef.current = nextWord;

  /** ترجمهٔ خودکار: اول زیرنویس فارسی خود ویدیو، بعد گوگل (تکه‌تکه). هوش مصنوعی به‌صورت خودکار اجرا نمی‌شود */
  const loadFa = async (alive: () => boolean) => {
    const missing = () => clipRef.current.segs.filter(x => x.de.trim() && !x.fa);
    const apply = (map: Map<string, string>) => {
      if (!alive()) return false;
      if (map.size) {
        const next = { ...clipRef.current, segs: clipRef.current.segs.map(x => !x.fa && map.has(x.de) ? { ...x, fa: map.get(x.de) } : x) };
        clipRef.current = next;
        onChange(next);
      }
      return true;
    };
    // اگر کاربر فارسی را پاک کرده، دوباره خودکار پر نشود
    if (lsGet(`wb_shadow_noai_${clip.id}`, '') || !missing().length) return;
    if (!apply(await subsFa(clipRef.current.segs, clip.source?.type === 'youtube' ? clip.source.id : undefined))) return;
    const left = await googleStream(missing().map(x => x.de), apply);
    if (left && alive()) showToast('ترجمهٔ فارسی ناتمام ماند؛ انجام‌شده‌ها حفظ شدند و دفعهٔ بعد ادامه پیدا می‌کند.', true);
  };
  useEffect(() => { let on = true; void loadFa(() => on); return () => { on = false; }; }, [clip.id]);

  /** ترجمهٔ چند جمله طبق موتور؛ آنچه در راه است دوباره درخواست نمی‌شود */
  const fetchFa = (list: Seg[], tr: (l: Seg[]) => Promise<Map<string, string>> = autoFa): Promise<unknown> => {
    const need = list.filter(x => x.de.trim() && !x.fa && !onePending.current.has(x.de));
    if (need.length) {
      const p = tr(need).then(map => {
        const cur = clipRef.current;
        if (cur.id !== clip.id) return;
        const next = { ...cur, segs: cur.segs.map(x => !x.fa && map.has(x.de) ? { ...x, fa: map.get(x.de) } : x) };
        clipRef.current = next;
        onChange(next);
      }).finally(() => need.forEach(x => onePending.current.delete(x.de)));
      need.forEach(x => onePending.current.set(x.de, p));
    }
    return Promise.all(list.map(x => onePending.current.get(x.de)));
  };

  // جملهٔ فعلی و چند جملهٔ بعد از پیش ترجمه می‌شوند
  useEffect(() => {
    // هوش مصنوعی و متنِ پاک‌شده توسط کاربر: فقط بعد از اینکه خودش چشم را زده باشد
    if (!usedEye.current && (getTrEngine() === 'ai' || lsGet(`wb_shadow_noai_${clip.id}`, ''))) return;
    // تا وقتی چشم را نزده، فقط گوگل (هوش مصنوعی خودکار اجرا نمی‌شود)
    void fetchFa(clipRef.current.segs.slice(idx, idx + AHEAD + 1), usedEye.current ? autoFa : l => googleLines(l.map(x => x.de))).catch(() => { /* با زدن چشم دوباره تلاش می‌شود */ });
  }, [idx, clip.id]);

  /** چشم: بدون سؤال */
  const oneFa = async (de: string) => {
    usedEye.current = true; setFaFail('');
    const at = Math.max(0, clipRef.current.segs.findIndex(x => x.de === de));
    try {
      await fetchFa(clipRef.current.segs.slice(at, at + AHEAD + 1));
      if (!clipRef.current.segs.find(x => x.de === de)?.fa) throw new Error('ترجمه ناموفق بود');
    } catch (e: any) { setFaFail(de); showToast(e?.message || 'ترجمه ناموفق بود', true); }
  };

  // حلقهٔ پخش: توقف دقیق در پایان جمله (rAF دقیق‌تر از timeupdate است)
  useEffect(() => {
    if (!playing) return;
    let raf = 0; let last = 0;
    const tick = () => {
      const d = dRef.current;
      if (d) {
        const cur = d.time();
        if (Math.abs(cur - last) > 0.04) { last = cur; setT(cur); }
        if (!clipRef.current.duration) { const du = d.duration(); if (du > 0) onChange({ ...clipRef.current, duration: du }); }
        const queued = wordQueue.current.list.length > 0;
        const i = st.current.idx, wo = !queued && st.current.watchOnly, lp = !queued && st.current.loop;
        const s = segsRef.current[i];
        if (s && cur >= s.end + TAIL) {
          if (wo) {
            const ni = segIndexAt(segsRef.current, cur);
            if (ni >= 0 && ni !== i) setIdx(ni);
          } else if (lp) { d.seek(s.start); }
          else { d.pause(); d.seek(s.end); setPlaying(false); setT(s.end); segEndRef.current(); return; }
        }
        if (d.ended()) { setPlaying(false); segEndRef.current(); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, onChange]);

  useEffect(() => { dRef.current?.setRate(rate); }, [rate, ready]);
  useEffect(() => () => {
    dRef.current?.pause();
    const r = recRef.current;
    if (r) { clearTimeout(r.timer); r.stream.getTracks().forEach(x => x.stop()); }
    clearAuto();
    mine.current.forEach(u => URL.revokeObjectURL(u));
  }, [clearAuto]);

  const pause = () => { stopWord(); clearAuto(); dRef.current?.pause(); setPlaying(false); };
  /** تمام‌صفحه: دکمه‌های ضبط/مقایسه/بعدی پیش‌فرض مخفی‌اند */
  const [fsMore, setFsMore] = useState(false);
  /** زیرنویس تمام‌صفحه: انتخاب DE / فا با عوض‌شدن جمله هم می‌ماند */
  const [fsSubs, setFsSubs] = useState(() => ({ de: lsGet('wb_shadow_fsde', '1') === '1', fa: lsGet('wb_shadow_fsfa', '1') === '1' }));
  const [fsPos, setFsPos] = useState(() => Number(lsGet('wb_shadow_fspos', '0')) || 0);
  /** با زدن پخش، دکمه‌ها و نتیجهٔ میکروفون از روی ویدیو برداشته می‌شوند */
  const closeFsPanel = () => { if (fs) { setFsMore(false); setRes(null); setErr(''); } };
  const toggle = () => {
    if (!ready) return;
    if (!playing) closeFsPanel();
    if (playing) pause();
    else if (stopped || !t) playSeg(idx);
    else dRef.current?.play().then(() => setPlaying(true)).catch(() => undefined);
  };

  const setProg = (i: number, patch: { learned?: boolean; best?: number; tries?: number }) => {
    const c = clipRef.current;
    const prev = c.prog?.[i] || {};
    onChange({ ...c, prog: { ...c.prog, [i]: { ...prev, ...patch } } });
  };

  const goNext = (learned?: boolean) => {
    if (learned !== undefined) setProg(idx, { learned });
    if (only !== undefined) { pause(); onFinish(); return; }
    if (idx >= segs.length - 1) { pause(); recordPractice(1); onFinish(); return; }
    playSeg(idx + 1);
  };
  const goPrev = () => { if (idx > 0) playSeg(idx - 1); };
  const hasVideo = clip.source?.type === 'youtube' || clip.kind === 'video';
  const fsRootRef = useRef<HTMLDivElement>(null);
  const { fs, enterFs, exitFs } = useVideoFullscreen(fsRootRef);
  /** نسبت تصویر برای کادر زیرنویس؛ ویدیوی عمودی در کادر مربع جا می‌گیرد */
  const [aspect, setAspect] = useState(16 / 9);
  useEffect(() => {
    const v = fs ? fsRootRef.current?.querySelector('video') : null;
    if (!v) { setAspect(16 / 9); return; }
    const read = () => { if (v.videoWidth && v.videoHeight) setAspect(Math.max(1, v.videoWidth / v.videoHeight)); };
    read();
    v.addEventListener('loadedmetadata', read);
    return () => v.removeEventListener('loadedmetadata', read);
  }, [fs, clip.id, src]);
  /** تب «ویدیو»: مستقیم تمام‌صفحه؛ بستن آن به فهرست برمی‌گردد */
  const wasFs = useRef(false);
  useEffect(() => { if (autoFs) enterFs(); }, [autoFs, enterFs]);
  useEffect(() => {
    if (fs) wasFs.current = true;
    else if (wasFs.current) { wasFs.current = false; onExitFs?.(); }
  }, [fs]);
  /** همان دکمه‌های تب «ویدیو»: پنهان‌کردن و اندازه */
  const [videoHidden, setVideoHidden] = useState(false);
  const [sizeTools, setSizeTools] = useState(false);
  const source = clip.source?.type === 'youtube' ? { url: `https://youtu.be/${clip.source.id}` } : undefined;
  const curRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = curRef.current; if (idx > 0 && el) { el.style.scrollMarginTop = window.matchMedia?.('(min-width: 1024px)').matches ? '0px' : `${(topRef.current?.offsetHeight || 0) + 64}px`; el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, [idx, fs]);

  const speak = async () => {
    pause();
    setListening(true); setErr(''); setRes(null);
    try {
      const heard = await recognizeOnce({ lang: 'de-DE', maxSec: Math.min(14, Math.round(seg.end - seg.start) + 6) });
      const r = markTokens(seg.de, heard);
      setRes({ ...r, heard });
      const prev = clip.prog?.[idx];
      setProg(idx, { best: Math.max(prev?.best || 0, r.score), tries: (prev?.tries || 0) + 1, ...(r.score >= strict ? { learned: true } : {}) });
    } catch (e: any) { setErr(e?.message || 'تشخیص گفتار انجام نشد'); }
    finally { setListening(false); }
  };

  /** کلیپ بدون متن: ضبط صدای خودت و پخش برای مقایسه با گوینده */
  const startRec = async () => {
    pause(); setErr('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const at = st.current.idx;
      const mr = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach(x => x.stop());
        if (recRef.current) clearTimeout(recRef.current.timer);
        const old = mine.current.get(at);
        if (old) URL.revokeObjectURL(old);
        mine.current.set(at, URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })));
        setRec('idle');
      };
      const maxMs = (Math.round(seg.end - seg.start) + 4) * 1000;
      const timer = window.setTimeout(() => { if (mr.state === 'recording') mr.stop(); }, maxMs);
      recRef.current = { mr, stream, timer };
      mr.start(); setRec('rec');
    } catch (e: any) {
      setErr(e?.message === 'unsupported' ? 'این مرورگر ضبط صدا را پشتیبانی نمی‌کند.' : 'دسترسی به میکروفون داده نشد؛ در تنظیمات مرورگر اجازه بده.');
    }
  };
  /** ضبط و تشخیص گفتار هم‌زمان میکروفون را از هم می‌گیرند؛ پس جدا هستند */
  const mic = async () => {
    if (hasText) { stopRec(); await speak(); }
    else if (rec === 'rec') stopRec();
    else await startRec();
  };
  const compare = () => { playSeg(idx, 0, true); abRef.current = true; };
  const shift = (d: number) => { pause(); onChange({ ...clip, offset: r2(off + d) }); };

  // کلید متنی: با رسیدن ترجمه‌ها فهرست واژه‌ها از نو ساخته نمی‌شود
  const allText = segs.map(x => x.de.trim()).filter(Boolean).join('\n');
  const sentences = useMemo(() => (allText ? allText.split('\n') : []), [allText]);
  const lines = useMemo(() => segs.map(x => ({ ...x, eos: true })), [allText, off]);

  if (state === 'missing') return <MissingMedia clip={clip} onAttached={reload} />;
  if (!seg) return <div className={`${card} text-sm`}>این کلیپ جمله‌ای ندارد. <button className="text-primary font-bold underline" onClick={onEdit}>ویرایش</button></div>;

  const myLine = mode === 'role' && idx % 2 === side;
  const showText = mode === 'dict' ? !!res : myLine || show === 'always' || peek || (show === 'after' && (stopped || !!res));
  const check = () => {
    const r = markTokens(seg.de, typed);
    pause(); setRes({ ...r, heard: typed });
    setProg(idx, { tries: (clip.prog?.[idx]?.tries || 0) + 1, learned: r.score >= strict });
  };
  const passed = !!res && res.score >= strict;
  const tokens = seg.de.split(/\s+/).filter(Boolean);

  /** توقف موقت هنگام دیدن معنی واژه (شامل رفتنِ خودکار به جملهٔ بعد) */
  const peekPlayer = {
    pause: () => {
      const waiting = !!autoRef.current;
      if (waiting) clearAuto();
      if (playing) { dRef.current?.pause(); setPlaying(false); }
      return playing || waiting;
    },
    resume: () => {
      const d = dRef.current;
      if (!d) return;
      if (stopped) segEndRef.current();
      else void Promise.resolve(d.play()).then(() => setPlaying(true)).catch(() => undefined);
    },
  };
  const now = playing && seg ? readIndex(seg.de, t, seg.start, seg.end) : -1;
  const renderDe = () => {
    if (res) {
      return res.tokens.map((tk, i) => (
        <span key={i} className={tk.mark === 'ok' ? 'text-emerald-600' : tk.mark === 'near' ? 'text-amber-600' : 'text-rose-600'}><PeekWords text={tk.raw} context={seg.de} float player={peekPlayer} />{' '}</span>
      ));
    }
    return <PeekWords text={seg.de} context={cueContext(segs.map(s => s.de), idx)} float player={peekPlayer} resetKey={idx}
      wordClass={(raw, _i, k) => (k === now * 2 ? READ_HL : hard.has(normToken(raw)) ? 'text-accent' : '')} />;
  };

  /** key = کلید واژه؛ دوباره زدن = توقف */
  const playWord = (key: string, hits: [number, number][]) => {
    const same = playingWord?.key === key;
    pause();
    if (same || !ready || !hits.length) return;
    setVideoHidden(false);
    wordQueue.current = { list: hits.map(h => h[0]), at: 0 };
    setPlayingWord({ key, at: 0, total: hits.length });
    nextWord();
  };

  /** تمام‌صفحه: کارت تمرین فقط وقتی لازم است روی تصویر می‌آید؛ وگرنه زیرنویس شیشه‌ای */
  const fsPanel = fsMore || !!res || !!err || !!stageErr || mode === 'dict';
  const fsDe = fsSubs.de && hasText && showText;
  const fsFa = fsSubs.fa && hasText ? seg.fa || (faFail === seg.de ? 'ترجمه در دسترس نیست' : '') : '';
  const toggleSub = (k: 'de' | 'fa') => {
    const on = !fsSubs[k];
    lsSet(`wb_shadow_fs${k}`, on ? '1' : '0');
    setFsSubs(v => ({ ...v, [k]: on }));
    if (k === 'fa' && on && !seg.fa) void oneFa(seg.de);
  };
  const moveSubs = (d: number) => setFsPos(v => {
    const n = Math.min(10, Math.max(-4, v + d));
    lsSet('wb_shadow_fspos', String(n));
    return n;
  });
  const fsBtn = 'w-8 h-8 shrink-0 rounded-full border border-line bg-card flex items-center justify-center text-2xs font-bold disabled:opacity-30';
  const fsTools = (
    <div className="flex items-center justify-center gap-1 flex-wrap py-0.5" dir="ltr">
      {([['de', 'DE', 'زیرنویس آلمانی'], ['fa', 'فا', 'زیرنویس فارسی']] as const).map(([k, text, label]) => (
        <button key={k} data-no-ico type="button" aria-label={label} aria-pressed={fsSubs[k]} onClick={() => toggleSub(k)} disabled={!hasText} className={`${fsBtn} ${fsSubs[k] ? '!border-primary !text-primary bg-primary-soft' : 'opacity-60'}`}>{text}</button>
      ))}
      <button data-no-ico type="button" aria-label="کوچک‌کردن زیرنویس" onClick={() => sizeBy(-0.1)} disabled={subSize <= 0.7} className={fsBtn}>A−</button>
      <button data-no-ico type="button" aria-label="بزرگ‌کردن زیرنویس" onClick={() => sizeBy(0.1)} disabled={subSize >= 1.8} className={fsBtn}>A+</button>
      <button data-no-ico type="button" aria-label="بردن زیرنویس به بالا" title="زیرنویس بالاتر" onClick={() => moveSubs(1)} disabled={fsPos >= 10 || fsPanel} className={fsBtn}><ArrowUp size={17} /></button>
      <button data-no-ico type="button" aria-label="بردن زیرنویس به پایین" title="زیرنویس پایین‌تر" onClick={() => moveSubs(-1)} disabled={fsPos <= -4 || fsPanel} className={fsBtn}><ArrowDown size={17} /></button>
      <button type="button" dir="rtl" aria-expanded={fsPanel} onClick={() => { if (fsPanel) { setFsMore(false); setRes(null); setErr(''); if (mode === 'dict') setMode('shadow'); } else setFsMore(true); }} className={chip(fsPanel)}>{fsPanel ? 'مخفی کردن گزینه‌ها' : 'گزینه‌ها'}</button>
    </div>
  );

  const resumeButton = only === undefined && resume > 0 && resume < segs.length && (
    <button type="button" onClick={() => playSeg(resume)} disabled={!ready} className={`${btnPrimary} w-full !py-1.5`}>ادامه از جملهٔ {faNum(resume + 1)}</button>
  );

  const modeBar = (
      <div className="flex items-center gap-1.5 justify-center flex-wrap py-1">
        <span className="text-2xs text-muted" dir="ltr">{faNum(idx + 1)}/{faNum(segs.length)}</span>
        {reps > 1 && <span className="text-2xs text-muted">تکرار {faNum(round + 1)}/{faNum(reps)}</span>}
        {([['shadow', 'شدوئینگ'], ['dict', 'دیکته'], ['role', 'نقش‌بازی']] as const).map(([m, label]) => (
          <button key={m} type="button" onClick={() => { pause(); setRes(null); setMode(m); dRef.current?.setMuted(false); }} className={chip(mode === m)}>{label}</button>
        ))}
        {mode === 'role' && <button type="button" onClick={() => setSide(v => 1 - v)} className={chip(false)}>نقش من: جمله‌های {side ? 'زوج' : 'فرد'}</button>}
      </div>
  );

  /** سرعت، تکرار، مکث و «فقط تماشا» کنار آیکون‌ها، مثل تب ویدیو */
  const optBtn = (on: boolean) => `w-9 h-9 shrink-0 rounded-full border flex items-center justify-center text-2xs font-bold disabled:opacity-30 ${on ? 'border-primary text-primary bg-primary-soft' : 'border-line bg-card text-ink'}`;
  const menuUp = fs || (hasVideo && !videoHidden);
  const pick = (run: () => void) => { run(); setMenu(null); };
  const menus = {
    rate: { title: 'سرعت پخش', items: RATES.map(r => ({ label: `${r}×`, on: rate === r, run: () => setRate(r) })) },
    reps: { title: 'هر جمله چند بار پخش شود؟', items: [1, 3, 5].map(n => ({ label: `${faNum(n)} بار`, on: reps === n, run: () => { clearAuto(); setReps(n); lsSet('wb_shadow_reps_v1', String(n)); } })) },
    gap: { title: 'رفتن خودکار به جملهٔ بعد (مکث نسبت به طول جمله)', items: [0, 1, 1.3, 1.5].map(g => ({ label: g ? `${faNum(g)}×` : 'خاموش', on: gap === g, run: () => { clearAuto(); setGap(g); lsSet('wb_shadow_gap_v1', String(g)); } })) },
  };
  const playOpts = (
    <div className="relative flex items-center justify-center gap-2" dir="ltr">
      <button data-no-ico type="button" aria-label={`سرعت پخش ${rate}`} title="سرعت پخش" aria-expanded={menu === 'rate'} onClick={() => setMenu(m => (m === 'rate' ? null : 'rate'))} className={optBtn(rate !== 1)}>{rate}×</button>
      <button data-no-ico type="button" aria-label="تعداد تکرار هر جمله" title="تعداد تکرار هر جمله" aria-expanded={menu === 'reps'} disabled={watchOnly} onClick={() => setMenu(m => (m === 'reps' ? null : 'reps'))} className={optBtn(reps > 1)}>{reps > 1 ? `${faNum(reps)}بار` : <Repeat size={17} />}</button>
      <button data-no-ico type="button" aria-label="رفتن خودکار به جملهٔ بعد" title="رفتن خودکار به جملهٔ بعد" aria-expanded={menu === 'gap'} disabled={watchOnly} onClick={() => setMenu(m => (m === 'gap' ? null : 'gap'))} className={optBtn(gap > 0)}>{gap ? `${faNum(gap)}×` : <Timer size={17} />}</button>
      <button data-no-ico type="button" aria-label="فقط تماشا (بدون توقف)" title="فقط تماشا (بدون توقف)" aria-pressed={watchOnly} onClick={() => { setMenu(null); setWatchOnly(w => !w); }} className={optBtn(watchOnly)}><MonitorPlay size={17} /></button>
      {menu && (
        <>
          <div aria-hidden className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
          <div role="group" aria-label={menus[menu].title} dir="rtl" className={`absolute ${menuUp ? 'bottom-full mb-2' : 'top-full mt-2'} left-1/2 -translate-x-1/2 z-50 w-64 rounded-2xl border border-line bg-card text-ink p-2 shadow-xl space-y-1`}>
            <p className="text-2xs font-bold text-center">{menus[menu].title}</p>
            <div className="grid grid-cols-4 gap-1" dir="ltr">
              {menus[menu].items.map(o => <button data-no-ico key={o.label} type="button" aria-pressed={o.on} onClick={() => pick(o.run)} className={`${chip(o.on)} !px-0`}>{o.label}</button>)}
            </div>
          </div>
        </>
      )}
    </div>
  );

  const sideBtn = 'w-8 h-10 min-[400px]:w-10 shrink-0 flex items-center justify-center disabled:opacity-30';
  const transport = (
      <div className="rounded-xl bg-sunken p-1.5 space-y-1" dir="ltr">
        {/* تنظیمات سمت چپ، پخش در وسط (قبلی و بعدی چسبیده به آن)، خروج از تمام‌صفحه سمت راست */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center text-ink">
          <div className="flex items-center justify-between">
            <button data-no-ico type="button" aria-label="تنظیمات تمرین" title="تنظیمات تمرین" onClick={onGearOpen} className={sideBtn}><Settings size={20} /></button>
            <button data-no-ico type="button" aria-label="پخش دوباره" title="پخش دوباره" onClick={() => { closeFsPanel(); playSeg(idx); }} disabled={!ready} className={sideBtn}><RotateCcw size={18} /></button>
          </div>
          <div className="flex items-center gap-1 min-[400px]:gap-3">
            <SkipButton dir="prev" aria-label="جملهٔ قبل" onClick={goPrev} disabled={idx === 0} />
            <PlayButton playing={playing} onClick={toggle} disabled={!ready} />
            <SkipButton dir="next" aria-label="جملهٔ بعد" onClick={() => goNext()} />
            <button data-no-ico type="button" aria-label="تکرار خودکار" title="تکرار خودکار" aria-pressed={loop} onClick={() => setLoop(l => !l)} className={`${sideBtn} rounded-full ${loop ? 'bg-primary-soft text-primary' : ''}`}><Repeat1 size={20} /></button>
          </div>
          <div className="flex items-center justify-end">
            {fs && (
              <>
                <button data-no-ico type="button" aria-label={listening ? 'گوش می‌دهم' : rec === 'rec' ? 'توقف ضبط' : 'میکروفون'} onClick={mic} disabled={listening} className={`${sideBtn} rounded-full ${listening || rec === 'rec' ? 'animate-pulse bg-rose-600 text-white' : ''}`}>
                  {rec === 'rec' ? <Square size={18} /> : <Mic size={18} />}
                </button>
                <button data-no-ico type="button" data-back aria-label="بستن تمام‌صفحه" title="بستن تمام‌صفحه" onClick={exitFs} className={sideBtn}><X size={22} /></button>
              </>
            )}
          </div>
        </div>
        {playOpts}
        <div className={fs ? '[@media(max-height:500px)]:hidden' : ''}><Wave peaks={peaks} segs={segs} cur={idx} t={t} duration={dur} onSeek={time => { const i = segIndexAt(segs, time); if (i >= 0) playSeg(i); }} /></div>
        {!ready && !stageErr && <div className="text-center text-2xs text-slate-400" dir="rtl">در حال آماده‌سازی پخش‌کننده…</div>}
      </div>
  );

  /** بدنهٔ کارت جملهٔ فعال؛ هم در فهرست و هم روی ویدیوی تمام‌صفحه */
  const activeBody = (
    <>
      {stopped && !res && !watchOnly && (
        <div className="text-center text-xs font-bold text-amber-600">جمله تمام شد: آن را با صدای بلند تکرار کن (دکمهٔ میکروفون) یا رد شو.</div>
      )}

      {myLine && <div className="text-center text-xs font-bold text-primary">نوبت توست: این جمله را بگو</div>}
      {clip.source?.type !== 'youtube' && seg && <PitchCompare clipId={clip.id} start={seg.start} end={seg.end} mine={mine.current.get(idx)} />}
      {mode === 'dict' && hasText && (
        <div className="flex gap-1.5" dir="ltr">
          <input dir="ltr" lang="de" autoCapitalize="off" autoCorrect="off" spellCheck={false} value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && typed.trim()) check(); }} placeholder="Schreib den Satz" className={`${inp} flex-1 min-w-0 text-left`} />
          <button type="button" onClick={check} disabled={!typed.trim()} className={btnPrimary}>بررسی</button>
        </div>
      )}
      <div className={`${card} !p-2 text-center`}>
        {hasText ? (
          showText
            ? <div dir="ltr" data-no-lookup className="text-lg font-bold leading-8" style={{ zoom: subSize }}>{renderDe()}</div>
            : <div className="text-xs text-muted py-1">متن پنهان است؛ گوش بده و تکرار کن.</div>
        ) : (
          <div className="text-xs text-muted py-1">برای این جمله متنی ثبت نشده؛ بشنو، تکرار کن و صدای خودت را با گوینده مقایسه کن.</div>
        )}
        {hasText && (
          <>
            {/* چشم همیشه سمت چپ؛ ترجمه وسط‌چین زیر جملهٔ آلمانی */}
            <div dir="ltr" className="grid grid-cols-[4rem_1fr_4rem] items-start gap-1 mt-1">
              <button data-no-ico type="button" aria-label="ترجمهٔ فارسی" aria-expanded={showFa} onClick={() => { setShowFa(v => !v); if (!seg.fa) void oneFa(seg.de); }} className="justify-self-start p-1 text-primary">
                {showFa ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
              <div dir="rtl" className="min-w-0 text-center text-sm text-muted leading-7" style={{ zoom: subSize }}>
                {showFa ? (seg.fa ? <FaRead de={seg.de} fa={seg.fa} index={now} /> : null) || (faFail === seg.de ? 'ترجمه دریافت نشد؛ دوباره روی چشم بزن.' : '…') : ''}
              </div>
              <div className="flex justify-end text-muted font-bold">
                <button data-no-ico type="button" aria-label="کوچک‌کردن زیرنویس" onClick={() => sizeBy(-0.1)} disabled={subSize <= 0.7} className="w-8 h-8 text-2xs disabled:opacity-30">A−</button>
                <button data-no-ico type="button" aria-label="بزرگ‌کردن زیرنویس" onClick={() => sizeBy(0.1)} disabled={subSize >= 1.8} className="w-8 h-8 text-sm disabled:opacity-30">A+</button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* میکروفون همیشه نمایش داده می‌شود: با متن → ارزیابی تلفظ؛ بدون متن → ضبط و پخش صدای خودت */}
      <div className="flex flex-col items-center gap-1">
        {hasText && res && (
          <div className="w-full space-y-1 text-center">
            <div className={`w-9 h-9 mx-auto rounded-full border-2 flex items-center justify-center text-base ${passed ? 'border-emerald-400 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30' : 'border-rose-300 text-rose-500 bg-rose-50 dark:bg-rose-950/30'}`}>{passed ? '✓' : '✕'}</div>
            <div className="text-xs text-muted">{passed ? 'عالی؛ می‌توانی بروی جملهٔ بعد.' : 'می‌توانی دوباره امتحان کنی یا بروی جملهٔ بعد.'}</div>
            <div className="h-2 rounded-full bg-sunken overflow-hidden max-w-xs mx-auto"><div className={`h-full ${passed ? 'bg-emerald-500' : 'bg-rose-400'}`} style={{ width: `${res.score}%` }} /></div>
            <div className="text-2xs text-muted">میزان تطابق: <b className={passed ? 'text-emerald-600' : 'text-rose-500'}>{faNum(res.score)}٪</b> · نیاز: {faNum(strict)}٪</div>
            {res.heard && <div dir="ltr" className="text-2xs text-subtle">{mode === 'dict' ? 'نوشتی' : 'شنیده‌شده'}: {res.heard}</div>}
          </div>
        )}
        {err && <div className="text-xs text-danger text-center leading-5">{err}</div>}
        <div className={fs && !fsMore ? 'hidden' : 'grid grid-cols-4 gap-1.5 w-full'}>
          <button type="button" onClick={rec === 'rec' ? stopRec : startRec} disabled={listening} className={`${chip(rec === 'rec')} disabled:opacity-40`}>{rec === 'rec' ? 'توقف ضبط' : '⏺ ضبط'}</button>
          <button type="button" onClick={compare} disabled={!ready || !mine.current.has(idx)} className={`${chip(false)} disabled:opacity-40`}>پشت سر هم</button>
          <button type="button" onClick={() => { pause(); playMine(); }} disabled={!mine.current.has(idx)} className={`${chip(false)} disabled:opacity-40`}>من</button>
          <button type="button" onClick={() => playSeg(idx, 0, true)} disabled={!ready} className={`${chip(false)} disabled:opacity-40`}>گوینده</button>
        </div>
      </div>

      <div className={fs && !fsMore ? 'hidden' : 'grid grid-cols-2 gap-1.5'}>
        <button type="button" onClick={() => goNext(false)} className="rounded-xl py-1.5 px-1 text-2xs sm:text-xs font-bold bg-danger-soft text-danger border border-red-200 dark:border-red-900">نتونستم بگم، بعدی</button>
        <button type="button" onClick={() => goNext(true)} className="rounded-xl py-1.5 px-1 text-2xs sm:text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900">یاد گرفتم، بعدی</button>
      </div>
    </>
  );

  return (
    <div ref={fsRootRef} dir="ltr" role={fs ? 'dialog' : undefined} aria-modal={fs || undefined} aria-label={fs ? 'پخش تمام‌صفحه' : undefined}
      className={fs ? 'fixed inset-0 z-40 !m-0 flex flex-col bg-black' : 'space-y-1.5 lg:space-y-0 lg:relative lg:grid lg:grid-cols-2 lg:gap-4 lg:h-[calc(100dvh-5.5rem-env(safe-area-inset-top,0px))]'}>
      <div ref={topRef} dir="rtl" className={fs ? 'flex-1 min-h-0 min-w-0 flex flex-col' : 'sticky top-14 z-20 bg-page pb-1 lg:static lg:min-h-0 lg:mb-16 lg:overflow-y-auto lg:flex lg:flex-col lg:[justify-content:safe_center]'}>
      {/* جای MediaStage در درخت ثابت است تا با ورود/خروج تمام‌صفحه، پخش قطع نشود */}
      <div className={fs ? 'relative flex-1 min-h-0 flex items-center justify-center [container-type:size]' : hasVideo && videoHidden ? 'h-0 overflow-hidden invisible !m-0' : ''}>
      {/* کادرِ هم‌اندازهٔ تصویر، تا زیرنویس روی خود ویدیو بنشیند */}
      <div className="relative w-full" style={fs ? { width: `min(100cqw, 100cqh * ${aspect})`, height: `min(100cqh, 100cqw / ${aspect})` } : undefined}>
      <MediaStage
        clip={clip} src={src} onDriver={handleDriver} fill={fs} tools={sizeTools}
        actions={{ onFs: enterFs, onHide: () => setVideoHidden(true), onTools: () => setSizeTools(v => !v), source }}
        onEnded={() => { setPlaying(false); segEndRef.current(); }}
        onError={m => { setStageErr(m); setPlaying(false); }}
      />
      {fs && !fsPanel && (fsDe || fsFa) && (
        <FsSubtitle pos={fsPos} scale={subSize} text={seg.de} context={cueContext(segs.map(x => x.de), idx)} showDe={fsDe} fa={fsFa} now={now} player={peekPlayer} seq={`${idx}:${round}`} />
      )}
      </div>
      {fs && (resumeButton || (stopped && !res && !watchOnly && !fsPanel)) && (
        <div dir="rtl" className="absolute inset-x-2 top-2 z-10 mx-auto max-w-sm text-center">
          {resumeButton || <p className="inline-block rounded-lg bg-black/55 px-3 py-1 text-xs font-bold text-amber-300">جمله تمام شد: با صدای بلند تکرار کن</p>}
        </div>
      )}
      {fs && fsPanel && (
        <div data-fs-overlay className="absolute inset-x-0 bottom-0 z-30 max-h-[65%] overflow-y-auto overscroll-contain px-2 pb-1">
          <div className="max-w-2xl mx-auto rounded-xl border-2 border-primary bg-card/90 backdrop-blur-sm text-ink p-1.5 space-y-1.5" aria-current="true">
            {stageErr && <div className="text-xs text-danger text-center leading-5">{stageErr}</div>}
            {activeBody}
          </div>
        </div>
      )}
      </div>
      {hasVideo && !fs && videoHidden && (
        <div className="py-1">
          <VideoShowBar onShow={() => setVideoHidden(false)} onFs={enterFs} source={source} />
        </div>
      )}
      <div data-fs-bar={fs || undefined} className={fs ? 'shrink-0 bg-card text-ink border-t border-line px-2' : 'contents'} style={fs ? { paddingBottom: 'calc(0.25rem + env(safe-area-inset-bottom, 0px))' } : undefined}>
        <div className={fs ? 'max-w-2xl mx-auto [@media(max-height:500px)]:max-w-none [@media(max-height:500px)]:flex [@media(max-height:500px)]:items-center [@media(max-height:500px)]:justify-center [@media(max-height:500px)]:gap-3' : 'contents'}>
          {transport}
          {fs && fsTools}
          {modeBar}
        </div>
      </div>

      </div>
      <div dir="rtl" className={fs ? 'hidden' : 'space-y-1.5 lg:space-y-0 lg:flex lg:flex-col lg:min-h-0'}>
      <div className="space-y-1.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pb-2">
      {stageErr && <div className="text-xs text-danger text-center leading-5">{stageErr}</div>}

      {resumeButton}

      {only === undefined && !fs && sentences.length > 0 && (
        <VideoSmart key={clip.id} wordsOnly title="Neue Wörter" noun={hasVideo ? 'ویدیو' : 'کلیپ'} sentences={sentences} lines={lines} playing={playingWord} onPlay={playWord} />
      )}

      <div className="space-y-1.5">
        {segs.map((x, i) => only !== undefined && i !== only ? null : i === idx ? (fs ? null : (
          <div key={i} ref={curRef} aria-current="true" className="rounded-xl border-2 border-primary p-1.5 space-y-1.5">
            {activeBody}
          </div>
        )) : (
          <button key={i} type="button" onClick={() => playSeg(i)} disabled={!ready} className="w-full rounded-xl border border-line bg-card px-3 py-2 text-xs text-muted flex gap-2 text-left" dir="ltr">
            <span>{i + 1}</span>
            <span className="flex-1">{mode !== 'dict' && show === 'always' && x.de.trim() ? x.de : '•••'}</span>
            {clip.prog?.[i]?.learned && <span className="text-emerald-600">✓</span>}
          </button>
        ))}
      </div>

      </div>
      {/* تنظیمات: پنجرهٔ وسط صفحه، مستقل از جای اسکرول */}
      {gear && (() => {
        const box = 'rounded-xl border border-line p-3 space-y-3';
        const head = 'text-sm font-extrabold text-primary';
        const label = 'text-xs font-bold';
        const hint = 'text-2xs text-subtle leading-5';
        const opt = (on: boolean) => `${chip(on)} !shrink !px-1 !py-2 w-full`;
        return (
        <ModalBackdrop onClose={onGearClose} className="bg-black/50 flex items-center justify-center p-4 font-sans">
          <div className="bg-card border border-line rounded-2xl shadow-xl w-full max-w-md max-h-[85dvh] flex flex-col text-ink text-right">
            <div className="flex items-center justify-between px-3 py-2 border-b border-line">
              <span className="font-extrabold text-base">تنظیمات تمرین</span>
              <IconBtn title="بستن" onClick={onGearClose}><span aria-hidden>✕</span></IconBtn>
            </div>

            <div className="overflow-y-auto overscroll-contain p-3 space-y-3">
              <section className={box}>
                <h4 className={head}>📝 متن و زیرنویس</h4>
                <div className="space-y-1.5">
                  <div className={label}>متن جمله کی دیده شود؟</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([['always', 'همیشه'], ['after', 'بعد از جمله'], ['hidden', 'پنهان']] as [ShowMode, string][]).map(([v, t]) => (
                      <button key={v} type="button" aria-pressed={show === v} onClick={() => { setShow(v); lsSet(SHOW_KEY, v); }} className={opt(show === v)}>{t}</button>
                    ))}
                  </div>
                  {show !== 'always' && hasText && (
                    <button type="button" onClick={() => setPeek(p => !p)} className="flex items-center gap-1 text-xs text-primary font-bold">
                      {peek ? <EyeOff size={14} /> : <Eye size={14} />} {peek ? 'پنهان‌کردن این جمله' : 'نمایش این جمله'}
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className={label}>هماهنگ‌کردن زیرنویس با صدا</div>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                    <button type="button" onClick={() => shift(-0.25)} className={opt(false)}>زودتر</button>
                    <span className="text-xs font-bold min-w-14 text-center" dir="ltr">{off > 0 ? '+' : ''}{off}s</span>
                    <button type="button" onClick={() => shift(0.25)} className={opt(false)}>دیرتر</button>
                  </div>
                </div>
                <button type="button" onClick={() => { onGearClose(); onEdit(); }} className="w-full rounded-lg border border-line py-2 text-xs font-bold text-primary">✏️ ویرایش مرز و متن جمله‌ها</button>
              </section>

              {hasText && (
                <section className={box}>
                  <h4 className={head}>🎤 تلفظ تو</h4>
                  <div className="flex items-center justify-between">
                    <span className={label}>سخت‌گیری تشخیص تلفظ</span>
                    <span className="text-xs font-bold text-primary" dir="ltr">{faNum(strict)}٪</span>
                  </div>
                  <input type="range" min={50} max={100} step={5} value={strict} onChange={e => { const v = Number(e.target.value); setStrict(v); lsSet(STRICT_KEY, String(v)); }} className="w-full accent-[var(--color-primary,#7c3aed)]" dir="ltr" />
                  <div className="flex justify-between text-2xs text-subtle" dir="ltr"><span>آسان</span><span>سخت</span></div>
                  <p className={hint}>تشخیص گفتار مرورگر کامل نیست؛ اگر درست گفته‌ای ولی رد شد، عدد را کمتر کن یا «یاد گرفتم» بزن.</p>
                </section>
              )}
            </div>

            <div className="p-3 border-t border-line">
              <button type="button" onClick={onGearClose} className={`${btnPrimary} w-full !py-2.5`}>تمام</button>
            </div>
          </div>
        </ModalBackdrop>
        );
      })()}
      <div className="sticky bottom-0 z-20 grid grid-cols-3 gap-2 bg-card border-t border-line pt-2 lg:absolute lg:left-0 lg:w-[calc(50%-0.5rem)]" style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}>
        <button type="button" onClick={() => playSeg(idx)} disabled={!ready} className="rounded-xl border border-line py-2 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"><RotateCcw size={18} /> تکرار</button>
        <button type="button" onClick={mic} disabled={listening} className={`${btnPrimary} !rounded-xl !py-2 flex items-center justify-center gap-1.5 ${rec === 'rec' ? 'animate-pulse !bg-rose-600' : ''}`}>
          {listening ? <><Mic size={18} /> گوش می‌دهم…</> : rec === 'rec' ? <><Square size={18} /> توقف</> : <><Mic size={18} /> میکروفون</>}
        </button>
        <button type="button" onClick={() => goNext()} className="rounded-xl border border-line py-2 text-xs font-bold flex items-center justify-center gap-1.5"><SkipForward size={18} fill="currentColor" /> بعدی</button>
      </div>
      </div>
    </div>
  );
};

/* ───────────────────────── پایان ───────────────────────── */
const DoneView: React.FC<{ clip: ShadowClip; onRate: (r: ShadowRating) => void; onAgain: () => void; onBack: () => void }> = ({ clip, onRate, onAgain, onBack }) => {
  const done = learnedCount(clip);
  const opts: { id: ShadowRating; label: string; cls: string }[] = [
    { id: 'very-hard', label: 'خیلی سخت', cls: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/30 dark:border-rose-900' },
    { id: 'hard', label: 'سخت', cls: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/30 dark:border-amber-900' },
    { id: 'medium', label: 'متوسط', cls: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900' },
    { id: 'easy', label: 'آسان', cls: 'bg-sky-50 text-sky-600 border-sky-200 dark:bg-sky-950/30 dark:border-sky-900' },
  ];
  return (
    <div className={`${cardStack} text-center py-8`}>
      <div className="text-4xl">🎉</div>
      <div className="font-extrabold text-lg">تمرین Shadowing تمام شد!</div>
      <div className="text-2xl font-extrabold text-muted" dir="ltr">{faNum(done)} / {faNum(clip.segs.length)}</div>
      <div className="text-xs text-muted">جمله یاد گرفتی</div>
      <div className="text-xs font-bold pt-2">این کلیپ برایت چطور بود؟</div>
      <div className="grid grid-cols-4 gap-2">
        {opts.map(o => (
          <button key={o.id} type="button" onClick={() => onRate(o.id)} className={`rounded-xl border py-2 text-2xs font-bold ${o.cls} ${clip.rating === o.id ? 'ring-2 ring-primary' : ''}`}>{o.label}</button>
        ))}
      </div>
      <div className="flex gap-2 justify-center pt-2">
        <button type="button" onClick={onAgain} className={`${btnPrimary} px-6`}>دوباره</button>
        <button data-back type="button" onClick={onBack} className="rounded-xl px-6 py-2.5 text-xs font-bold border border-line bg-card">بازگشت به کتابخانه</button>
      </div>
    </div>
  );
};

export default ShadowingTrainer;
