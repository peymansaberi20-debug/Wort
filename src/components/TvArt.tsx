/** آرم شبکه‌ها و عکس قسمت‌ها */
import React, { useEffect, useRef, useState } from 'react';
import type { VideoHit } from '../utils/videoSearch';

const DOMAINS: [RegExp, string, string][] = [
  [/^zdf/i, 'zdf', 'zdf.de'], [/^ard$/i, 'ard', 'ardmediathek.de'], [/^dw/i, 'dw', 'dw.com'],
  [/^arte/i, 'arte', 'arte.tv'], [/^kika/i, 'kika', 'kika.de'], [/^3sat/i, '3sat', '3sat.de'],
];

/** اول فایل public/logos/<id>.svg (اگر گذاشته باشی)، بعد آیکون رسمی سایت شبکه، آخر نام آن */
export const ChannelLogo: React.FC<{ name: string; size?: string }> = ({ name, size = 'h-5' }) => {
  const d = DOMAINS.find(([re]) => re.test(name));
  const [step, setStep] = useState(0);
  const src = d && [`${import.meta.env?.BASE_URL || '/'}logos/${d[1]}.svg`, `https://www.google.com/s2/favicons?domain=${d[2]}&sz=128`][step];
  return src
    ? <img src={src} alt={name} title={name} onError={() => setStep(s => s + 1)} className={`${size} w-auto max-w-full shrink-0 object-contain rounded-md bg-white p-0.5`} />
    : <span className="shrink-0 px-1.5 rounded-md bg-white text-slate-900 text-2xs font-extrabold">{name}</span>;
};

const found = new Map<string, Promise<string>>();
const official = (page: string) => {
  let p = found.get(page);
  if (!p) {
    p = fetch(`/api/tv-art?url=${encodeURIComponent(page)}`).then(r => r.json()).then(j => String(j.image || '')).catch(() => '');
    found.set(page, p);
  }
  return p;
};

/** عکس رسمی قسمت؛ اگر نبود، یک فریم از خود ویدیو. فقط وقتی دیده شود بار می‌شود. */
export const EpArt: React.FC<{ hit: VideoHit; className?: string }> = ({ hit, className = '' }) => {
  const box = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '150px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    let live = true;
    setImg(null);
    if (seen) official(hit.page).then(u => { if (live) setImg(u); });
    return () => { live = false; };
  }, [seen, hit.page]);
  return (
    <span ref={box} className={`relative block overflow-hidden bg-slate-700 ${className}`}>
      {img ? <img src={img} alt="" onError={() => setImg('')} className="w-full h-full object-cover" />
        : img === '' && hit.video ? <video src={`${hit.video}#t=45`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden className="w-full h-full object-cover pointer-events-none" />
        : null}
    </span>
  );
};
