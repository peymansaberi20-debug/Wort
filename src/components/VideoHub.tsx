import React, { useEffect, useRef, useState } from 'react';
import { ExerciseHeader } from './ExerciseHeader';
import { card, chip, inp, btnPrimary } from './ui';
import { Cue, VideoHit, parseSubs, searchMediathek, searchYouTube, ytKey } from '../utils/videoSearch';

type Filter = 'all' | 'mediathek' | 'youtube';

type Practice = (hit: VideoHit, cues: Cue[]) => void;

const Player: React.FC<{ hit: VideoHit; onBack: () => void; onPractice: Practice }> = ({ hit, onBack, onPractice }) => {
  const video = useRef<HTMLVideoElement>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [now, setNow] = useState(0);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (hit.src !== 'mediathek') return;
    if (!hit.subs) { setNote('این ویدیو زیرنویس ندارد.'); return; }
    let live = true;
    fetch(hit.subs).then(r => { if (!r.ok) throw 0; return r.text(); })
      .then(t => { if (!live) return; const c = parseSubs(t); setCues(c); if (!c.length) setNote('زیرنویس خوانده نشد.'); })
      .catch(() => live && setNote('سرور اصلی اجازهٔ دریافت زیرنویس را نداد.'));
    return () => { live = false; };
  }, [hit]);
  const i = cues.findIndex(c => now >= c.start && now < c.end);
  const seek = (t: number) => { if (video.current) { video.current.currentTime = t; video.current.play(); } };
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <ExerciseHeader title="ویدیو" onClose={onBack} />
      {hit.src === 'youtube' ? (
        <>
          <iframe className="w-full aspect-video rounded-xl" title={hit.title} allow="encrypted-media; fullscreen" allowFullScreen
            src={`https://www.youtube-nocookie.com/embed/${hit.id}?cc_load_policy=1&cc_lang_pref=de&hl=de`} />
          <p className="text-2xs text-muted">زیرنویس داخل پخش‌کنندهٔ یوتیوب است و لمس کلمه روی آن ممکن نیست.</p>
        </>
      ) : (
        <video ref={video} className="w-full rounded-xl" src={hit.video} controls playsInline onTimeUpdate={e => setNow(e.currentTarget.currentTime)} />
      )}
      <p dir="ltr" className="text-sm font-bold text-left">{hit.title}</p>
      <a className="text-2xs text-primary underline" href={hit.page} target="_blank" rel="noreferrer">منبع اصلی: {hit.by}</a>
      {(hit.src === 'youtube' || cues.length > 0) && (
        <button type="button" className={`${btnPrimary} w-full py-3`} onClick={() => onPractice(hit, cues)}>🎙️ ساخت تمرین شدوئینگ</button>
      )}
      {note && <p className="text-2xs text-muted">{note}</p>}
      {cues.length > 0 && (
        <>
          {/* dir=ltr: لمس کلمه، ترجمه سریع و افزودن به لایتنر را باز می‌کند */}
          <p dir="ltr" className={`${card} p-3 min-h-[3.5rem] text-left text-base`}>{cues[i]?.text || '…'}</p>
          <div className="max-h-72 overflow-y-auto space-y-1">
            {cues.map((c, n) => (
              <div key={n} dir="ltr" className={`flex gap-2 p-1.5 rounded-lg text-left text-sm ${n === i ? 'bg-primary-soft' : ''}`}>
                <button type="button" onClick={() => seek(c.start)} aria-label="پخش از اینجا">▶</button>
                <span>{c.text}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/** داخل «افزودن کلیپ» نمایش داده می‌شود؛ سربرگ را صفحهٔ میزبان دارد */
export const VideoHub: React.FC<{ onPractice: Practice }> = ({ onPractice }) => {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [hits, setHits] = useState<VideoHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [sel, setSel] = useState<VideoHit | null>(null);
  const run = async () => {
    if (!q.trim() || busy) return;
    setBusy(true); setMsg('');
    const res = await Promise.allSettled([searchMediathek(q.trim()), ytKey() ? searchYouTube(q.trim()) : Promise.resolve([])]);
    const [m, y] = res.map(r => (r.status === 'fulfilled' ? r.value : []));
    m.sort((a, b) => Number(!!b.subs) - Number(!!a.subs));
    const mix: VideoHit[] = [];
    for (let k = 0; k < Math.max(m.length, y.length); k++) { if (m[k]) mix.push(m[k]); if (y[k]) mix.push(y[k]); }
    setHits(mix);
    setMsg(res.some(r => r.status === 'rejected') ? 'یکی از منبع‌ها پاسخ نداد.' : mix.length ? '' : 'نتیجه‌ای پیدا نشد.');
    setBusy(false);
  };
  if (sel) return <Player hit={sel} onBack={() => setSel(null)} onPractice={onPractice} />;
  const shown = hits.filter(h => filter === 'all' || h.src === filter);
  const filters: [Filter, string][] = [['all', 'همه'], ['mediathek', 'تلویزیون آلمان'], ['youtube', 'YouTube']];
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <p className="text-2xs text-muted">تلویزیون آلمان و یوتیوب در یک جستجو</p>
      <div className="flex gap-2">
        <input className={`${inp} flex-1`} dir="ltr" value={q} placeholder="z. B. Wohnen, Arbeit" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && run()} />
        <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? '…' : 'جستجو'}</button>
      </div>
      <div className="flex gap-2">
        {filters.map(([id, label]) => (
          <button key={id} type="button" className={chip(filter === id)} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>
      {!ytKey() && <p className="text-2xs text-muted">برای نتایج یوتیوب، کلید API را یک بار در بخش «یوتیوب (ساخت تمرین)» وارد کن.</p>}
      {msg && <p className="text-xs text-muted">{msg}</p>}
      {shown.map(h => (
        <button key={h.src + h.id} type="button" onClick={() => setSel(h)} className={`${card} w-full p-2.5 text-left`} dir="ltr">
          <span className="block text-sm font-bold">{h.title}</span>
          <span className="block text-2xs text-muted">{h.by}{h.subs ? ' · CC ✓ (لمس کلمه)' : h.src === 'youtube' ? ' · CC' : ''}</span>
        </button>
      ))}
      <p className="text-2xs leading-5 text-muted">
        ویدیوها مستقیم از سرور ناشر پخش می‌شوند و دانلود نمی‌شوند. با «ساخت تمرین» فقط لینک و متن جمله‌ها در تمرین‌های خودت ذخیره می‌شود. همهٔ حقوق متعلق به ناشر است؛ فقط برای یادگیری شخصی. فهرست تلویزیون: MediathekViewWeb.
        یوتیوب: <a className="underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">شرایط استفاده</a> · <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">حریم  خصوصی Google</a>
      </p>
    </div>
  );
};