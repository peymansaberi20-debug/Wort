/**
 * ShadowingTrainer.tsx — تب «Shadowing» زیر تمرین‌ها (کنار Hören و Sprechen)
 *
 * اصل طراحی: صدا همیشه ضبط واقعیِ انسان است (فایل صوتی/ویدیویی خودت، مثلاً کلیپ‌های Easy German که داری).
 * این تب عمداً از متن صدا نمی‌سازد؛ خروجی TTS مصنوعی است و برای Shadowing فایده ندارد.
 *
 * جریان: کتابخانه → افزودن کلیپ (فایل + زیرنویس/متن اختیاری) → بازبینی جمله‌ها → تمرین جمله‌به‌جمله → پایان و ارزیابی
 *  • پخش هر جمله پس از پایان خودکار می‌ایستد تا نوبت تکرار تو باشد («فقط تماشا» توقف را خاموش می‌کند)
 *  • سرعت ۰٫۵× / ۰٫۷۵× / ۱× با حفظ زیروبمی
 *  • تکرار با میکروفون → درصد تطابق، رنگ هر واژه، آستانهٔ قابل‌تنظیم
 *  • لمس هر واژهٔ آلمانی ترجمه می‌دهد و به کتابخانه اضافه می‌شود (لایهٔ سراسری برنامه)
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Repeat, RotateCcw, SkipBack, SkipForward, Mic, Trash2, Pencil, Plus, Languages, Eye, EyeOff, Merge, Volume2 } from 'lucide-react';
import type { Word } from '../types';
import { ExerciseHeader } from './ExerciseHeader';
import { IconBtn } from './IconBtn';
import { LevelChips, LEVEL_LIST, useLevel } from './LevelChips';
import { PhraseTranslatePopup } from './PhraseTranslatePopup';
import { SkillQuestTimer } from './SkillQuestTimer';
import { card, cardStack, chip, inp, btnPrimary } from './ui';
import { askConfirm, showToast } from '../utils/feedback';
import { recognizeOnce } from '../utils/pronunciationScore';
import { recordPractice } from '../utils/practiceTracker';
import { fixSegs, mergeCues, parseTranscript, titleFromFileName, type Seg } from '../utils/shadowSubtitles';
import { alignLines, segIndexAt, segmentBySilence } from '../utils/shadowSegmenter';
import { markTokens, normToken, type MarkResult } from '../utils/shadowScore';
import { analyzeMedia, probeDuration } from '../utils/shadowWave';
import {
  learnedCount, loadClips, mediaDelete, mediaGet, mediaPut, newClipId, packPeaks, saveClips, unpackPeaks, upsertClip,
  type ShadowClip, type ShadowRating
} from '../utils/shadowStore';

type View = 'library' | 'import' | 'edit' | 'play' | 'done';
const RATES = [0.5, 0.75, 1] as const;
/** مکث کوچک بعد از مرز جمله تا انتهای واژهٔ آخر بریده نشود */
const TAIL = 0.08;
const SHOW_KEY = 'wb_shadow_show_v1';
const STRICT_KEY = 'wb_shadow_strict_v1';
type ShowMode = 'always' | 'after' | 'hidden';

const faNum = (n: number | string) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lsGet = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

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
    const dur = duration || 1;
    const s = segs[cur];
    if (peaks && peaks.length) {
      const bw = W / peaks.length;
      peaks.forEach((p, i) => {
        const time = ((i + 0.5) / peaks.length) * dur;
        const inCur = s && time >= s.start && time <= s.end;
        g.fillStyle = time <= t ? (inCur ? '#c4b5fd' : '#a78bfa') : (inCur ? '#e2e8f0' : '#64748b');
        const h = Math.max(2, p * (H - 8));
        g.fillRect(i * bw + 0.5, (H - h) / 2, Math.max(1, bw - 1.5), h);
      });
    } else {
      // بدون نمودار: فقط بلوک‌های جمله‌ها
      segs.forEach((sg, i) => {
        g.fillStyle = i === cur ? '#c4b5fd' : '#64748b';
        g.fillRect((sg.start / dur) * W, H / 2 - 8, Math.max(2, ((sg.end - sg.start) / dur) * W - 1), 16);
      });
    }
    g.fillStyle = '#22d3ee';
    g.fillRect((t / dur) * W - 1, 0, 2, H);
  }, [peaks, segs, cur, t, duration]);
  return (
    <canvas
      ref={ref}
      className="w-full h-16 rounded-lg"
      onPointerDown={e => {
        const r = e.currentTarget.getBoundingClientRect();
        onSeek(((e.clientX - r.left) / r.width) * duration);
      }}
    />
  );
};

/* ───────────────────────── صفحهٔ اصلی ───────────────────────── */
interface Props { onClose?: () => void; words?: Word[] }

export const ShadowingTrainer: React.FC<Props> = ({ onClose, words = [] }) => {
  const [view, setView] = useState<View>('library');
  const [clips, setClips] = useState<ShadowClip[]>(() => loadClips());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const active = clips.find(c => c.id === activeId) || null;

  const refresh = useCallback(() => setClips(loadClips()), []);
  const persist = useCallback((clip: ShadowClip) => { setClips(upsertClip(clip)); }, []);

  const back = () => {
    if (view === 'done') setView('play');
    else setView('library');
  };
  const titles: Record<View, string> = { library: 'Shadowing', import: 'کلیپ جدید', edit: 'ویرایش جمله‌ها', play: active?.title || 'Shadowing', done: 'پایان تمرین' };

  return (
    <div className="space-y-3 text-right" dir="rtl">
      <SkillQuestTimer kind="speaking" />
      <ExerciseHeader
        title={titles[view]}
        onClose={view === 'library' ? onClose : undefined}
        onBack={view === 'library' ? undefined : back}
        onHelp={() => setHelpOpen(h => !h)}
      />
      {helpOpen && (
        <div className={`${card} text-xs leading-6 space-y-1.5`}>
          <div className="font-extrabold text-sm">Shadowing چیست و چطور کار می‌کند؟</div>
          <p>جمله را از صدای یک گوینده می‌شنوی، پخش خودکار در پایان جمله می‌ایستد و تو همان را با همان ریتم و لحن تکرار می‌کنی.</p>
          <p><b>صدای طبیعی:</b> فایل ویدیویی/صوتی واقعی (مثلاً کلیپ Easy German، پادکست، ضبط خودت) را اضافه کن. تب Shadowing از متنِ تنها صدا نمی‌سازد، چون صدای مصنوعی برای تقلید مناسب نیست.</p>
          <p><b>زیرنویس:</b> فایل SRT/VTT یا متنِ کپی‌شده از «Show transcript» یوتیوب را بچسبان تا جمله‌ها با زمان دقیق ساخته شوند. فقط متن ساده (هر خط یک جمله) هم می‌شود: مرز جمله‌ها از مکث‌های صدا پیدا می‌شود و قابل اصلاح است.</p>
          <p><b>ذخیره:</b> فایل رسانه فقط روی همین دستگاه می‌ماند؛ متن‌ها و پیشرفت در پشتیبان و ابر هم هستند.</p>
        </div>
      )}
      {view === 'library' && (
        <Library
          clips={clips}
          onOpen={id => { setActiveId(id); setView('play'); }}
          onEdit={id => { setActiveId(id); setView('edit'); }}
          onNew={() => setView('import')}
          onDelete={async id => {
            const c = clips.find(x => x.id === id);
            if (!c) return;
            if (!(await askConfirm('حذف کلیپ', `«${c.title}» و فایل آن از این دستگاه حذف شود؟`, 'حذف'))) return;
            await mediaDelete(id);
            saveClips(clips.filter(x => x.id !== id));
            refresh();
          }}
        />
      )}
      {view === 'import' && (
        <ImportView
          onCreated={clip => { persist(clip); setActiveId(clip.id); setView('edit'); }}
        />
      )}
      {view === 'edit' && active && (
        <EditView clip={active} onSave={c => { persist(c); showToast('ذخیره شد'); setView('play'); }} />
      )}
      {view === 'play' && active && (
        <PlayView clip={active} words={words} onChange={persist} onFinish={() => setView('done')} onEdit={() => setView('edit')} />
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
  );
};

/* ───────────────────────── کتابخانه ───────────────────────── */
const Library: React.FC<{
  clips: ShadowClip[]; onOpen: (id: string) => void; onEdit: (id: string) => void; onNew: () => void; onDelete: (id: string) => void;
}> = ({ clips, onOpen, onEdit, onNew, onDelete }) => {
  const [lvl, setLvl] = useLevel('wb_shadow_lvl');
  const shown = clips.filter(c => !lvl || c.lvl === lvl);
  return (
    <div className="space-y-3">
      <button type="button" onClick={onNew} className={`${btnPrimary} w-full flex items-center justify-center gap-2 py-3`}>
        <Plus size={16} /> افزودن کلیپ (ویدیو یا صوت واقعی)
      </button>
      {clips.length > 0 && <LevelChips value={lvl} onChange={setLvl} all label={false} />}
      {clips.length === 0 && (
        <div className={`${card} text-center text-sm text-muted space-y-1 py-8`}>
          <div className="text-3xl">🎙️</div>
          <div className="font-bold text-ink">هنوز کلیپی نداری</div>
          <div className="text-xs">یک فایل با صدای طبیعی اضافه کن؛ جمله‌ها را یکی‌یکی می‌شنوی و تکرار می‌کنی.</div>
        </div>
      )}
      {shown.map(c => {
        const done = learnedCount(c);
        return (
          <div key={c.id} className={`${card} flex items-center gap-3`}>
            <button type="button" onClick={() => onOpen(c.id)} className="flex-1 min-w-0 text-right flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-primary-soft flex items-center justify-center text-xl flex-shrink-0">{c.kind === 'video' ? '🎬' : '🎧'}</span>
              <span className="min-w-0">
                <span className="block font-bold text-sm truncate" dir="auto">{c.title}</span>
                <span className="block text-2xs text-muted mt-0.5">
                  {c.lvl ? `${c.lvl} · ` : ''}{faNum(c.segs.length)} جمله · {fmt(c.duration)} · یاد گرفته: {faNum(done)}/{faNum(c.segs.length)}
                </span>
              </span>
            </button>
            <IconBtn title="ویرایش جمله‌ها" onClick={() => onEdit(c.id)}><Pencil size={16} className="text-primary" /></IconBtn>
            <IconBtn title="حذف" danger onClick={() => onDelete(c.id)}><Trash2 size={16} /></IconBtn>
          </div>
        );
      })}
    </div>
  );
};

/* ───────────────────────── افزودن کلیپ ───────────────────────── */
const ImportView: React.FC<{ onCreated: (c: ShadowClip) => void }> = ({ onCreated }) => {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [lvl, setLvl] = useState('');
  const [text, setText] = useState('');
  const [merge, setMerge] = useState(true);
  const [busy, setBusy] = useState('');

  const pickText = async (f: File | undefined) => {
    if (!f) return;
    try { setText(await f.text()); } catch { showToast('فایل متن خوانده نشد', true); }
  };

  const build = async () => {
    if (!file) { showToast('اول فایل صوتی یا ویدیویی را انتخاب کن', true); return; }
    const kind: 'audio' | 'video' = file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name) ? 'video' : 'audio';
    setBusy('در حال تحلیل صدا…');
    try {
      const wave = await analyzeMedia(file);
      const duration = wave?.duration || await probeDuration(file, kind);
      const parsed = parseTranscript(text);
      let segs: Seg[] = [];
      let note = '';
      if (parsed.kind === 'timed') {
        segs = fixSegs(merge ? mergeCues(parsed.segs) : parsed.segs, duration);
      } else if (wave) {
        const auto = segmentBySilence(wave.frames, wave.frameSec, duration);
        if (parsed.kind === 'plain') {
          const r = alignLines(auto, parsed.lines);
          segs = r.segs;
          if (!r.exact) note = 'تعداد جمله‌ها با مکث‌های صدا نخواند؛ مرزها را در صفحهٔ بعد بازبینی کن.';
        } else {
          segs = auto;
          note = 'متنی نداده بودی؛ جمله‌ها فقط از مکث‌های صدا ساخته شد. متن هر جمله را در صفحهٔ بعد بنویس (یا خالی بگذار).';
        }
      } else {
        showToast('نمودار صدا ساخته نشد و زیرنویس زمان‌دار هم نیست. فایل SRT/VTT یا متن با زمان بده.', true);
        return;
      }
      if (!segs.length) { showToast('جمله‌ای پیدا نشد؛ زیرنویس را بررسی کن', true); return; }
      const id = newClipId();
      setBusy('در حال ذخیره فایل…');
      const ok = await mediaPut(id, file);
      if (!ok) { showToast('ذخیرهٔ فایل در مرورگر ممکن نشد (حافظه یا حالت خصوصی).', true); return; }
      onCreated({
        id, title: title.trim() || titleFromFileName(file.name), lvl, kind, mime: file.type || '', size: file.size,
        duration, createdAt: Date.now(), segs, prog: {}, peaks: wave ? packPeaks(wave.peaks) : undefined,
      });
      if (note) showToast(note);
    } finally { setBusy(''); }
  };

  return (
    <div className={`${cardStack}`}>
      <div className="space-y-1">
        <div className="text-xs font-bold">۱. فایل صوتی یا ویدیویی</div>
        <input type="file" accept="audio/*,video/*,.mp3,.m4a,.aac,.wav,.ogg,.mp4,.mov,.m4v,.webm" onChange={e => { const f = e.target.files?.[0] || null; setFile(f); if (f && !title) setTitle(titleFromFileName(f.name)); }} className="text-xs w-full" />
        <div className="text-2xs text-muted leading-5">صدای واقعی انسان بهترین نتیجه را می‌دهد. فایل فقط روی همین دستگاه ذخیره می‌شود و جایی ارسال نمی‌شود.</div>
      </div>
      <div className="grid grid-cols-1 gap-2">
        <input dir="auto" className={inp} placeholder="عنوان کلیپ" value={title} onChange={e => setTitle(e.target.value)} />
        <LevelChips value={lvl} onChange={setLvl} levels={LEVEL_LIST} all={false} label="سطح (اختیاری)" extra={[{ value: '', label: 'بدون سطح' }]} />
      </div>
      <div className="space-y-1">
        <div className="text-xs font-bold">۲. زیرنویس یا متن (اختیاری ولی توصیه‌شده)</div>
        <textarea
          dir="ltr" rows={6} className={`${inp} font-mono text-xs`} value={text} onChange={e => setText(e.target.value)}
          placeholder={'SRT / VTT یا متن کپی‌شده از Show transcript یوتیوب:\n0:04  Entschuldigung, mein Auto steht drin.\n0:07  Könnten Sie mir helfen?\n\nیا فقط جمله‌ها، هر خط یکی.'}
        />
        <div className="flex items-center gap-2 flex-wrap">
          <label className="text-2xs text-primary font-bold underline cursor-pointer">
            انتخاب فایل زیرنویس (.srt .vtt .txt)
            <input type="file" accept=".srt,.vtt,.txt,text/*" className="hidden" onChange={e => pickText(e.target.files?.[0])} />
          </label>
          <label className="text-2xs flex items-center gap-1.5 mr-auto">
            <input type="checkbox" checked={merge} onChange={e => setMerge(e.target.checked)} />
            تکه‌های زیرنویس را به جملهٔ کامل تبدیل کن
          </label>
        </div>
      </div>
      <button type="button" disabled={!file || !!busy} onClick={build} className={`${btnPrimary} w-full py-3`}>
        {busy || 'ساخت جمله‌ها'}
      </button>
    </div>
  );
};

/* ───────────────────────── بازبینی / ویرایش جمله‌ها ───────────────────────── */
const useMediaUrl = (clipId: string) => {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing'>('loading');
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true; let u = '';
    setState('loading');
    mediaGet(clipId).then(b => {
      if (!alive) return;
      if (!b) { setState('missing'); setUrl(null); return; }
      u = URL.createObjectURL(b); setUrl(u); setState('ok');
    });
    return () => { alive = false; if (u) URL.revokeObjectURL(u); };
  }, [clipId, nonce]);
  return { url, state, reload: () => setNonce(n => n + 1) };
};

const MissingMedia: React.FC<{ clip: ShadowClip; onAttached: () => void }> = ({ clip, onAttached }) => (
  <div className={`${cardStack} text-sm`}>
    <div className="font-bold">فایل این کلیپ روی این دستگاه نیست</div>
    <div className="text-xs text-muted leading-6">متن و پیشرفت از پشتیبان/ابر آمده، ولی خودِ فایل فقط روی دستگاهی است که اضافه شده. همان فایل را دوباره انتخاب کن تا جمله‌ها و زمان‌ها همان بمانند.</div>
    <input type="file" accept="audio/*,video/*" className="text-xs" onChange={async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (await mediaPut(clip.id, f)) { showToast('فایل افزوده شد'); onAttached(); } else showToast('ذخیرهٔ فایل ممکن نشد', true);
    }} />
  </div>
);

const EditView: React.FC<{ clip: ShadowClip; onSave: (c: ShadowClip) => void }> = ({ clip, onSave }) => {
  const [segs, setSegs] = useState<Seg[]>(clip.segs);
  const [title, setTitle] = useState(clip.title);
  const [lvl, setLvl] = useState(clip.lvl);
  const { url, state, reload } = useMediaUrl(clip.id);
  const mRef = useRef<HTMLMediaElement | null>(null);
  const stopAt = useRef<number | null>(null);

  const playRange = (s: Seg) => {
    const m = mRef.current;
    if (!m) return;
    stopAt.current = s.end;
    m.currentTime = s.start;
    m.playbackRate = 1;
    m.play().catch(() => undefined);
  };
  const upd = (i: number, patch: Partial<Seg>) => setSegs(a => a.map((s, k) => (k === i ? { ...s, ...patch } : s)));
  const num = (v: string, fallback: number) => { const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? Math.max(0, n) : fallback; };

  if (state === 'missing') return <MissingMedia clip={clip} onAttached={reload} />;
  const mediaProps = {
    ref: mRef as React.Ref<any>, src: url || undefined, preload: 'auto' as const,
    onTimeUpdate: () => { const m = mRef.current; if (m && stopAt.current != null && m.currentTime >= stopAt.current) { m.pause(); stopAt.current = null; } },
  };

  return (
    <div className="space-y-3">
      {clip.kind === 'video'
        ? <video {...mediaProps} playsInline className="w-full max-h-48 rounded-xl bg-black" />
        : <audio {...mediaProps} className="hidden" />}
      <div className={cardStack}>
        <input dir="auto" className={inp} value={title} onChange={e => setTitle(e.target.value)} placeholder="عنوان" />
        <LevelChips value={lvl} onChange={setLvl} all={false} label={false} extra={[{ value: '', label: 'بدون سطح' }]} />
        <div className="text-2xs text-muted leading-5">مرز هر جمله را بررسی کن: دکمهٔ ▶ همان بازه را پخش می‌کند. اگر ابتدا یا انتهای جمله بریده می‌شود، شروع/پایان را کمی تغییر بده.</div>
      </div>
      {segs.map((s, i) => (
        <div key={i} className={`${card} space-y-2`}>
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
                <IconBtn title="ادغام با جملهٔ بعد" onClick={() => setSegs(a => [...a.slice(0, i), { start: a[i].start, end: a[i + 1].end, de: `${a[i].de} ${a[i + 1].de}`.trim() }, ...a.slice(i + 2)])}><Merge size={16} className="text-primary" /></IconBtn>
              )}
              <IconBtn title="حذف جمله" danger onClick={() => setSegs(a => a.filter((_, k) => k !== i))}><Trash2 size={16} /></IconBtn>
            </div>
          </div>
          <textarea dir="ltr" rows={2} className={inp} value={s.de} placeholder="متن آلمانی این جمله (خالی = فقط شنیدن و تکرار)" onChange={e => upd(i, { de: e.target.value })} />
        </div>
      ))}
      <button
        type="button" className={`${btnPrimary} w-full py-3`}
        onClick={() => {
          const clean = segs.filter(s => s.end - s.start >= 0.2).sort((a, b) => a.start - b.start);
          if (!clean.length) { showToast('دست‌کم یک جمله لازم است', true); return; }
          onSave({ ...clip, title: title.trim() || clip.title, lvl, segs: clean, prog: {} });
        }}
      >ذخیره و شروع تمرین</button>
    </div>
  );
};

/* ───────────────────────── تمرین جمله‌به‌جمله ───────────────────────── */
const PlayView: React.FC<{
  clip: ShadowClip; words: Word[]; onChange: (c: ShadowClip) => void; onFinish: () => void; onEdit: () => void;
}> = ({ clip, words, onChange, onFinish, onEdit }) => {
  const { url, state, reload } = useMediaUrl(clip.id);
  const mRef = useRef<HTMLMediaElement | null>(null);
  const [idx, setIdx] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [rate, setRate] = useState<number>(1);
  const [watchOnly, setWatchOnly] = useState(false);
  const [loop, setLoop] = useState(false);
  const [show, setShow] = useState<ShowMode>(() => (lsGet(SHOW_KEY, 'always') as ShowMode));
  const [strict, setStrict] = useState<number>(() => Number(lsGet(STRICT_KEY, '75')) || 75);
  const [res, setRes] = useState<(MarkResult & { heard: string }) | null>(null);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState('');
  const [peek, setPeek] = useState(false);
  const [trans, setTrans] = useState(false);
  const clipRef = useRef(clip); clipRef.current = clip;
  const st = useRef({ idx, watchOnly, loop, rate });
  st.current = { idx, watchOnly, loop, rate };
  const { known, hard } = useMemo(() => buildKnown(words), [words]);
  const peaks = useMemo(() => unpackPeaks(clip.peaks), [clip.peaks]);

  const segs = clip.segs;
  const seg = segs[Math.min(idx, segs.length - 1)];
  const hasText = !!seg?.de.trim();

  const applyRate = (m: HTMLMediaElement, r: number) => {
    m.playbackRate = r;
    (m as any).preservesPitch = true; (m as any).webkitPreservesPitch = true; (m as any).mozPreservesPitch = true;
  };

  const playSeg = useCallback(async (i: number) => {
    const m = mRef.current;
    const s = clipRef.current.segs[i];
    if (!m || !s) return;
    setIdx(i); setStopped(false); setRes(null); setErr(''); setPeek(false); setTrans(false);
    try {
      if (m.readyState < 1) await new Promise<void>(r => { m.addEventListener('loadedmetadata', () => r(), { once: true }); setTimeout(r, 3000); });
      m.currentTime = Math.max(0, s.start);
      applyRate(m, st.current.rate);
      await m.play();
      setPlaying(true);
    } catch { setPlaying(false); }
  }, []);

  // حلقهٔ پخش: توقف دقیق در پایان جمله (rAF دقیق‌تر از timeupdate است)
  useEffect(() => {
    if (!playing) return;
    let raf = 0; let last = 0;
    const tick = () => {
      const m = mRef.current;
      if (m) {
        const cur = m.currentTime;
        if (Math.abs(cur - last) > 0.04) { last = cur; setT(cur); }
        const { idx: i, watchOnly: wo, loop: lp } = st.current;
        const s = clipRef.current.segs[i];
        if (s && cur >= s.end + TAIL) {
          if (wo) {
            const ni = segIndexAt(clipRef.current.segs, cur);
            if (ni >= 0 && ni !== i) setIdx(ni);
          } else if (lp) { m.currentTime = s.start; }
          else { m.pause(); m.currentTime = s.end; setPlaying(false); setStopped(true); setT(s.end); return; }
        }
        if (m.ended) { setPlaying(false); setStopped(true); return; }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => { const m = mRef.current; if (m) applyRate(m, rate); }, [rate, url]);
  useEffect(() => () => { mRef.current?.pause(); }, []);

  const pause = () => { mRef.current?.pause(); setPlaying(false); };
  const toggle = () => { if (playing) pause(); else if (stopped || !t) playSeg(idx); else mRef.current?.play().then(() => setPlaying(true)).catch(() => undefined); };

  const setProg = (i: number, patch: { learned?: boolean; best?: number; tries?: number }) => {
    const c = clipRef.current;
    const prev = c.prog?.[i] || {};
    onChange({ ...c, prog: { ...c.prog, [i]: { ...prev, ...patch } } });
  };

  const goNext = (learned?: boolean) => {
    if (learned !== undefined) setProg(idx, { learned });
    if (idx >= segs.length - 1) { pause(); recordPractice(1); onFinish(); return; }
    playSeg(idx + 1);
  };
  const goPrev = () => { if (idx > 0) playSeg(idx - 1); };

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

  if (state === 'missing') return <MissingMedia clip={clip} onAttached={reload} />;
  if (!seg) return <div className={`${card} text-sm`}>این کلیپ جمله‌ای ندارد. <button className="text-primary font-bold underline" onClick={onEdit}>ویرایش</button></div>;

  const mediaProps = { ref: mRef as React.Ref<any>, src: url || undefined, preload: 'auto' as const, onEnded: () => { setPlaying(false); setStopped(true); } };
  const showText = show === 'always' || peek || (show === 'after' && (stopped || !!res));
  const passed = !!res && res.score >= strict;
  const tokens = seg.de.split(/\s+/).filter(Boolean);

  const renderDe = () => {
    if (res) {
      return res.tokens.map((tk, i) => (
        <span key={i} className={tk.mark === 'ok' ? 'text-emerald-600' : tk.mark === 'near' ? 'text-amber-600' : 'text-rose-600'}>{tk.raw}{' '}</span>
      ));
    }
    return tokens.map((raw, i) => {
      const n = normToken(raw);
      const isNew = n.length >= 2 && !known.has(n);
      const isHard = hard.has(n);
      return <span key={i} className={isHard ? 'text-accent' : isNew ? 'underline decoration-dotted decoration-primary underline-offset-8' : ''}>{raw}{' '}</span>;
    });
  };

  return (
    <div className="space-y-3">
      {clip.kind === 'video'
        ? <video {...mediaProps} playsInline className="w-full max-h-56 rounded-xl bg-black" />
        : <audio {...mediaProps} className="hidden" />}

      <div className="text-2xs text-muted flex items-center justify-between">
        <span dir="ltr">{faNum(idx + 1)}/{faNum(segs.length)}</span>
        <button type="button" onClick={onEdit} className="text-primary font-bold underline">ویرایش مرز و متن جمله‌ها</button>
      </div>

      <div className="rounded-2xl bg-slate-900 p-3 space-y-2" dir="ltr">
        <Wave peaks={peaks} segs={segs} cur={idx} t={t} duration={clip.duration} onSeek={time => { const i = segIndexAt(segs, time); if (i >= 0) playSeg(i); }} />
        <div className="flex items-center justify-center gap-4 text-white">
          <button type="button" aria-label="جملهٔ قبل" onClick={goPrev} disabled={idx === 0} className="p-2 disabled:opacity-30"><SkipBack size={20} /></button>
          <button type="button" aria-label="پخش دوباره" onClick={() => playSeg(idx)} className="p-2"><RotateCcw size={20} /></button>
          <button type="button" aria-label={playing ? 'توقف' : 'پخش'} onClick={toggle} className="w-12 h-12 rounded-full bg-violet-600 flex items-center justify-center">
            {playing ? <Pause size={22} /> : <Play size={22} />}
          </button>
          <button type="button" aria-label="تکرار خودکار" onClick={() => setLoop(l => !l)} className={`p-2 rounded-lg ${loop ? 'bg-violet-600' : ''}`}><Repeat size={20} /></button>
          <button type="button" aria-label="جملهٔ بعد" onClick={() => goNext()} className="p-2"><SkipForward size={20} /></button>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap justify-center">
        {RATES.map(r => (
          <button key={r} type="button" onClick={() => setRate(r)} className={chip(rate === r)} dir="ltr">{r}×</button>
        ))}
        <button type="button" onClick={() => setWatchOnly(w => !w)} className={chip(watchOnly)}>فقط تماشا (بدون توقف)</button>
      </div>

      <div className="flex items-center gap-3 justify-center text-2xs text-muted flex-wrap">
        <label className="flex items-center gap-1.5">نمایش متن
          <select className="bg-card border border-line rounded-lg px-2 py-1 text-2xs" value={show} onChange={e => { const v = e.target.value as ShowMode; setShow(v); lsSet(SHOW_KEY, v); }}>
            <option value="always">همیشه</option>
            <option value="after">بعد از پایان جمله</option>
            <option value="hidden">پنهان</option>
          </select>
        </label>
        {show !== 'always' && (
          <button type="button" onClick={() => setPeek(p => !p)} className="flex items-center gap-1 text-primary font-bold">
            {peek ? <EyeOff size={14} /> : <Eye size={14} />} {peek ? 'پنهان' : 'نمایش این جمله'}
          </button>
        )}
        {hasText && <button type="button" onClick={() => setTrans(true)} className="flex items-center gap-1 text-primary font-bold"><Languages size={14} /> ترجمه</button>}
      </div>

      {stopped && !res && !watchOnly && (
        <div className="text-center text-xs font-bold text-amber-600">جمله تمام شد: آن را با صدای بلند تکرار کن (دکمهٔ میکروفون) یا رد شو.</div>
      )}

      <div className={`${card} text-center`}>
        {hasText ? (
          showText
            ? <div dir="ltr" className="text-xl sm:text-2xl font-bold leading-10">{renderDe()}</div>
            : <div className="text-sm text-muted py-3">متن پنهان است؛ گوش بده و تکرار کن.</div>
        ) : (
          <div className="text-sm text-muted py-2">برای این جمله متنی ثبت نشده؛ فقط بشنو و تکرار کن.</div>
        )}
        {showText && hasText && (
          <div className="text-2xs text-muted mt-2 leading-5">زیر واژه‌های خط‌چین = در کتابخانهٔ تو نیست · رنگ نارنجی‌قرمز = واژهٔ سخت تو · روی هر واژه بزن تا معنی‌اش را ببینی.</div>
        )}
      </div>

      {hasText && (
        <div className="flex flex-col items-center gap-2">
          {res && (
            <div className="w-full space-y-1.5 text-center">
              <div className={`w-16 h-16 mx-auto rounded-full border-2 flex items-center justify-center text-2xl ${passed ? 'border-emerald-400 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30' : 'border-rose-300 text-rose-500 bg-rose-50 dark:bg-rose-950/30'}`}>{passed ? '✓' : '✕'}</div>
              <div className="text-xs text-muted">{passed ? 'عالی؛ می‌توانی بروی جملهٔ بعد.' : 'می‌توانی دوباره امتحان کنی یا بروی جملهٔ بعد.'}</div>
              <div className="h-2 rounded-full bg-sunken overflow-hidden max-w-xs mx-auto"><div className={`h-full ${passed ? 'bg-emerald-500' : 'bg-rose-400'}`} style={{ width: `${res.score}%` }} /></div>
              <div className="text-2xs text-muted">میزان تطابق: <b className={passed ? 'text-emerald-600' : 'text-rose-500'}>{faNum(res.score)}٪</b> · نیاز: {faNum(strict)}٪</div>
              {res.heard && <div dir="ltr" className="text-2xs text-subtle">شنیده‌شده: {res.heard}</div>}
            </div>
          )}
          {err && <div className="text-xs text-danger text-center">{err}</div>}
          <button type="button" onClick={speak} disabled={listening} className={`${btnPrimary} flex items-center gap-2 px-6 py-3 ${listening ? 'animate-pulse' : ''}`}>
            <Mic size={18} /> {listening ? 'در حال گوش دادن…' : res ? 'دوباره بگو' : 'تکرار با میکروفون'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => goNext(false)} className="rounded-xl py-3 text-xs font-bold bg-danger-soft text-danger border border-red-200 dark:border-red-900">نتونستم بگم، بعدی</button>
        <button type="button" onClick={() => goNext(true)} className="rounded-xl py-3 text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900">یاد گرفتم، بعدی</button>
      </div>

      {hasText && (
        <div className={`${card} space-y-1`}>
          <div className="flex items-center justify-between text-xs font-bold"><span>سخت‌گیری تشخیص تلفظ</span><span className="text-primary" dir="ltr">{faNum(strict)}٪</span></div>
          <input type="range" min={50} max={100} step={5} value={strict} onChange={e => { const v = Number(e.target.value); setStrict(v); lsSet(STRICT_KEY, String(v)); }} className="w-full accent-[var(--color-primary,#7c3aed)]" dir="ltr" />
          <div className="flex justify-between text-2xs text-subtle"><span>آسان</span><span>سخت</span></div>
          <div className="text-2xs text-subtle leading-5 flex items-start gap-1"><Volume2 size={12} className="mt-1 flex-shrink-0" />تشخیص گفتار مرورگر کامل نیست؛ اگر درست گفته‌ای ولی رد شد، آستانه را کمتر کن یا «یاد گرفتم» بزن.</div>
        </div>
      )}
      {trans && <PhraseTranslatePopup text={seg.de} onClose={() => setTrans(false)} />}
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
        <button type="button" onClick={onBack} className="rounded-xl px-6 py-2.5 text-xs font-bold border border-line bg-card">بازگشت به کتابخانه</button>
      </div>
    </div>
  );
};

export default ShadowingTrainer;
