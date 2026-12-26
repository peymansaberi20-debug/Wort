/**
 * ShadowingCropper — کادر برش CSS روی <video> واقعی
 * ZoomFrame (پنجرهٔ نمایش: اندازه، نسبت، زوم، جابه‌جایی) برای یوتیوب هم استفاده می‌شود.
 * چرا CSS و نه react-easy-crop؟ چون MediaDriver باید به همان <video> واقعی وصل شود
 * تا کنترل‌های play/pause/seek در PlayView کار کنند.
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ExternalLink, Eye, EyeOff, Frame, Maximize, Minus, Plus, RotateCcw, Scaling } from 'lucide-react';
import { htmlDriver, type MediaDriver } from '../utils/shadowDriver';

const ASPECT_PRESETS = [
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
  { label: '1:1', value: 1 },
  { label: '9:16', value: 9 / 16 },
];

const MIN_H = 120;
const maxH = () => window.innerHeight * 0.8;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** حد جابه‌جایی: ۲۰٪ + بخشی که زوم بیرون از کادر برده است */
const panLimit = (z: number) => (z - 1) / 2 + 0.2;

interface FrameProps {
  children: React.ReactNode;
  /** ارتفاع اولیه؛ null یعنی اندازهٔ خودکار با autoClass */
  initialHeight: number | null;
  autoClass?: string;
  /** لایهٔ کشیدن همیشه فعال باشد؛ برای یوتیوب فقط هنگام زوم تا کلیک روی خود پخش‌کننده کار کند */
  dragAlways?: boolean;
  /** تمام‌صفحه: ویدیو کل فضا را پر می‌کند (بدون کشیدگی) و ابزارهای کادر پنهان می‌شوند؛ خود ویدیو دوباره mount نمی‌شود */
  fill?: boolean;
  /** false = ردیف نسبت/اندازه پنهان (زوم و دستهٔ کشیدن روی تصویر می‌مانند) */
  tools?: boolean;
  /** سقف ارتفاع کادر، مثلاً برای ویدیوی چسبان */
  maxHeight?: string;
  /** ویدیو کنترل‌های خودش را پایین دارد؛ لغزندهٔ زوم بالاتر می‌نشیند */
  nativeControls?: boolean;
  /** محتوای با اندازهٔ ثابت (ویجت YouGlish): بدون بارگذاری دوباره، با CSS هم‌اندازهٔ کادر می‌شود */
  natural?: { width: number; height: number };
  /** آیکون‌های روی ویدیو: تمام‌صفحه، پنهان‌کردن، اندازه و منبع */
  actions?: VideoActions;
}

export interface VideoActions {
  onFs: () => void;
  onHide?: () => void;
  onTools?: () => void;
  source?: { url: string; label?: string };
}

const overBtn = 'w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white';
const overBox = 'absolute right-1.5 z-10 flex items-center gap-0.5 rounded-full bg-black/55 p-0.5';

const SourceLink: React.FC<{ source: NonNullable<VideoActions['source']>; className: string }> = ({ source, className }) => (
  <a data-no-ico href={source.url} target="_blank" rel="noreferrer" aria-label={source.label || 'منبع اصلی'} title={source.label || 'منبع اصلی'} className={className}><ExternalLink size={16} /></a>
);

/** وقتی ویدیو پنهان است آیکون‌های روی آن دیده نمی‌شوند؛ این ردیف کوچک جای آن‌ها می‌نشیند */
export const VideoShowBar: React.FC<{ onShow: () => void; onFs: () => void; source?: VideoActions['source'] }> = ({ onShow, onFs, source }) => {
  const b = 'w-9 h-9 rounded-full border border-line bg-card text-ink flex items-center justify-center';
  return (
    <div className="flex items-center justify-center gap-2" dir="ltr">
      <button data-no-ico type="button" onClick={onShow} aria-label="نمایش ویدیو" title="نمایش ویدیو" className={b}><Eye size={16} /></button>
      <button data-no-ico type="button" onClick={onFs} aria-label="تمام‌صفحه" title="تمام‌صفحه" className={b}><Maximize size={16} /></button>
      {source && <SourceLink source={source} className={b} />}
    </div>
  );
};

export const ZoomFrame: React.FC<FrameProps> = ({ children, initialHeight, autoClass = '', dragAlways, fill, tools = true, maxHeight, nativeControls, natural, actions }) => {
  /** آیکون‌های روی ویدیو فقط با بودن موس روی آن، فوکوس صفحه‌کلید یا لمس دیده می‌شوند */
  const [touched, setTouched] = useState(false);
  const touchTimer = useRef(0);
  // ردیف «اندازهٔ پنجره» اگر چند ثانیه دست نخورد، خودش بسته می‌شود
  const [toolUse, setToolUse] = useState(0);
  const closeTools = useRef<(() => void) | undefined>(undefined);
  closeTools.current = actions?.onTools;
  useEffect(() => {
    if (!tools || fill || !closeTools.current) return;
    const t = window.setTimeout(() => closeTools.current?.(), 4000);
    return () => clearTimeout(t);
  }, [tools, fill, toolUse]);
  const reveal = () => {
    setTouched(true);
    clearTimeout(touchTimer.current);
    touchTimer.current = window.setTimeout(() => setTouched(false), 3500);
  };
  useEffect(() => () => clearTimeout(touchTimer.current), []);
  const veil = `transition-opacity ${touched ? 'opacity-100' : 'opacity-0 pointer-events-none group-hover/video:opacity-100 group-hover/video:pointer-events-auto group-has-[:focus-visible]/video:opacity-100 group-has-[:focus-visible]/video:pointer-events-auto'}`;
  /** 0 = کامل (فقط برای محتوای natural) */
  const [picked, setAspect] = useState(natural ? 0 : 16 / 9);
  const aspect = picked || (natural ? natural.width / Math.max(1, natural.height) : 16 / 9);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // درصد جابه‌جایی ویدیو (0 = مرکز)
  const [zoom, setZoom] = useState(1);
  const [height, setHeight] = useState<number | null>(initialHeight);

  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const curH = () => boxRef.current?.offsetHeight || height || 320;
  const resize = (h: number) => setHeight(clamp(h, MIN_H, maxH()));

  const changeZoom = useCallback((z: number) => {
    const next = clamp(Math.round(z * 10) / 10, 1, 3);
    const lim = panLimit(next);
    setZoom(next);
    setOffset(o => ({ x: clamp(o.x, -lim, lim), y: clamp(o.y, -lim, lim) }));
  }, []);

  const isNatural = !!natural;
  useEffect(() => {
    const el = boxRef.current;
    if (!isNatural || !el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [isNatural]);
  let naturalStyle: React.CSSProperties | undefined;
  if (natural) {
    const { width: w, height: h } = natural;
    // تمام‌صفحه: کل ویجت دیده شود؛ در حالت عادی کادر را پر کند (اضافهٔ پایین/کنارها بریده می‌شود)
    const k = !size.w ? 1 : (fill ? Math.min : Math.max)(size.w / w, size.h / h);
    naturalStyle = {
      position: 'absolute', width: w, transformOrigin: '0 0', transform: `scale(${k})`,
      left: size.w ? (size.w - w * k) / 2 : 0, top: fill ? Math.max(0, (size.h - h * k) / 2) : 0,
    };
  }

  // Ctrl + چرخ ماوس (یا pinch روی تاچ‌پد) = زوم؛ چرخ ساده صفحه را اسکرول می‌کند
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      changeZoom(zoomRef.current + (e.deltaY < 0 ? 0.1 : -0.1));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [changeZoom]);

  // --- کشیدن گوشهٔ پایین-راست برای تغییر اندازه ---
  const dragH = useRef<{ startX: number; startY: number; startH: number } | null>(null);
  const onHDown = (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragH.current = { startX: e.clientX, startY: e.clientY, startH: curH() };
  };
  const onHMove = (e: React.PointerEvent) => {
    const d = dragH.current;
    if (!d) return;
    // پنجره وسط‌چین است، پس جابه‌جایی افقی دو برابر روی عرض اثر می‌گذارد
    const dy = e.clientY - d.startY, dx = ((e.clientX - d.startX) * 2) / aspect;
    resize(d.startH + (Math.abs(dy) > Math.abs(dx) ? dy : dx));
  };
  const onHUp = () => { dragH.current = null; };

  // --- کشیدن تصویر برای جابه‌جایی ---
  const dragV = useRef<{ startX: number; startY: number; startOff: { x: number; y: number } } | null>(null);
  const onVDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragV.current = { startX: e.clientX, startY: e.clientY, startOff: { ...offset } };
  };
  const onVMove = (e: React.PointerEvent) => {
    if (!dragV.current || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const lim = panLimit(zoom);
    setOffset({
      x: clamp(dragV.current.startOff.x + (e.clientX - dragV.current.startX) / rect.width, -lim, lim),
      y: clamp(dragV.current.startOff.y + (e.clientY - dragV.current.startY) / rect.height, -lim, lim),
    });
  };
  const onVUp = () => { dragV.current = null; };

  const reset = () => { if (natural) setAspect(0); setOffset({ x: 0, y: 0 }); setZoom(1); setHeight(initialHeight); };
  const pickAspect = (a: number) => {
    setAspect(a); setOffset({ x: 0, y: 0 }); setZoom(1);
    // ارتفاع خودکار تا کادر دقیقاً همین نسبت را بگیرد
    resize((rootRef.current?.clientWidth || 0) / a);
  };
  const moved = zoom !== 1 || offset.x !== 0 || offset.y !== 0;
  const btn = 'px-2 py-1 rounded-lg text-2xs font-bold border border-slate-200 dark:border-slate-700 text-slate-500';

  return (
    <div ref={rootRef} className={fill ? 'w-full h-full' : 'w-full space-y-2'} dir="ltr">
      {/* انتخابگر نسبت ابعاد و اندازهٔ پنجره */}
      <div onClick={() => setToolUse(n => n + 1)} className={fill || !tools ? 'hidden' : 'flex gap-1.5 flex-wrap items-center'}>
        {ASPECT_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => pickAspect(p.value)}
            className={`px-2.5 py-1 rounded-lg text-2xs font-bold border-2 transition ${
              Math.abs(picked - p.value) < 0.01
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >{p.label}</button>
        ))}
        {natural && <button data-no-ico type="button" onClick={reset} aria-pressed={!picked} aria-label="کامل" title="کامل" className={`${btn} ${picked ? '' : '!border-primary !text-primary'}`}><Frame size={14} /></button>}
        <button data-no-ico type="button" onClick={reset} aria-label="بازنشانی" title="بازنشانی" className={btn}><RotateCcw size={14} /></button>
        <button data-no-ico type="button" onClick={() => resize(curH() - 40)} aria-label="کوچک‌تر کردن پنجره" title="کوچک‌تر کردن پنجره" className={`${btn} ml-auto`}><Minus size={14} /></button>
        <button data-no-ico type="button" onClick={() => resize(curH() + 40)} aria-label="بزرگ‌تر کردن پنجره" title="بزرگ‌تر کردن پنجره" className={btn}><Plus size={14} /></button>
      </div>

      {/* پنجرهٔ نمایش */}
      <div
        ref={boxRef}
        onClick={reveal}
        onPointerMove={touched ? reveal : undefined}
        style={fill ? undefined : height === null
          ? { aspectRatio: String(aspect), maxHeight }
          : { height, width: `min(100%, ${Math.round(height * aspect)}px)`, maxHeight }}
        className={fill ? 'relative bg-black overflow-hidden w-full h-full' : `group/video relative bg-black rounded-xl overflow-hidden mx-auto max-w-full ${height === null ? `w-full ${autoClass}` : ''}`}
      >
        <div
          className="absolute inset-0"
          style={moved && !fill ? { transform: `translate(${offset.x * 100}%, ${offset.y * 100}%) scale(${zoom})` } : undefined}
        >
          {natural ? <div style={naturalStyle}>{children}</div> : children}
        </div>
        {!fill && (dragAlways || zoom > 1) && (
          <div
            onPointerDown={onVDown} onPointerMove={onVMove} onPointerUp={onVUp} onPointerCancel={onVUp}
            className="absolute inset-0 cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
          />
        )}
        {/* گوشی: لمس داخل iframe به برنامه نمی‌رسد؛ لمس اول آیکون‌ها را نشان می‌دهد و لمس بعدی به خود ویدیو می‌رسد */}
        {!fill && !touched && <div aria-hidden className="absolute inset-0 [@media(hover:hover)]:hidden" />}
        {/* کادر برش */}
        {!fill && <div className="absolute inset-0 pointer-events-none border-2 border-primary/60 rounded-xl" />}

        {!fill && (
          <>
            {/* زوم عمودی، سمت چپ */}
            <div className={`absolute left-1.5 ${nativeControls ? 'top-1.5 h-[62%]' : 'top-1/2 -translate-y-1/2 h-[80%]'} z-10 ${veil} max-h-56 flex flex-col items-center gap-1 rounded-full bg-black/50 px-0.5 py-1.5 text-white`}>
              <input
                type="range" min={1} max={3} step={0.1} value={zoom} aria-label="زوم"
                onChange={(e) => changeZoom(Number(e.target.value))}
                className="flex-1 min-h-0 w-6 cursor-pointer"
                style={{ writingMode: 'vertical-lr', direction: 'rtl', touchAction: 'none' }}
              />
              <span className="text-2xs font-bold">{zoom.toFixed(1)}×</span>
            </div>
            {/* دستهٔ تغییر اندازه: سه خط اریب */}
            <div
              role="separator" aria-label="تغییر اندازهٔ پنجره" tabIndex={0}
              onPointerDown={onHDown} onPointerMove={onHMove} onPointerUp={onHUp} onPointerCancel={onHUp}
              onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); resize(curH() - 20); } if (e.key === 'ArrowDown') { e.preventDefault(); resize(curH() + 20); } }}
              style={{ touchAction: 'none' }}
              className={`absolute right-0 bottom-0 z-10 w-9 h-9 flex items-end justify-end p-1 cursor-nwse-resize select-none ${veil}`}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" stroke="white" strokeWidth="2" strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 2px black)' }} aria-hidden="true">
                <path d="M2 16L16 2M7 16L16 7M12 16L16 12" />
              </svg>
            </div>
          </>
        )}
        {/* بالا-راست: پنهان‌کردن، اندازه، منبع. پایین-راست (بالای کنترل‌های خود ویدیو و دستهٔ اندازه): تمام‌صفحه */}
        {!fill && actions && (
          <>
            {(actions.onHide || actions.onTools || actions.source) && <div className={`${overBox} top-1.5 ${veil}`}>
              {actions.onHide && <button data-no-ico type="button" onClick={actions.onHide} aria-label="پنهان‌کردن ویدیو" title="پنهان‌کردن ویدیو" className={overBtn}><EyeOff size={16} /></button>}
              {actions.onTools && <button data-no-ico type="button" onClick={actions.onTools} aria-pressed={tools} aria-label="اندازه" title="اندازه" className={`${overBtn} ${tools ? 'bg-white/30' : ''}`}><Scaling size={16} /></button>}
              {actions.source && <SourceLink source={actions.source} className={overBtn} />}
            </div>}
            <div className={`${overBox} bottom-12 ${veil}`}>
              <button data-no-ico type="button" onClick={actions.onFs} aria-label="تمام‌صفحه" title="تمام‌صفحه" className={overBtn}><Maximize size={16} /></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

interface Props {
  videoSrc: string;
  onDriver?: (d: MediaDriver | null) => void;
  onEnded?: () => void;
  onError?: (msg: string) => void;
  fill?: boolean;
  tools?: boolean;
  actions?: VideoActions;
}

export const ShadowingCropper: React.FC<Props> = ({ videoSrc, onDriver, onEnded, onError, fill, tools, actions }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cb = useRef({ onDriver, onEnded, onError });
  cb.current = { onDriver, onEnded, onError };

  // اتصال MediaDriver به <video> واقعی
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    cb.current.onDriver?.(htmlDriver(el));
    return () => cb.current.onDriver?.(null);
  }, [videoSrc]);

  return (
    <ZoomFrame initialHeight={320} dragAlways fill={fill} tools={tools} actions={actions}>
      <video
        ref={videoRef}
        src={videoSrc || undefined}
        playsInline
        preload="auto"
        onEnded={() => cb.current.onEnded?.()}
        onError={() => cb.current.onError?.('پخش ویدیو ممکن نشد')}
        className="w-full h-full object-contain"
      />
    </ZoomFrame>
  );
};
