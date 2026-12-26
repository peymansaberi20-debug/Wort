/** آرم شبکه‌ها و عکس قسمت‌ها */
import React, { useEffect, useRef, useState } from 'react';
import { WatchMarks } from './WatchMarks';
import type { VideoHit } from '../utils/videoSearch';
import { TV_ART_URL } from '../utils/tvArtUrl';
import { thumbOf } from '../utils/videoLib';

const DOMAINS: [RegExp, string, string][] = [
  [/^ard-alpha/i, 'ard-alpha', 'ard-alpha.de'], [/^br$/i, 'br', 'br.de'], [/^wdr/i, 'wdr', 'wdr.de'], [/^swr/i, 'swr', 'swr.de'],
  [/^ndr/i, 'ndr', 'ndr.de'], [/^mdr/i, 'mdr', 'mdr.de'], [/^hr$/i, 'hr', 'hr.de'], [/^rbb/i, 'rbb', 'rbb-online.de'],
  [/^sr$/i, 'sr', 'sr.de'], [/^(radio bremen|rbtv)/i, 'radiobremen', 'butenunbinnen.de'], [/^phoenix/i, 'phoenix', 'phoenix.de'],
  [/^tagesschau24/i, 'tagesschau24', 'tagesschau.de'], [/^funk/i, 'funk', 'funk.net'], [/^orf/i, 'orf', 'orf.at'], [/^srf/i, 'srf', 'srf.ch'],
  [/^zdf/i, 'zdf', 'zdf.de'], [/^ard$/i, 'ard', 'ardmediathek.de'], [/^dw/i, 'dw', 'dw.com'],
  [/^arte/i, 'arte', 'arte.tv'], [/^kika/i, 'kika', 'kika.de'], [/^3sat/i, '3sat', '3sat.de'],
  [/^toggo/i, 'toggo', 'toggo.de'], [/^nick$/i, 'nick', 'nick.de'],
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
    const api = TV_ART_URL || (location.hostname.endsWith('github.io') ? '' : '/api/tv-art');
    p = !api ? Promise.resolve('') : fetch(`${api}?url=${encodeURIComponent(page)}`).then(r => r.json()).then(j => String(j.image || '')).catch(() => '');
    found.set(page, p);
  }
  return p;
};

/** عکس قسمت. زیر آن همیشه یک کارت خوانا هست تا روی گوشی کاشی خاکستری نماند. */
export const EpArt: React.FC<{ hit: VideoHit; className?: string }> = ({ hit, className = '' }) => {
  const box = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  const [img, setImg] = useState<string | null>(null);
  const [frame, setFrame] = useState(false);
  const thumb = thumbOf(hit);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') return;
    // بیرون از دید، ویدیو برداشته می‌شود تا حافظهٔ گوشی پر نشود
    const io = new IntersectionObserver(([e]) => { setSeen(e.isIntersecting); if (!e.isIntersecting) setFrame(false); }, { rootMargin: '100px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    let live = true;
    setImg(null);
    if (seen && !thumb) official(hit.page).then(u => { if (live) setImg(u); });
    return () => { live = false; };
  }, [seen, hit.page, thumb]);
  return (
    <span ref={box} className={`relative block overflow-hidden bg-slate-700 ${className}`}>
      <span aria-hidden className="absolute inset-0 flex items-center justify-center p-2 text-center text-xs font-extrabold text-white/80"><span className="line-clamp-2">{hit.topic || hit.by}</span></span>
      {thumb || img ? <img src={thumb || img!} alt="" loading="lazy" onError={() => setImg('')} className="relative w-full h-full object-cover" />
        : seen && img === '' && hit.video ? (
          // آیفون فریم را فقط بعد از شروع پخشِ بی‌صدا می‌کشد؛ پس پخش و فوراً توقف
          <video src={`${hit.video}#t=45`} muted autoPlay playsInline preload="metadata" tabIndex={-1} aria-hidden
            onTimeUpdate={e => { e.currentTarget.pause(); setFrame(true); }}
            className={`relative w-full h-full object-cover pointer-events-none ${frame ? '' : 'opacity-0'}`} />
        ) : null}
      <WatchMarks hit={hit} />
    </span>
  );
};
