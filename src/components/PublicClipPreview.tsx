/** پیش‌نمایش کلیپ کتابخانهٔ عمومی (پخش + نوار پیمایش) پیش از «افزودن» */
import React, { useEffect, useRef, useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';
import { btnPrimary, card } from './ui';
import { htmlDriver, loadYouTubeApi, youTubeDriver, ytErrorMessage, type MediaDriver } from '../utils/shadowDriver';
import type { LibraryItem } from '../utils/shadowLibrary';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

interface Props { item: LibraryItem; added: boolean; onAdd: () => void; onCancel: () => void }

export const PublicClipPreview: React.FC<Props> = ({ item, added, onAdd, onCancel }) => {
  const source = item.source!;
  const ytId = source.type === 'youtube' ? source.id : null;
  const url = source.type === 'url' ? source.url : undefined;
  const driver = useRef<MediaDriver | null>(null);
  const media = useRef<HTMLMediaElement | null>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(item.duration || 0);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (ytId || !media.current) return;
    driver.current = htmlDriver(media.current);
    setReady(true);
    return () => { driver.current?.pause(); driver.current = null; };
  }, [ytId]);

  useEffect(() => {
    if (!ytId || !box) return;
    let cancelled = false;
    let player: any = null;
    const host = document.createElement('div');
    box.appendChild(host);
    loadYouTubeApi().then(YT => {
      if (cancelled) return;
      player = new YT.Player(host, {
        videoId: ytId, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, controls: 0, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => { if (!cancelled) { driver.current = youTubeDriver(player); setReady(true); } },
          onStateChange: (e: any) => { if (!cancelled) setPlaying(e?.data === 1); },
          onError: (e: any) => setErr(ytErrorMessage(Number(e?.data))),
        },
      });
    }).catch(() => setErr('بارگذاری پخش‌کنندهٔ یوتیوب ممکن نشد؛ اینترنت را بررسی کن.'));
    return () => {
      cancelled = true;
      driver.current = null;
      try { player?.destroy?.(); } catch { /* ignore */ }
      box.innerHTML = '';
    };
  }, [ytId, box]);

  useEffect(() => {
    const id = setInterval(() => {
      const d = driver.current;
      if (!d) return;
      setT(d.time());
      const total = d.duration();
      if (total) setDur(total);
    }, 250);
    return () => clearInterval(id);
  }, []);

  const toggle = () => {
    const d = driver.current;
    if (!d) return;
    if (playing) d.pause();
    else d.play().catch(() => setErr('پخش ممکن نشد.'));
  };
  const seek = (v: number) => { driver.current?.seek(v); setT(v); };
  const line = item.segs.find(s => t >= s.start && t <= s.end)?.de;
  const events = {
    src: url, preload: 'metadata' as const,
    onPlay: () => setPlaying(true), onPause: () => setPlaying(false),
    onError: () => setErr('پخش این لینک ممکن نشد.'),
  };

  return (
    <ModalBackdrop onClose={onCancel} isolate className="bg-black/60 flex items-center justify-center p-4 font-sans">
      <div className={`${card} w-full max-w-md max-h-[90dvh] overflow-y-auto space-y-3 text-ink`}>
        <div dir="auto" className="text-sm font-extrabold">{item.title}</div>
        {ytId
          ? <div ref={setBox} className="w-full aspect-video rounded-xl overflow-hidden bg-black mx-auto md:max-w-[calc(38dvh*16/9)]" />
          : item.kind === 'video'
            ? <video ref={media as React.Ref<HTMLVideoElement>} playsInline {...events} className="w-full max-h-56 rounded-xl bg-black" />
            : <audio ref={media as React.Ref<HTMLAudioElement>} {...events} className="hidden" />}
        <div className="flex items-center gap-2" dir="ltr">
          <button type="button" className={btnPrimary} disabled={!ready} onClick={toggle} aria-label={playing ? 'توقف' : 'پخش'}>{playing ? '⏸' : '▶'}</button>
          <input type="range" aria-label="نوار پیمایش" className="flex-1 min-w-0 accent-[var(--color-primary,#7c3aed)]" min={0} max={dur || 1} step={0.1} value={Math.min(t, dur || 1)} disabled={!ready || !dur} onChange={e => seek(Number(e.target.value))} />
          <span className="text-2xs text-muted tabular-nums">{fmt(t)} / {fmt(dur)}</span>
        </div>
        <div dir="ltr" className="text-sm text-center leading-6 min-h-12">{line}</div>
        {err && <div className="text-xs text-danger text-center">{err}</div>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={btnPrimary} disabled={added} onClick={onAdd}>{added ? 'اضافه شده' : 'افزودن'}</button>
          <button type="button" className="rounded-xl border border-line py-2.5 text-xs font-bold" onClick={onCancel}>انصراف</button>
        </div>
      </div>
    </ModalBackdrop>
  );
};
