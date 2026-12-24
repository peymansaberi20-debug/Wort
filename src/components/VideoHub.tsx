import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Star } from 'lucide-react';
import { loadYouTubeApi } from '../utils/shadowDriver';
import { loadLib, patch, toggleSave, useVideoLib, vid } from '../utils/videoLib';
import { FolderSelect } from './VideoLibrary';
import { card, chip, inp, btnPrimary } from './ui';
import { Cue, VideoHit, parseSubs, searchMediathek, searchYouTube, ytKey } from '../utils/videoSearch';

type Filter = 'all' | 'orf' | 'mediathek' | 'youtube';

let cache = { q: '', filter: 'all' as Filter, hits: [] as VideoHit[] }; // تا بستن برنامه
type Practice = (hit: VideoHit, cues: Cue[]) => void;

const Player: React.FC<{ hit: VideoHit; onBack: () => void; onPractice: Practice }> = ({ hit, onBack, onPractice }) => {
  const video = useRef<HTMLVideoElement>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [now, setNow] = useState(0);
  const [note, setNote] = useState('');
  const saved = useVideoLib().find(r => r.id === vid(hit))?.saved;
  const box = useRef<HTMLDivElement>(null);
  const lastSave = useRef(0);
  const [startAt] = useState(() => { const r = loadLib().find(x => x.id === vid(hit)); return r?.pos && r.pos < (r.dur || Infinity) * 0.95 ? Math.floor(r.pos) : 0; });
  const keep = (pos: number, dur: number) => { if (pos > 0) patch(vid(hit), { hit, pos, dur: dur || 0, seen: Date.now() }, true); };
  useEffect(() => {
    if (hit.src !== 'youtube') return;
    let dead = false, p: any, timer = 0;
    const save = () => { try { keep(p.getCurrentTime(), p.getDuration()); } catch { /* هنوز آماده نیست */ } };
    loadYouTubeApi().then(YT => {
      if (dead || !box.current) return;
      const host = document.createElement('div');
      box.current.appendChild(host);
      p = new YT.Player(host, { videoId: hit.id, width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com', playerVars: { playsinline: 1, rel: 0, cc_load_policy: 1, cc_lang_pref: 'de', hl: 'de', start: startAt } });
      timer = window.setInterval(save, 5000);
    }).catch(() => setNote('پخش‌کنندهٔ یوتیوب بارگذاری نشد.'));
    return () => { dead = true; clearInterval(timer); save(); try { p?.destroy(); } catch { /* ignore */ } if (box.current) box.current.innerHTML = ''; };
  }, [hit]);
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
      <div className="flex items-center justify-between">
        <button data-no-ico type="button" data-back onClick={onBack} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
        <div className="flex items-center gap-2">
          {saved && <FolderSelect id={vid(hit)} />}
          <button data-no-ico type="button" aria-pressed={!!saved} onClick={() => toggleSave(hit)} className="h-9 px-3 flex items-center gap-1.5 rounded-full bg-primary-soft text-primary text-xs font-bold"><Star size={16} fill={saved ? 'currentColor' : 'none'} />{saved ? 'ذخیره شد' : 'ذخیره'}</button>
        </div>
      </div>
      {hit.src === 'youtube' ? (
        <>
          <div className="w-full aspect-video rounded-xl overflow-hidden mx-auto md:max-w-[calc(38dvh*16/9)] [&>iframe]:w-full [&>iframe]:h-full" ref={box} />
          <p className="text-2xs text-muted">زیرنویس داخل پخش‌کنندهٔ یوتیوب است و لمس کلمه روی آن ممکن نیست.</p>
        </>
      ) : (
        <video ref={video} className="w-full rounded-xl mx-auto md:max-h-[38dvh]" src={hit.video} controls playsInline onLoadedMetadata={e => { if (startAt) e.currentTarget.currentTime = startAt; }}
          onPause={e => keep(e.currentTarget.currentTime, e.currentTarget.duration)}
          onTimeUpdate={e => { const v = e.currentTarget; setNow(v.currentTime); if (Date.now() - lastSave.current > 5000) { lastSave.current = Date.now(); keep(v.currentTime, v.duration); } }} />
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
export const VideoHub: React.FC<{ onPractice: Practice; initial?: VideoHit | null; onExit?: () => void }> = ({ onPractice, initial, onExit }) => {
  const lib = useVideoLib();
  const [q, setQ] = useState(cache.q);
  const [filter, setFilter] = useState<Filter>(cache.filter);
  const [hits, setHits] = useState<VideoHit[]>(cache.hits);
  useEffect(() => { cache = { q, filter, hits }; }, [q, filter, hits]);
  const [key, setKey] = useState(ytKey);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [sel, setSel] = useState<VideoHit | null>(initial || null);
  const run = async () => {
    if (!q.trim() || busy) return;
    setBusy(true); setMsg('');
    const res = await Promise.allSettled([searchMediathek(q.trim()), ytKey() ? searchYouTube(q.trim()) : Promise.resolve([]), searchMediathek(q.trim(), 'ORF')]);
    const [m, y, at] = res.map(r => (r.status === 'fulfilled' ? r.value : []));
    m.sort((a, b) => Number(!!b.subs) - Number(!!a.subs));
    const mix: VideoHit[] = [];
    for (let k = 0; k < Math.max(m.length, y.length); k++) { if (m[k]) mix.push(m[k]); if (y[k]) mix.push(y[k]); }
    mix.push(...at.filter(a => !mix.some(x => x.id === a.id)));
    setHits(mix);
    setMsg(res.some(r => r.status === 'rejected') ? 'یکی از منبع‌ها پاسخ نداد.' : mix.length ? '' : 'نتیجه‌ای پیدا نشد.');
    setBusy(false);
  };
  if (sel) return <Player hit={sel} onBack={initial && onExit ? onExit : () => setSel(null)} onPractice={onPractice} />;
  const shown = hits.filter(h => filter === 'all' || (filter === 'orf' ? h.by.startsWith('ORF') : filter === 'mediathek' ? h.src === 'mediathek' && !h.by.startsWith('ORF') : h.src === filter));
  const filters: [Filter, string][] = [['all', 'همه'], ['mediathek', 'تلویزیون آلمان'], ['orf', 'تلویزیون اتریش'], ['youtube', 'YouTube']];
  return (
    <div className="space-y-3 text-right" dir="rtl">
      <p className="text-2xs text-muted">تلویزیون آلمان و یوتیوب در یک جستجو</p>
      <div className="flex gap-2">
        <input className={`${inp} flex-1`} dir="ltr" value={q} placeholder="z. B. Wohnen, Arbeit" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && run()} />
        {q && <button type="button" aria-label="پاک کردن" onClick={() => { setQ(''); setHits([]); setMsg(''); }}>✕</button>}
        <button type="button" className={btnPrimary} onClick={run} disabled={busy}>{busy ? '…' : 'جستجو'}</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {filters.map(([id, label]) => (
          <button key={id} type="button" className={chip(filter === id)} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>
      {key ? <button type="button" className="text-2xs underline text-muted" onClick={() => { localStorage.removeItem('shadow_yt_key'); setKey(''); }}>تغییر کلید یوتیوب</button> : (
        <div className="flex gap-2"><input dir="ltr" type="password" className={inp} value={draft} onChange={e => setDraft(e.target.value)} placeholder="YouTube API key" />
          <button type="button" className={btnPrimary} onClick={() => { localStorage.setItem('shadow_yt_key', draft.trim()); setKey(draft.trim()); }}>ذخیره</button></div>
      )}
      {msg && <p className="text-xs text-muted">{msg}</p>}
      <div className="max-h-[55dvh] overflow-y-auto overscroll-contain space-y-2">
      {shown.map(h => (
        <div key={h.src + h.id} className="flex items-center gap-1" dir="ltr">
        <button type="button" onClick={() => setSel(h)} className={`${card} w-full p-2 text-left flex gap-2 items-center`} dir="ltr">
          {h.src === 'youtube' ? <img src={`https://i.ytimg.com/vi/${h.id}/default.jpg`} alt="" loading="lazy" className="w-20 aspect-video rounded object-cover" /> : <span className="w-20 aspect-video rounded bg-sunken flex items-center justify-center shrink-0">📺</span>}
          <span className="min-w-0"><span className="block text-sm font-bold">{h.title}</span><span className="block text-2xs text-muted">{h.by}{h.subs ? ' · CC ✓' : ''}</span></span>
        </button>
        <button data-no-ico type="button" aria-label="ذخیره" onClick={() => toggleSave(h)} className="p-2 text-primary shrink-0"><Star size={20} fill={lib.some(r => r.id === vid(h) && r.saved) ? 'currentColor' : 'none'} /></button>
        </div>
      ))}
      </div>
    </div>
  );
};