/** جستجوی یوتیوب داخل برنامه (YouTube Data API با کلید خود کاربر) */
import React, { useState } from 'react';
import { btnPrimary, inp } from './ui';

const KEY = 'shadow_yt_key';
const read = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const write = (v: string) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* ignore */ } };
const plain = (s: string) => new DOMParser().parseFromString(s, 'text/html').body.textContent || s;
type Hit = { id: string; title: string; channel: string; thumb: string };

export const YouTubeSearch: React.FC<{ onPick: (url: string) => void }> = ({ onPick }) => {
  const [key, setKey] = useState(read);
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [cc, setCc] = useState(true);
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const search = async () => {
    if (!q.trim() || busy) return;
    setBusy(true); setMsg(''); setHits([]);
    const p = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '8', q: q.trim(), relevanceLanguage: 'de', videoEmbeddable: 'true', key });
    if (cc) p.set('videoCaption', 'closedCaption');
    try {
      const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
      const data = await res.json();
      if (!res.ok) throw new Error(res.status === 403 || res.status === 429 ? 'کلید محدود است یا سهمیهٔ امروز تمام شده.' : 'جستجو ناموفق بود؛ کلید را بررسی کن.');
      const list: Hit[] = (data.items || []).map((i: any) => ({ id: i.id.videoId, title: plain(i.snippet.title), channel: plain(i.snippet.channelTitle), thumb: i.snippet.thumbnails?.default?.url || '' }));
      setHits(list);
      if (!list.length) setMsg('چیزی پیدا نشد.');
    } catch (e: any) {
      setMsg(e instanceof TypeError ? 'اتصال برقرار نشد.' : e.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="text-xs font-bold">جستجو در یوتیوب</div>
      <div className="flex gap-2">
        <input dir="auto" className={inp} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && key) search(); }} placeholder="مثلاً: Deutsch Interview B1" />
        {key && <button type="button" className={btnPrimary} disabled={busy} onClick={search}>{busy ? '…' : 'بگرد'}</button>}
      </div>
      {key ? (
        <div className="flex justify-between text-2xs text-muted">
          <label><input type="checkbox" checked={cc} onChange={e => setCc(e.target.checked)} /> فقط زیرنویس‌دار</label>
          <button type="button" className="underline" onClick={() => { write(''); setKey(''); setHits([]); }}>تغییر کلید</button>
        </div>
      ) : (
        <div className="space-y-1 text-2xs text-muted leading-5">
          <div>برای نتایج داخل برنامه، یک بار کلید <a className="underline text-primary" href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noreferrer">YouTube Data API v3</a> را وارد کن.</div>
          <div className="flex gap-2">
            <input dir="ltr" type="password" className={inp} value={draft} onChange={e => setDraft(e.target.value)} placeholder="API key" />
            <button type="button" className={btnPrimary} onClick={() => { write(draft.trim()); setKey(draft.trim()); }}>ذخیره</button>
          </div>
          <a className="underline text-primary" target="_blank" rel="noreferrer" href={`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`}>یا جستجو در خود یوتیوب</a>
        </div>
      )}
      {msg && <div role="status" className="text-2xs text-danger">{msg}</div>}
      {hits.map(h => (
        <button key={h.id} type="button" className="w-full flex gap-2 items-center text-right rounded-lg border border-line p-1.5"
          onClick={() => { onPick(`https://www.youtube.com/watch?v=${h.id}`); setHits([]); }}>
          <img src={h.thumb} alt="" className="w-20 rounded" />
          <span dir="auto" className="text-2xs min-w-0"><span className="block font-bold">{h.title}</span><span className="text-muted">{h.channel}</span></span>
        </button>
      ))}
    </div>
  );
};
