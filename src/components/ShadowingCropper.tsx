import React, { useState, useRef, useCallback, useEffect } from 'react';
import Cropper from 'react-easy-crop';

// نسبت‌های ابعاد پیش‌فرض
const ASPECT_PRESETS = [
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
  { label: '1:1', value: 1 },
  { label: '9:16', value: 9 / 16 },
];

interface ShadowingCropperProps {
  videoSrc: string;
}

export const ShadowingCropper: React.FC<ShadowingCropperProps> = ({ videoSrc }) => {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [aspect, setAspect] = useState(16 / 9);
  const [containerHeight, setContainerHeight] = useState(360);

  // وضعیت کشیدن دسته
  const dragState = useRef<{ startY: number; startHeight: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // --- کشیدن به پایین برای بزرگ‌تر شدن ---
  const onHandlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragState.current = { startY: e.clientY, startHeight: containerHeight };
  }, [containerHeight]);

  const onHandlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragState.current) return;
    const deltaY = e.clientY - dragState.current.startY;
    // پایین کشیدن = بزرگ‌تر شدن، حداقل 200px، حداکثر 80% ارتفاع صفحه
    const next = Math.max(200, Math.min(window.innerHeight * 0.8, dragState.current.startHeight + deltaY));
    setContainerHeight(next);
  }, []);

  const onHandlePointerUp = useCallback((e: React.PointerEvent) => {
    dragState.current = null;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  }, []);

  // --- محدود کردن crop.x برای اجازه خروج 20% از چپ/راست ---
  const handleCropChange = useCallback((newCrop: { x: number; y: number }) => {
    // react-easy-crop مقدار x را بر اساس درصد می‌دهد (0 = مرکز)
    // اجازه دهید حدود ±20% حرکت کند (مقدار دقیق به اندازه کادر برش بستگی دارد)
    const clampedX = Math.max(-0.2, Math.min(0.2, newCrop.x));
    setCrop({ x: clampedX, y: newCrop.y });
  }, []);

  return (
    <div className="w-full space-y-3">
      {/* انتخابگر نسبت ابعاد */}
      <div className="flex gap-2 flex-wrap">
        {ASPECT_PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              setAspect(p.value);
              setCrop({ x: 0, y: 0 }); // تغییر نسبت → بازگشت به مرکز
            }}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold border-2 transition ${
              Math.abs(aspect - p.value) < 0.01
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* کانتینر برش با ارتفاع قابل تغییر */}
      <div
        ref={containerRef}
        style={{ height: containerHeight }}
        className="relative w-full bg-black rounded-2xl overflow-hidden"
      >
        <Cropper
          video={videoSrc}
          crop={crop}
          zoom={zoom}
          aspect={aspect}
          onCropChange={handleCropChange}
          onZoomChange={setZoom}
          restrictPosition={false}       // اجازه خروج از مرزها
          objectFit="contain"            // ویدیو کامل نمایش داده شود
          showGrid={true}
          onCropComplete={(croppedArea, croppedAreaPixels) => {
            // در صورت نیاز می‌توانید ناحیه برش را اینجا دریافت کنید
            // console.log(croppedAreaPixels);
          }}
        />
      </div>

      {/* دسته کشیدن در پایین */}
      <div
        onPointerDown={onHandlePointerDown}
        onPointerMove={onHandlePointerMove}
        onPointerUp={onHandlePointerUp}
        onPointerCancel={onHandlePointerUp}
        style={{ touchAction: 'none' }}   // جلوگیری از اسکرول صفحه هنگام کشیدن
        className="flex items-center justify-center h-8 cursor-row-resize select-none
                   bg-slate-100 dark:bg-slate-800 rounded-b-2xl
                   hover:bg-slate-200 dark:hover:bg-slate-700 transition"
      >
        <div className="w-12 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
      </div>

      {/* کنترل زوم (اختیاری) */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-muted">زوم</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.1}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="flex-1"
        />
      </div>
    </div>
  );
};
