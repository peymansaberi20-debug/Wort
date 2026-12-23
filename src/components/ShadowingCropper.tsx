/**
 * ShadowingCropper — کادر برش CSS روی <video> واقعی
 * چرا CSS و نه react-easy-crop؟ چون MediaDriver باید به همان <video> واقعی وصل شود
 * تا کنترل‌های play/pause/seek در PlayView کار کنند.
 */
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { htmlDriver, type MediaDriver } from '../utils/shadowDriver';

const ASPECT_PRESETS = [
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
  { label: '1:1', value: 1 },
  { label: '9:16', value: 9 / 16 },
];

interface Props {
  videoSrc: string;
  onDriver?: (d: MediaDriver | null) => void;
  onEnded?: () => void;
  onError?: (msg: string) => void;
}

export const ShadowingCropper: React.FC<Props> = ({ videoSrc, onDriver, onEnded, onError }) => {
  const [aspect, setAspect] = useState(16 / 9);
  const [offset, setOffset] = useState({ x: 0, y: 0 }); // درصد جابه‌جایی ویدیو (0 = مرکز)
  const [zoom, setZoom] = useState(1);
  const [containerHeight, setContainerHeight] = useState(320);

  const videoRef = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cb = useRef({ onDriver, onEnded, onError });
  cb.current = { onDriver, onEnded, onError };

  // اتصال MediaDriver به <video> واقعی
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    cb.current.onDriver?.(htmlDriver(el));
    return () => cb.current.onDriver?.(null);
  }, [videoSrc]);

  // --- کشیدن دستهٔ پایین برای تغییر ارتفاع ---
  const dragH = useRef<{ startY: number; startH: number } | null>(null);
  const onHDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragH.current = { startY: e.clientY, startH: containerHeight };
  }, [containerHeight]);
  const onHMove = useCallback((e: React.PointerEvent) => {
    if (!dragH.current) return;
    const dy = e.clientY - dragH.current.startY;
    const next = Math.max(160, Math.min(window.innerHeight * 0.8, dragH.current.startH + dy));
    setContainerHeight(next);
  }, []);
  const onHUp = useCallback((e: React.PointerEvent) => {
    dragH.current = null;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  }, []);

  // --- کشیدن خود ویدیو برای جابه‌جایی (اجازهٔ خروج ۲۰٪ از چپ/راست) ---
  const dragV = useRef<{ startX: number; startY: number; startOff: { x: number; y: number } } | null>(null);
  const onVDown = useCallback((e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragV.current = { startX: e.clientX, startY: e.clientY, startOff: { ...offset } };
  }, [offset]);
  const onVMove = useCallback((e: React.PointerEvent) => {
    if (!dragV.current || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragV.current.startX) / rect.width;
    const dy = (e.clientY - dragV.current.startY) / rect.height;
    // محدودهٔ مجاز: افقی ±۰٫۲ (۲۰٪)، عمودی ±۰٫۲
    const nx = Math.max(-0.2, Math.min(0.2, dragV.current.startOff.x + dx));
    const ny = Math.max(-0.2, Math.min(0.2, dragV.current.startOff.y + dy));
    setOffset({ x: nx, y: ny });
  }, []);
  const onVUp = useCallback((e: React.PointerEvent) => {
    dragV.current = null;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  }, []);

  const reset = () => { setOffset({ x: 0, y: 0 }); setZoom(1); };

  return (
    <div className="w-full space-y-2" dir="ltr">
      {/* انتخابگر نسبت ابعاد */}
      <div className="flex gap-1.5 flex-wrap items-center">
        {ASPECT_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => { setAspect(p.value); reset(); }}
            className={`px-2.5 py-1 rounded-lg text-2xs font-bold border-2 transition ${
              Math.abs(aspect - p.value) < 0.01
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >{p.label}</button>
        ))}
        <button type="button" onClick={reset} className="px-2 py-1 rounded-lg text-2xs font-bold border border-slate-200 dark:border-slate-700 text-slate-500">بازنشانی</button>
      </div>

      {/* کانتینر برش */}
      <div
        ref={boxRef}
        style={{ height: containerHeight, aspectRatio: String(aspect) }}
        className="relative w-full bg-black rounded-xl overflow-hidden mx-auto max-w-full"
      >
        <video
          ref={videoRef}
          src={videoSrc}
          playsInline
          preload="auto"
          onEnded={() => cb.current.onEnded?.()}
          onError={() => cb.current.onError?.('پخش ویدیو ممکن نشد')}
          onPointerDown={onVDown}
          onPointerMove={onVMove}
          onPointerUp={onVUp}
          onPointerCancel={onVUp}
          style={{
            position: 'absolute',
            left: '50%', top: '50%',
            transform: `translate(calc(-50% + ${offset.x * 100}%), calc(-50% + ${offset.y * 100}%)) scale(${zoom})`,
            width: '100%', height: '100%',
            objectFit: 'contain',
            touchAction: 'none',
            cursor: 'grab',
          }}
        />
        {/* کادر برش (خط‌چین) */}
        <div className="absolute inset-0 pointer-events-none border-2 border-primary/60 rounded-xl" />
      </div>

      {/* دستهٔ کشیدن ارتفاع */}
      <div
        onPointerDown={onHDown}
        onPointerMove={onHMove}
        onPointerUp={onHUp}
        onPointerCancel={onHUp}
        style={{ touchAction: 'none' }}
        className="flex items-center justify-center h-7 cursor-row-resize select-none bg-slate-100 dark:bg-slate-800 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition"
      >
        <div className="w-12 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
      </div>

      {/* زوم */}
      <div className="flex items-center gap-2">
        <span className="text-2xs text-muted">زوم</span>
        <input
          type="range" min={1} max={3} step={0.1}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="flex-1" dir="ltr"
        />
        <span className="text-2xs font-bold w-8 text-center" dir="ltr">{zoom.toFixed(1)}×</span>
      </div>
    </div>
  );
};
