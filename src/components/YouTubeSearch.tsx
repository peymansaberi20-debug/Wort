/** جستجوی یوتیوب داخل برنامه (YouTube Data API با کلید خود کاربر) */
import React, { useRef, useState } from 'react';
import { ModalBackdrop } from './ModalBackdrop';
import { btnPrimary, inp } from './ui';
import { SimpleVideo } from './SimpleVideo';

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

  const [next, setNext] = useState('');
  const [picked, setPicked] = useState<Hit | null>(null);
  const query = useRef({ q: '', cc: true });
  const loading = useRef(false);

  /** token خالی = جستجوی تازه؛ وگرنه صفحهٔ بعدیِ همان جستجو */
  const load = async (token = '') => {
    if (loading.current) return;
    if (!token) {
      if (!q.trim()) return;
      query.current = { q: q.trim(), cc };
      setHits([]); setNext('');
    }
    loading.current = true; setBusy(true); setMsg('');
    const p = new URLSearchParams({ part: 'snippet', type: 'video', maxResults: '50', q: query.current.q, relevanceLanguage: 'de', videoEmbeddable: 'true', key });
    if (query.current.cc) p.set('videoCaption', 'closedCaption');
    if (token) p.set('pageToken', token);
    try {
      const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${p}`);
      const data = await res.json();
      if (!res.ok) throw new Error(res.status === 403 || res.status === 429 ? 'کلید محدود است یا سهمیهٔ امروز تمام شده.' : 'جستجو ناموفق بود؛ کلید را بررسی کن.');
      const list: Hit[] = (data.items || []).map((i: any) => ({ id: i.id.videoId, title: plain(i.snippet.title), channel: plain(i.snippet.channelTitle), thumb: i.snippet.thumbnails?.default?.url || '' }));
      setHits(old => {
        const seen = new Set((token ? old : []).map(h => h.id));
        return [...(token ? old : []), ...list.filter(h => !seen.has(h.id) && seen.add(h.id))];
      });
      setNext(data.nextPageToken || '');
      if (!token && !list.length) setMsg('چیزی پیدا نشد.');
    } catch (e: any) {
      setMsg(e instanceof TypeError ? 'اتصال برقرار نشد.' : e.message);
    } finally { loading.current = false; setBusy(false); }
  };

  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="text-xs font-bold">جستجو در یوتیوب</div>
      <div className="flex gap-2">
        <input dir="auto" className={inp} value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && key) load(); }} placeholder="مثلاً: Deutsch Interview B1" />
        {key && <button type="button" className={btnPrimary} disabled={busy} onClick={() => load()}>{busy ? '…' : 'بگرد'}</button>}
      </div>
      {key ? (
        <div className="flex justify-between text-2xs text-muted">
          <label><input type="checkbox" checked={cc} onChange={e => setCc(e.target.checked)} /> فقط زیرنویس‌دار</label>
          <button type="button" className="underline" onClick={() => { write(''); setKey(''); setHits([]); setNext(''); }}>تغییر کلید</button>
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
      {hits.length > 0 && (
        <>
          <div className="text-2xs text-muted">{hits.length.toLocaleString('fa-IR')} نتیجه</div>
          {/* ۵ ردیف ۴٫۵rem + ۴ فاصلهٔ ۰٫۵rem */}
          <div
            className="space-y-2 overflow-y-auto overscroll-contain max-h-[24.5rem]"
            onScroll={e => {
              const el = e.currentTarget;
              if (next && !msg && el.scrollHeight - el.scrollTop - el.clientHeight < 120) load(next);
            }}
          >
            {hits.map(h => (
              <button key={h.id} type="button" className="w-full h-[4.5rem] shrink-0 overflow-hidden flex gap-2 items-center text-right rounded-lg border border-line p-1.5" onClick={() => setPicked(h)}>
                <img src={h.thumb} alt="" loading="lazy" className="w-20 h-full object-cover rounded" />
                <span dir="auto" className="text-2xs min-w-0"><span className="font-bold line-clamp-2">{h.title}</span><span className="block truncate text-muted">{h.channel}</span></span>
              </button>
            ))}
            {next && <button type="button" disabled={busy} onClick={() => load(next)} className="w-full py-2 text-2xs font-bold text-primary underline">{busy ? 'در حال آوردن…' : 'نتایج بیشتر'}</button>}
          </div>
        </>
      )}
      {picked && (
        <ModalBackdrop onClose={() => setPicked(null)} className="flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-lg max-h-full overflow-y-auto rounded-2xl bg-card p-3 space-y-3">
            <div dir="auto" className="text-xs font-bold">{picked.title}</div>
            <SimpleVideo source={{ url: `https://youtu.be/${picked.id}` }}>
              <iframe
                className="w-full h-full" title={picked.title}
                src={`https://www.youtube.com/embed/${picked.id}?playsinline=1&rel=0&cc_lang_pref=de&hl=de&fs=0`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen 'none'"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </SimpleVideo>
            <div className="flex gap-2">
              <button type="button" className={`${btnPrimary} flex-1 py-2`} onClick={() => { setPicked(null); onPick(`https://www.youtube.com/watch?v=${picked.id}`); }}>ایجاد تمرین</button>
              <button type="button" className="flex-1 py-2 rounded-xl border border-line text-sm font-bold" onClick={() => setPicked(null)}>انصراف</button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};
