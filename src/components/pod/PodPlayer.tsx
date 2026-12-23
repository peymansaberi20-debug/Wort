import React, { useEffect, useState } from 'react';
import { usePodSearchTab } from '../../utils/podDockLayout';
import { ChevronDown, Play, Pause, RotateCcw, RotateCw, SkipForward, SkipBack, List, Heart, X, Moon, Gauge, ListMusic, Mic, Headphones, Bookmark, Repeat, Repeat1 } from 'lucide-react';
import { Art, clock } from './Art';
import { PodTranscript, cachedTx } from './PodTranscript';
import { findShow } from '../../utils/podcasts';
import type { Episode, HandoffTo, Range } from '../../utils/podcasts';
import { enqueue, next, play, seek, setOpen, setRate, setSleep, skip, stop, toggle, usePod, step, toggleLove, requestShow, cycleAB, clearQueue, setStudy, setRepeat, type Repeat as RepeatMode } from '../../utils/podPlayer';
import { addMark } from '../../utils/podStudy';
import { QueueArrows } from './PodStudy';

type Send = (to: HandoffTo, ep: Episode, range: Range) => void;
const RATES = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.75, 2, 2.25, 2.5, 3];
const round = 'rounded-full flex items-center justify-center active:scale-95 transition';

const Full: React.FC<{ onSend: Send; onShow: () => void }> = ({ onSend, onShow }) => {
  const pod = usePod();
  const ep = pod.ep!;
  const [tab, setTab] = useState<'now' | 'text' | 'queue'>('now');
  // دکمهٔ برگشت گوشی فقط پخش‌کننده را می‌بندد
  useEffect(() => {
    window.history.pushState({ wbPod: true }, '');
    const onPop = () => setOpen(false);
    window.addEventListener('popstate', onPop);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('popstate', onPop); document.body.style.overflow = overflow; };
  }, []);
  const close = () => { if (window.history.state?.wbPod) window.history.back(); else setOpen(false); };
  const send = (to: HandoffTo) => {
    const r = cachedTx(ep.id)?.ai.at(-1) || { from: 0, to: 0 }; // همان بازهٔ Whisper ← از حافظه، بدون سهمیه
    close(); setTimeout(() => onSend(to, ep, r), 80);
  };
  const [marked, setMarked] = useState(false);
  const dur = pod.dur || 1;
  const loved = pod.loved.some(x => x.id === ep.id);
  const [finding, setFinding] = useState(false);
  const [failed, setFailed] = useState(false);
  const toShow = async () => {
    setFinding(true); setFailed(false);
    const s = await findShow(ep);
    setFinding(false);
    if (!s) return setFailed(true);
    close(); setTimeout(() => { onShow(); requestShow(s); }, 80);
  };
  const mini = 'flex items-center gap-1 px-2 py-1.5 rounded-full border border-line bg-card text-2xs font-bold';
  const pill = 'flex items-center gap-1.5 px-3 py-2 rounded-full border border-line bg-card text-xs font-bold';

  return (
    <div role="dialog" aria-modal="true" aria-label="پخش‌کنندهٔ پادکست" dir="rtl" className="fixed inset-0 z-[900] bg-page flex flex-col" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="w-full max-w-none mx-auto flex flex-col flex-1 min-h-0 px-4">
        <div className="flex items-center gap-2 py-3">
          <button data-no-ico type="button" aria-label="کوچک کردن" onClick={close} className={`${round} w-10 h-10 bg-card border border-line`}><ChevronDown size={20} /></button>
          <button data-no-ico type="button" aria-label="صفحهٔ این پادکست و فهرست قسمت‌ها" disabled={finding} onClick={toShow} className={`${round} w-10 h-10 bg-card border border-line ${finding ? 'animate-pulse' : ''}`}><List size={20} /></button>
          <div className="flex-1 flex justify-center gap-1">
            {([['now', 'پخش'], ['text', 'متن'], ['queue', `صف (${pod.queue.length})`]] as const).map(([k, l]) => (
              <button data-no-ico key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`px-4 py-1.5 rounded-full text-xs font-bold ${tab === k ? 'bg-primary-solid text-white' : 'text-muted'} ${k === 'now' ? 'md:hidden' : ''}`}>{l}</button>
            ))}
          </div>
          <button data-no-ico type="button" aria-label="توقف و بستن" onClick={() => { close(); stop(); }} className={`${round} w-10 h-10 text-muted`}><X size={18} /></button>
        </div>

        <div className="flex-1 min-h-0 md:grid md:grid-cols-2 md:gap-8">
          <div className={`${tab === 'now' ? 'flex' : 'hidden'} md:flex h-full min-h-0 flex-col items-center justify-center gap-4 overflow-y-auto`}>
            <Art src={ep.art} className="w-[min(68vw,34dvh,20rem)] aspect-square rounded-3xl shadow-lg shrink-0" />
            <div className="text-center w-full" dir="ltr">
              <h2 className="text-lg font-extrabold leading-snug line-clamp-2">{ep.title}</h2>
              <p className="text-sm text-primary font-bold truncate">{ep.show}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button data-no-ico type="button" onClick={() => send('shadow')} className={pill}><Mic size={14} />تمرین Shadowing</button>
              <button data-no-ico type="button" onClick={() => send('hoeren')} className={pill}><Headphones size={14} />تمرین Hören</button>
              <button data-no-ico type="button" aria-pressed={loved} onClick={() => toggleLove(ep)} className={`${pill} ${loved ? 'text-primary' : ''}`}><Heart size={14} fill={loved ? 'currentColor' : 'none'} />محبوب</button>
            </div>
          </div>
          <div className={`${tab === 'now' ? 'hidden md:block' : ''} h-full min-h-0`}>
            {tab === 'queue' ? (
              <div className="h-full overflow-y-auto space-y-2">
                {!pod.queue.length && <p className="text-sm text-muted text-center py-8">صف پخش خالی است. از فهرست قسمت‌ها «افزودن به صف» را بزن.</p>}
                {!!pod.queue.length && <button data-no-ico type="button" onClick={clearQueue} className="text-xs font-bold text-danger">خالی کردن صف</button>}
                {pod.queue.map((q, i) => (
                  <div key={q.id} className="flex items-center gap-2 p-2 rounded-2xl bg-card border border-line">
                    <button data-no-ico type="button" onClick={() => { enqueue(q); play(q); }} dir="ltr" className="flex-1 min-w-0 flex items-center gap-2 text-left">
                      <Art src={q.art} className="w-11 h-11 rounded-lg" /><span className="text-xs font-bold line-clamp-2">{q.title}</span>
                    </button>
                    <QueueArrows id={q.id} i={i} n={pod.queue.length} />
                    <button data-no-ico type="button" aria-label="حذف از صف" onClick={() => enqueue(q)} className="p-2 text-muted"><X size={16} /></button>
                  </div>
                ))}
              </div>
            ) : <PodTranscript key={ep.id} ep={ep} />}
          </div>
        </div>

        <div className="py-3 space-y-2">
          {failed && <p className="text-xs font-bold text-danger text-center">صفحهٔ این پادکست پیدا نشد؛ اتصال را بررسی کن.</p>}
          {pod.error && <p className="text-xs font-bold text-danger text-center">{pod.error}</p>}
          <div className="flex justify-center items-center gap-1 whitespace-nowrap">
            <button data-no-ico type="button" aria-pressed={!!pod.loop} onClick={cycleAB} className={`${mini} ${pod.loop ? 'text-primary' : ''}`}><Repeat size={13} />{!pod.loop ? 'تکرار: شروع A' : pod.loop.b == null ? `پایان B (${clock(pod.loop.a)})` : 'پایان تکرار'}</button>
            {!!cachedTx(ep.id)?.segs.length && (
              <div className={`${mini} ${pod.auto ? 'text-primary' : ''}`}>
                <label className="flex items-center gap-1"><input type="checkbox" checked={pod.auto} onChange={e => setStudy({ auto: e.target.checked })} />توقف هر جمله</label>
                {pod.auto && (
                  <select aria-label="ادامهٔ پخش" value={pod.gap} onChange={e => setStudy({ gap: +e.target.value })} className="bg-transparent outline-none max-w-16">
                    <option value={0}>دستی</option>{[2, 3, 4, 6, 8, 10, 15].map(n => <option key={n} value={n}>{n} ث</option>)}<option value={-1}>قدر جمله</option>
                  </select>
                )}
              </div>
            )}
            <button data-no-ico type="button" aria-label="نشان این لحظه" onClick={() => { addMark(ep, pod.time); setMarked(true); setTimeout(() => setMarked(false), 1500); }} className={mini}><Bookmark size={13} fill={marked ? 'currentColor' : 'none'} />{marked ? 'شد' : 'نشان'}</button>
          </div>
          <div className="flex justify-center">
            <label className={`${mini} ${pod.repeat !== 'off' ? 'text-primary' : ''}`}>
              {pod.repeat === 'one' ? <Repeat1 size={14} /> : <Repeat size={14} />}تکرار:
              <select aria-label="تکرار قسمت‌ها" value={pod.repeat} onChange={e => setRepeat(e.target.value as RepeatMode)} className="bg-transparent outline-none">
                <option value="off">هیچ‌کدام</option><option value="one">همین قسمت</option><option value="queue">همهٔ لیست پخش</option><option value="show">همهٔ قسمت‌های این پادکست</option>
              </select>
            </label>
          </div>
          <div dir="ltr">
            <input type="range" aria-label="موقعیت پخش" min={0} max={dur} step={1} value={Math.min(pod.time, dur)} onChange={e => seek(+e.target.value)} className="w-full accent-[var(--color-primary-solid)]" />
            <div className="flex justify-between text-2xs text-muted tabular-nums"><span>{clock(pod.time)}</span><span>-{clock(dur - pod.time)}</span></div>
          </div>
          <div dir="ltr" className="flex items-center justify-between max-w-md mx-auto">
            <label className="relative flex flex-col items-center w-12 text-2xs font-bold text-muted">
              <Gauge size={20} />{pod.rate}×
              <select aria-label="سرعت پخش" value={pod.rate} onChange={e => setRate(+e.target.value)} className="absolute inset-0 opacity-0">{RATES.map(r => <option key={r} value={r}>{r}×</option>)}</select>
            </label>
            <button data-no-ico type="button" aria-label="قسمت قبلی" onClick={() => step(-1)} className={`${round} w-10 h-10`}><SkipBack size={24} fill="currentColor" /></button>
            <button data-no-ico type="button" aria-label="۱۵ ثانیه عقب" onClick={() => skip(-15)} className={`${round} w-12 h-12 relative`}><RotateCcw size={30} /><span className="absolute text-[9px] font-bold">15</span></button>
            <button data-no-ico type="button" aria-label={pod.playing ? 'توقف' : 'پخش'} onClick={toggle} className={`${round} w-18 h-18 bg-primary-solid text-white shadow-lg ${pod.loading ? 'animate-pulse' : ''}`}>{pod.playing ? <Pause size={32} fill="currentColor" /> : <Play size={32} fill="currentColor" />}</button>
            <button data-no-ico type="button" aria-label="۱۵ ثانیه جلو" onClick={() => skip(15)} className={`${round} w-12 h-12 relative`}><RotateCw size={30} /><span className="absolute text-[9px] font-bold">15</span></button>
            <button data-no-ico type="button" aria-label="قسمت بعدی" onClick={() => step(1)} className={`${round} w-10 h-10`}><SkipForward size={24} fill="currentColor" /></button>
            <label className={`relative flex flex-col items-center w-12 text-2xs font-bold ${pod.sleep ? 'text-primary' : 'text-muted'}`}>
              <Moon size={20} />{pod.sleep === 'end' ? 'پایان' : pod.sleep ? clock((pod.sleep - Date.now()) / 1000) : 'خواب'}
              <select aria-label="تایمر خواب" value="x" onChange={e => { const v = e.target.value; setSleep(v === 'end' ? 'end' : +v || null); }} className="absolute inset-0 opacity-0">
                <option value="x" disabled>تایمر خواب</option><option value="0">خاموش</option>
                {[10, 20, 30, 45, 60].map(m => <option key={m} value={m}>{m} دقیقه</option>)}<option value="end">پایان همین قسمت</option>
              </select>
            </label>
          </div>
          {!!pod.queue.length && <button data-no-ico type="button" onClick={next} className="mx-auto flex items-center gap-1.5 text-2xs font-bold text-muted"><SkipForward size={14} />قسمت بعدی در صف<ListMusic size={14} /></button>}
        </div>
      </div>
    </div>
  );
};

/** پخش‌کنندهٔ کوچک + کامل؛ یک بار در App */
export const PodDock: React.FC<{ onSend: Send; onShow: () => void }> = ({ onSend, onShow }) => {
  const pod = usePod();
  const compact = usePodSearchTab();
  if (!pod.ep) return null;
  return (
    <>
      <div aria-hidden className={compact ? 'h-4' : 'h-28'} />
      {compact ? (
      <div dir="ltr" data-no-swipe data-pod-dock className="fixed z-[35] left-2 right-[4.5rem] bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-4 md:left-auto md:right-[calc(var(--wb-nav-w,270px)+6.75rem)] md:w-96 h-14 rounded-2xl bg-card border border-line shadow-lg overflow-hidden flex items-center gap-1 px-1.5">
        <button data-no-ico type="button" onClick={() => setOpen(true)} className="flex-1 min-w-0 flex items-center gap-2 text-left" aria-label="باز کردن پخش‌کننده">
          <Art src={pod.ep.art} className="w-10 h-10 rounded-lg shrink-0" />
          <span className="min-w-0"><span className="block text-xs font-bold truncate">{pod.ep.title}</span><span dir="auto" className={`block text-2xs truncate ${pod.error ? 'text-danger font-bold' : 'text-muted'}`}>{pod.error || pod.ep.show}</span></span>
        </button>
        <button data-no-ico type="button" aria-label={pod.playing ? 'توقف' : 'پخش'} onClick={toggle} className={`${round} shrink-0 w-10 h-10 bg-primary-solid text-white ${pod.loading ? 'animate-pulse' : ''}`}>{pod.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
        <button data-no-ico type="button" aria-label="بستن" onClick={stop} className={`${round} shrink-0 w-8 h-8 text-muted`}><X size={16} /></button>
        <span aria-hidden className="absolute left-0 bottom-0 h-0.5 bg-primary-solid" style={{ width: `${Math.min(100, (pod.time / (pod.dur || 1)) * 100)}%` }} />
      </div>
      ) : (
      <div dir="rtl" data-no-swipe data-pod-dock className="fixed z-[35] inset-x-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-4 md:left-6 md:right-[calc(var(--wb-nav-w,270px)+2.75rem)] rounded-2xl bg-card border border-line shadow-lg overflow-hidden">
        <div className="flex items-center gap-2 p-2">
          <button data-no-ico type="button" onClick={() => setOpen(true)} className="flex-1 min-w-0 flex items-center gap-2 text-right" aria-label="باز کردن پخش‌کننده">
            <Art src={pod.ep.art} className="w-11 h-11 rounded-xl shrink-0" />
            <span className="min-w-0" dir="ltr"><span className="block text-xs font-bold truncate text-left">{pod.ep.title}</span><span className="block text-2xs text-muted truncate text-left">{pod.ep.show}</span></span>
          </button>
          <div dir="ltr" className="flex items-center shrink-0">
            <button data-no-ico type="button" aria-label="قسمت قبلی" onClick={() => step(-1)} className={`${round} w-8 h-8`}><SkipBack size={17} fill="currentColor" /></button>
            <button data-no-ico type="button" aria-label={pod.playing ? 'توقف' : 'پخش'} onClick={toggle} className={`${round} w-10 h-10 bg-primary-solid text-white ${pod.loading ? 'animate-pulse' : ''}`}>{pod.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</button>
            <button data-no-ico type="button" aria-label="قسمت بعدی" onClick={() => step(1)} className={`${round} w-8 h-8`}><SkipForward size={17} fill="currentColor" /></button>
          </div>
          <button data-no-ico type="button" aria-label="بستن" onClick={stop} className={`${round} w-8 h-8 text-muted`}><X size={16} /></button>
        </div>
        {pod.error && <p className="px-3 pb-1 text-2xs font-bold text-danger">{pod.error}</p>}
        <div dir="ltr" className="flex items-center gap-2 px-3 pb-1 text-2xs text-muted tabular-nums">
          <span>{clock(pod.time)}</span>
          <input type="range" aria-label="موقعیت پخش" min={0} max={pod.dur || 1} step={1} value={Math.min(pod.time, pod.dur || 1)} onChange={e => seek(+e.target.value)} className="flex-1 min-w-0 h-7 cursor-pointer touch-none accent-[var(--color-primary-solid)]" />
          <span>{clock(pod.dur)}</span>
        </div>
      </div>
      )}
      {pod.open && <Full onSend={onSend} onShow={onShow} />}
    </>
  );
};
