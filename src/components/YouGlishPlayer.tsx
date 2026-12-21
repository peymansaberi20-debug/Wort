/**
 * YouGlishPlayer — پخش کلمه/عبارت/جمله در ویدیوهای واقعی با ویجت رسمی YouGlish.
 * shadow=true: بعد از هر جمله می‌ایستد تا تکرار کنی (+ تمرین با میکروفون).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward, Mic } from 'lucide-react';
import { ModalBackdrop } from './ModalBackdrop';
import { card, chip, inp, btnPrimary } from './ui';
import { loadYouGlish, youglishQuery, YG_CONSENT_KEY } from '../utils/youglish';
import { recognizeOnce } from '../utils/pronunciationScore';
import { markTokens, type MarkResult } from '../utils/shadowScore';
import { recordPractice } from '../utils/practiceTracker';

const hasConsent = () => { try { return localStorage.getItem(YG_CONSENT_KEY) === '1'; } catch { return false; } };
const link = 'underline text-primary';

export const YouGlishPlayer: React.FC<{ query: string; shadow?: boolean }> = ({ query, shadow = false }) => {
  const [ok, setOk] = useState(hasConsent);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [autoStop, setAutoStop] = useState(shadow);
  const [caption, setCaption] = useState('');
  const [heard, setHeard] = useState<(MarkResult & { heard: string }) | null>(null);
  const [listening, setListening] = useState(false);
  const [micErr, setMicErr] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<any>(null);
  const stopRef = useRef(autoStop);
  stopRef.current = autoStop;
  const q = youglishQuery(query);

  useEffect(() => {
    if (!ok || !q) return;
    let dead = false;
    setStatus('loading'); setCaption(''); setHeard(null); setMicErr('');
    loadYouGlish().then(YG => {
      if (dead || !box.current) return;
      const host = document.createElement('div');
      host.id = `yg-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;
      box.current.innerHTML = '';
      box.current.appendChild(host);
      widget.current = new YG.Widget(host.id, {
        width: Math.max(200, box.current.clientWidth),
        components: 4 + 8 + 16, // عنوان، زیرنویس، سرعت
        autoStart: 1,
        captionSize: 22,
        events: {
          onFetchDone: (e: any) => { if (!dead) setStatus(e.totalResult === 0 ? 'empty' : 'ready'); },
          onCaptionChange: (e: any) => {
            if (dead) return;
            setCaption(String(e.caption || '').replace(/\[\[\[|\]\]\]/g, ''));
            setHeard(null);
          },
          onCaptionConsumed: () => { if (!dead && stopRef.current) widget.current?.pause(); },
          onPlayerStateChange: (e: any) => { if (!dead) setPlaying(e.state === 1); },
          onError: () => { if (!dead) setStatus('error'); },
        },
      });
      widget.current.fetch(q, 'german');
    }).catch(() => { if (!dead) setStatus('error'); });
    return () => {
      dead = true;
      try { widget.current?.close(); } catch { /* ignore */ }
      widget.current = null;
      if (box.current) box.current.innerHTML = '';
    };
  }, [ok, q, retry]);

  const speakBack = async () => {
    if (listening || !caption) return;
    widget.current?.pause();
    setListening(true); setMicErr(''); setHeard(null);
    try {
      const text = await recognizeOnce({ lang: 'de-DE', maxSec: 14 });
      setHeard({ ...markTokens(caption, text), heard: text });
      recordPractice(1);
    } catch (e: any) { setMicErr(e?.message || 'تشخیص گفتار انجام نشد'); }
    finally { setListening(false); }
  };

  const accept = () => { try { localStorage.setItem(YG_CONSENT_KEY, '1'); } catch { /* ignore */ } setOk(true); };

  const legal = (
    <p className="text-2xs text-muted leading-5">
      <a className={link} href="https://youglish.com" target="_blank" rel="noreferrer">Powered by YouGlish.com</a>
      {' | '}<a className={link} href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">شرایط YouTube</a>
      {' | '}<a className={link} href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">حریم خصوصی Google</a>
    </p>
  );

  if (!q) return null;
  if (!ok) {
    return (
      <div className={`${card} space-y-3 text-right`} dir="rtl">
        <p className="text-sm leading-7">ویدیوها از YouGlish و YouTube پخش می‌شوند. این سرویس‌ها روی دستگاه تو کوکی ذخیره می‌کنند و به داده دسترسی دارند.</p>
        <button type="button" onClick={accept} className={`${btnPrimary} w-full`}>موافقم، پخش کن</button>
        {legal}
      </div>
    );
  }

  const ctl = 'h-10 rounded-xl bg-card border border-line flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-40';
  const ready = status === 'ready';
  return (
    <div className="space-y-2 text-right" dir="rtl">
      {status === 'loading' && <p className="text-xs text-muted text-center py-2">در حال جستجوی «<bdi>{q}</bdi>»…</p>}
      {status === 'empty' && <p className={`${card} text-sm`}>برای «<bdi>{q}</bdi>» ویدیویی پیدا نشد. عبارت کوتاه‌تر یا مصدر دیگری را امتحان کن.</p>}
      {status === 'error' && (
        <div className={`${card} text-sm space-y-2`}>
          <p>پخش YouGlish بارگذاری نشد. اینترنت را بررسی کن.</p>
          <button type="button" onClick={() => setRetry(n => n + 1)} className={btnPrimary}>دوباره امتحان کن</button>
        </div>
      )}
      <div ref={box} dir="ltr" className="w-full min-h-[200px]" />
      <div className="grid grid-cols-4 gap-2" dir="ltr">
        <button type="button" disabled={!ready} className={ctl} title="ویدیوی قبلی" onClick={() => widget.current?.previous()}><SkipBack size={16} /></button>
        <button type="button" disabled={!ready} className={ctl} title="تکرار جمله" onClick={() => widget.current?.replay()}><RotateCcw size={16} /></button>
        <button type="button" disabled={!ready} className={ctl} title={playing ? 'توقف' : 'پخش'} onClick={() => (playing ? widget.current?.pause() : widget.current?.play())}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button type="button" disabled={!ready} className={ctl} title="ویدیوی بعدی" onClick={() => widget.current?.next()}><SkipForward size={16} /></button>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button type="button" onClick={() => setAutoStop(v => !v)} className={chip(autoStop)}>توقف بعد از هر جمله</button>
        <button type="button" onClick={() => void speakBack()} disabled={!ready || !caption || listening} className={`${btnPrimary} flex items-center gap-1`}>
          <Mic size={14} /> {listening ? 'گوش می‌دهم…' : 'تکرار من'}
        </button>
      </div>
      {micErr && <p className="text-xs text-red-600">{micErr}</p>}
      {heard && (
        <div className={`${card} space-y-1`}>
          <div className="text-xs font-bold">تطابق: {heard.score}%</div>
          <div dir="ltr" className="text-left text-sm font-sans">شنیده شد: {heard.heard}</div>
        </div>
      )}
      {legal}
    </div>
  );
};

export const YouGlishModal: React.FC<{ query: string; onClose: () => void }> = ({ query, onClose }) => {
  const [text, setText] = useState(() => youglishQuery(query));
  const [q, setQ] = useState(text);
  return (
  <ModalBackdrop onClose={onClose} closeOnBackdrop={false} role="presentation" className="overflow-y-auto bg-page text-ink">
    <div className="max-w-2xl mx-auto p-3 pb-24 space-y-3" role="dialog" aria-modal="true" aria-label="YouGlish">
      <div className="flex items-center justify-between gap-2" dir="rtl">
        <h3 className="font-extrabold text-base">در ویدیو بشنو</h3>
        <button type="button" onClick={onClose} aria-label="بستن" className="w-10 h-10 rounded-xl border border-line text-red-500 text-lg">✕</button>
      </div>
      <form className="flex gap-2" dir="ltr" onSubmit={e => { e.preventDefault(); if (youglishQuery(text)) setQ(text); }}>
        <input dir="ltr" value={text} onChange={e => setText(e.target.value)} aria-label="عبارت جستجو" enterKeyHint="search" className={`${inp} flex-1 min-w-0 text-left`} />
        <button type="submit" disabled={!text.trim()} className={btnPrimary}>جستجو</button>
      </form>
      <YouGlishPlayer query={q} />
    </div>
  </ModalBackdrop>
  );
};
