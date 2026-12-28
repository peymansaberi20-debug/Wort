/** ویدیوهای آموزشی هر زیرتب گرامر: «ذخیره‌شده» و «جستجوی جدید» (Studyflix در یوتیوب) */
import React, { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, X } from 'lucide-react';
import { ModalBackdrop } from './ModalBackdrop';
import { VideoRow } from './VideoCardParts';
import { VideoWatch } from './VideoWatch';
import { btnPrimary, inp } from './ui';
import { searchYouTube, ytKey, type VideoHit } from '../utils/videoSearch';
import { patch, useVideoLib, vid } from '../utils/videoLib';
import type { GramLeaf } from '../data/grammarCategories';

const shell = 'overflow-y-auto bg-card text-slate-900 dark:text-slate-100 text-right';
const safe = { paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' };
const found = new Map<string, VideoHit[]>(); // صرفه‌جویی در سهمیهٔ یوتیوب

export default function GrammarVideos({ leaf, onClose }: { leaf: GramLeaf; onClose: () => void }) {
  const [tab, setTab] = useState<'saved' | 'search'>('saved');
  const [q, setQ] = useState(() => leaf.de.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim());
  const [hits, setHits] = useState<VideoHit[] | null>(() => found.get(leaf.id) || null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [key, setKey] = useState(ytKey);
  const [draft, setDraft] = useState('');
  const [sel, setSel] = useState<VideoHit | null>(null);
  const lib = useVideoLib();
  const rec = (h: VideoHit) => `gram:${leaf.id}:${vid(h)}`;
  const saved = lib.filter(r => r.gram === leaf.id && !r.del && r.hit).map(r => r.hit!);
  const isSaved = !!sel && lib.some(r => r.id === rec(sel) && !r.del);

  const run = async () => {
    setBusy(true); setErr('');
    try {
      const list = (await searchYouTube(`studyflix ${q}`, true)).filter(h => /studyflix/i.test(h.by));
      found.set(leaf.id, list); setHits(list);
    } catch { setErr('جستجو ناموفق بود؛ اینترنت و کلید یوتیوب را بررسی کن.'); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (tab === 'search' && key && !hits && !busy) run(); }, [tab, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveKey = () => { if (!draft.trim()) return; try { localStorage.setItem('shadow_yt_key', draft.trim()); } catch { /* ignore */ } setKey(draft.trim()); setErr(''); };
  const tabCls = (on: boolean) => `flex-1 rounded-xl px-3 py-2 text-xs font-bold ${on ? 'bg-primary-solid text-white' : 'bg-slate-100 dark:bg-slate-800 text-muted'}`;
  const list = tab === 'saved' ? saved : hits || [];

  return (
    <ModalBackdrop layer="top" onClose={onClose} closeOnBackdrop={false} className={shell} style={safe}>
      <div dir="rtl" className="p-3 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <b className="text-sm">🎬 {leaf.fa}</b>
          <button type="button" data-no-ico aria-label="بستن" onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-full"><X size={20} /></button>
        </div>
        <div className="flex gap-1.5" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'saved'} className={tabCls(tab === 'saved')} onClick={() => setTab('saved')}>ویدیوهای ذخیره‌شده</button>
          <button type="button" role="tab" aria-selected={tab === 'search'} className={tabCls(tab === 'search')} onClick={() => setTab('search')}>جستجوی جدید</button>
        </div>

        {tab === 'search' && (key ? (
          <form className="flex gap-1.5" onSubmit={e => { e.preventDefault(); run(); }}>
            <input dir="ltr" className={`${inp} flex-1 min-w-0`} value={q} onChange={e => setQ(e.target.value)} aria-label="موضوع" />
            <button type="submit" className={btnPrimary} disabled={busy}>جستجو</button>
          </form>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted">برای جستجو داخل برنامه، کلید YouTube Data API لازم است (فقط یک بار).</p>
            <input dir="ltr" className={`${inp} w-full`} value={draft} onChange={e => setDraft(e.target.value)} placeholder="API key" />
            <button type="button" className={`${btnPrimary} w-full`} onClick={saveKey}>ذخیرهٔ کلید</button>
          </div>
        ))}
        {tab === 'search' && busy && <p className="text-xs text-muted">در حال جستجو…</p>}
        {tab === 'search' && err && (
          <div className="text-xs text-muted space-y-1">
            <p role="alert">{err}</p>
            <button type="button" className="underline" onClick={() => setKey('')}>تغییر کلید</button>
          </div>
        )}
        {tab === 'search' && !busy && hits && !hits.length && <p className="text-xs text-muted">ویدیویی از Studyflix پیدا نشد؛ عنوان موضوع را ساده‌تر کن.</p>}
        {tab === 'saved' && !saved.length && <p className="text-xs text-muted">هنوز ویدیویی ذخیره نشده. از «جستجوی جدید» یکی را باز کن و آیکون ذخیره را بزن.</p>}
        <div className="space-y-2">{list.map(h => <VideoRow key={vid(h)} hit={h} onOpen={setSel} />)}</div>
      </div>

      {/* پخش‌کننده روی لیست باز می‌شود؛ لیست باقی می‌ماند و جای اسکرول حفظ می‌شود */}
      {sel && (
        <ModalBackdrop layer="top" onClose={() => setSel(null)} closeOnBackdrop={false} className={shell} style={safe}>
          <div className="p-3">
            <VideoWatch key={vid(sel)} hit={sel} onBack={() => setSel(null)} autoSubs
              topLeft={
                <button type="button" data-no-ico aria-pressed={isSaved} aria-label={isSaved ? 'حذف از ویدیوهای آموزشی' : 'ذخیره در ویدیوهای آموزشی'}
                  onClick={() => patch(rec(sel), { gram: leaf.id, hit: sel, del: isSaved })}
                  className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-primary-soft text-primary">
                  {isSaved ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}
                </button>
              } />
          </div>
        </ModalBackdrop>
      )}
    </ModalBackdrop>
  );
}
