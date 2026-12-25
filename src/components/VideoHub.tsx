import React, { useEffect, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import { fetchYouTubeTitle, parseYouTubeId } from '../utils/shadowSource';
import { vid } from '../utils/videoLib';
import { VideoWatch, type Practice } from './VideoWatch';
import { inp, btnPrimary } from './ui';
import { SubsOnly, useSubsOnly } from './SubsOnly';
import { SearchFab } from './TabExtras';
import { EmptyState, VideoRow } from './VideoCardParts';
import { dedupeHits } from '../utils/tvDedupe';
import { VideoHit, searchMediathek, searchYouTube, ytKey } from '../utils/videoSearch';

const box = 'flex items-center gap-2 h-11 bg-card border border-line rounded-2xl px-3';
const field = 'flex-1 min-w-0 h-full bg-transparent text-sm outline-none';
const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(s >= 3600 ? 2 : 1, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let cache = { q: '', hits: [] as VideoHit[] }; // تا بستن برنامه

/** داخل «افزودن کلیپ» نمایش داده می‌شود؛ سربرگ را صفحهٔ میزبان دارد */
export const VideoHub: React.FC<{ onPractice: Practice; initial?: VideoHit | null; onExit?: () => void; /** تب ویدیو: ضربدر شناور جای ذره‌بین */ fab?: boolean }> = ({ onPractice, initial, onExit, fab }) => {
  const [q, setQ] = useState(cache.q);
  const [cc, setCc] = useSubsOnly();
  const [hits, setHits] = useState<VideoHit[]>(cache.hits);
  useEffect(() => { cache = { q, hits }; }, [q, hits]);
  const [key, setKey] = useState(ytKey);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [sel, setSel] = useState<VideoHit | null>(initial || null);
  const [link, setLink] = useState('');
  const [opening, setOpening] = useState(false);
  /** چسباندن لینک یوتیوب → همان صفحهٔ پخش نتیجه‌های جستجو */
  const openLink = async (v: string) => {
    setLink(v);
    const id = parseYouTubeId(v);
    if (!id || opening) return;
    setOpening(true); setMsg('');
    const page = `https://www.youtube.com/watch?v=${id}`;
    const title = await fetchYouTubeTitle(page).catch(() => '');
    setOpening(false); setLink('');
    setSel({ src: 'youtube', id, page, title: title || 'ویدیوی یوتیوب', by: 'YouTube' });
  };
  const run = async () => {
    if (!q.trim() || busy) return;
    if (!navigator.onLine) { setMsg('اینترنت وصل نیست؛ بعد از وصل‌شدن دوباره جستجو کن.'); return; }
    setBusy(true); setMsg('');
    const res = await Promise.allSettled([searchMediathek(q.trim()), ytKey() ? searchYouTube(q.trim()) : Promise.resolve([]), searchMediathek(q.trim(), 'ORF')]);
    const [m, y, at] = res.map(r => (r.status === 'fulfilled' ? r.value : []));
    m.sort((a, b) => Number(!!b.subs) - Number(!!a.subs));
    const mix: VideoHit[] = [];
    for (let k = 0; k < Math.max(m.length, y.length); k++) { if (m[k]) mix.push(m[k]); if (y[k]) mix.push(y[k]); }
    mix.push(...at.filter(a => !mix.some(x => x.id === a.id)));
    const unique = dedupeHits(mix);
    setHits(unique);
    setMsg(res.some(r => r.status === 'rejected') ? (mix.length ? 'یکی از منبع‌ها پاسخ نداد.' : 'جستجو ناموفق بود؛ اتصال را بررسی کن و دوباره امتحان کن.') : mix.length ? '' : 'نتیجه‌ای پیدا نشد.');
    setBusy(false);
  };
  if (sel) return <VideoWatch key={vid(sel)} hit={sel} onBack={initial && onExit ? onExit : () => setSel(null)} onPractice={onPractice} />;
  // جستجوی یوتیوب از خودش فقط ویدیوی زیرنویس‌دار می‌خواهد (videoCaption)
  const shown = cc ? hits.filter(h => h.src === 'youtube' || !!h.subs) : hits;
  return (
    <div className="space-y-3 text-right pb-24" dir="rtl">
      {fab && onExit && <SearchFab open onToggle={onExit} />}
      <p className="text-2xs text-muted">تلویزیون آلمان و یوتیوب در یک جستجو</p>
      <div className={box}>
        <button data-no-ico type="button" aria-label="جستجو" onClick={run} disabled={busy} className="p-1 text-muted shrink-0 disabled:animate-pulse"><Search size={16} /></button>
        <input dir="auto" className={field} value={q} enterKeyHint="search" aria-label="جستجوی ویدیو" placeholder="z. B. Wohnen, Arbeit" onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && run()} />
        {q && <button data-no-ico type="button" aria-label="پاک کردن" onClick={() => { setQ(''); setHits([]); setMsg(''); }} className="p-1 text-muted shrink-0"><X size={16} /></button>}
      </div>
      <div className={box}>
        <Link2 size={16} className={`mx-1 text-muted shrink-0 ${opening ? 'animate-pulse' : ''}`} />
        <input dir={link ? 'ltr' : 'rtl'} type="url" className={field} value={link} disabled={opening} aria-label="لینک یوتیوب" placeholder="لینک یوتیوب را اینجا بچسبان" onChange={e => openLink(e.target.value)} />
        {link && !opening && <button data-no-ico type="button" aria-label="پاک کردن لینک" onClick={() => setLink('')} className="p-1 text-muted shrink-0"><X size={16} /></button>}
      </div>
      {link && !opening && !parseYouTubeId(link) && <p className="text-xs text-danger">این لینک یوتیوب نیست.</p>}
      <SubsOnly on={cc} onChange={setCc} />
      {key ? <button type="button" className="text-2xs underline text-muted" onClick={() => { localStorage.removeItem('shadow_yt_key'); setKey(''); }}>تغییر کلید یوتیوب</button> : (
        <div className="flex gap-2"><input dir="ltr" type="password" className={inp} value={draft} onChange={e => setDraft(e.target.value)} placeholder="YouTube API key" />
          <button type="button" className={btnPrimary} onClick={() => { localStorage.setItem('shadow_yt_key', draft.trim()); setKey(draft.trim()); }}>ذخیره</button></div>
      )}
      {msg && <p className="text-xs text-muted">{msg}</p>}
      {busy && <div role="status" aria-label="در حال جستجو" className="space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-24 rounded-2xl bg-sunken animate-pulse" />)}</div>}
      {!busy && !!hits.length && <p className="text-2xs text-muted">{shown.length.toLocaleString('fa-IR')} نتیجه</p>}
      {!busy && !!hits.length && !shown.length && <EmptyState text="نتیجهٔ زیرنویس‌داری نیست؛ تیک «فقط زیرنویس‌دارها» را بردار." />}
      {!busy && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {shown.map(h => <VideoRow key={h.src + h.id} hit={h} onOpen={setSel}><p className="text-2xs font-bold text-primary">{h.src === 'youtube' ? 'YouTube' : h.channel}{h.secs ? ` · ${clock(h.secs)}` : ''}</p></VideoRow>)}
        </div>
      )}
    </div>
  );
};