/** صفحهٔ اصلی تب ویدیو، هم‌شکل تب پادکست: Weiter، Gespeichert، Ordner، Übungen */
import React, { useState } from 'react';
import { ChevronRight, Folder, Play, Star, Trash2, X } from 'lucide-react';
import { CompactGrid, Heading, type Card } from './pod/PodHome';
import { Art } from './pod/Art';
import { askConfirm } from '../utils/feedback';
import { patch, thumbOf, toggleSave, useVideoLib, type VRec } from '../utils/videoLib';
import type { VideoHit } from '../utils/videoSearch';
import type { ShadowClip } from '../utils/shadowStore';

let lastTab = ''; // برگشت از پخش، همان فهرست را نشان دهد

export const FolderSelect: React.FC<{ id: string }> = ({ id }) => {
  const lib = useVideoLib();
  const folders = lib.filter(r => r.name && !r.del);
  if (!folders.length) return null;
  return (
    <select aria-label="پوشه" value={lib.find(r => r.id === id)?.folder || ''} onChange={e => patch(id, { folder: e.target.value })} className="max-w-[8rem] bg-card border border-line rounded-lg text-2xs p-1">
      <option value="">بدون پوشه</option>
      {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
    </select>
  );
};

export const VideoLibrary: React.FC<{
  clips: ShadowClip[]; onWatch: (h: VideoHit) => void; onClip: (id: string) => void;
  renderClips: (list: ShadowClip[]) => React.ReactNode;
}> = ({ clips, onWatch, onClip, renderClips }) => {
  const lib = useVideoLib();
  const [tab, setTabState] = useState(lastTab);
  const [name, setName] = useState('');
  const setTab = (t: string) => { lastTab = t; setTabState(t); window.scrollTo({ top: 0 }); };
  const folders = lib.filter(r => r.name && !r.del);
  const saved = lib.filter(r => r.saved && r.hit);
  const cont = lib.filter(r => r.hit && r.seen && (r.pos || 0) > 5 && (r.pos || 0) < (r.dur || Infinity) * 0.95).sort((a, b) => b.seen! - a.seen!).slice(0, 10);
  const folder = folders.find(f => f.id === tab);
  const open = tab === 'saved' || tab === 'clips' || folder ? tab : '';

  const videoCard = (r: VRec): Card => ({ key: r.id, art: thumbOf(r.hit!), show: r.hit!.by, title: r.hit!.title, onPlay: () => onWatch(r.hit!) });
  const clipCard = (c: ShadowClip): Card => ({ key: c.id, art: c.source?.type === 'youtube' ? `https://i.ytimg.com/vi/${c.source.id}/mqdefault.jpg` : undefined, show: [c.lvl, `${c.segs.length} جمله`].filter(Boolean).join(' · '), title: c.title, onPlay: () => onClip(c.id) });

  const row = (r: VRec) => (
    <div key={r.id} className="flex items-center gap-2 p-2.5 rounded-2xl border border-line bg-card" dir="ltr">
      <button data-no-ico type="button" aria-label={`پخش ${r.hit!.title}`} onClick={() => onWatch(r.hit!)} className="shrink-0"><Art src={thumbOf(r.hit!)} className="w-14 h-14 rounded-xl" /></button>
      <div className="flex-1 min-w-0 text-left">
        <p className="text-2xs text-muted truncate">{r.hit!.by}</p>
        <button data-no-ico type="button" onClick={() => onWatch(r.hit!)} className="text-left text-xs font-bold line-clamp-2">{r.hit!.title}</button>
        <FolderSelect id={r.id} />
      </div>
      <button data-no-ico type="button" aria-label="حذف از ذخیره‌ها" onClick={() => toggleSave(r.hit!)} className="p-2 text-primary"><Star size={18} fill="currentColor" /></button>
    </div>
  );
  const empty = (t: string) => <p className="text-xs text-muted">{t}</p>;

  if (open) {
    const inside = new Set(lib.filter(r => r.folder === tab).map(r => r.id));
    const vids = folder ? saved.filter(r => r.folder === tab) : tab === 'saved' ? saved : [];
    const cl = folder ? clips.filter(c => inside.has(`clip:${c.id}`)) : tab === 'clips' ? clips : [];
    return (
      <div className="space-y-2 pb-16">
        <button data-no-ico type="button" onClick={() => setTab('')} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
        <Heading title={folder ? folder.name! : tab === 'saved' ? 'Gespeichert' : 'Übungen'} count={vids.length + cl.length} />
        {folder && (
          <div className="flex gap-2">
            <input dir="auto" aria-label="نام پوشه" defaultValue={folder.name} key={folder.id} onBlur={e => { const n = e.target.value.trim(); if (n && n !== folder.name) patch(folder.id, { name: n }); }} className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm" />
            <button data-no-ico type="button" aria-label="حذف پوشه" className="p-2 text-danger" onClick={async () => {
              if (!(await askConfirm('حذف پوشه', `«${folder.name}» حذف شود؟ ویدیوها پاک نمی‌شوند.`, 'حذف'))) return;
              inside.forEach(id => patch(id, { folder: '' }));
              patch(folder.id, { del: true }); setTab('');
            }}><Trash2 size={18} /></button>
          </div>
        )}
        {vids.map(row)}
        {!!cl.length && renderClips(cl)}
        {!vids.length && !cl.length && empty('هنوز چیزی اینجا نیست.')}
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-16">
      <h1 className="text-2xl font-extrabold">ویدیوها</h1>
      {!!cont.length && (
        <section className="space-y-2">
          <Heading title="Weiter" count={cont.length} />
          <div data-no-swipe dir="ltr" className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1">
            {cont.map(r => {
              const art = thumbOf(r.hit!);
              return (
                <article key={r.id} className="relative isolate overflow-hidden shrink-0 snap-start w-[68%] max-w-[17rem] rounded-3xl bg-slate-700 text-white">
                  {art && <img src={art} alt="" aria-hidden className="absolute inset-0 -z-10 w-full h-full object-cover scale-150 blur-2xl saturate-150" />}
                  <div className="absolute inset-0 -z-10 bg-black/45" />
                  <button data-no-ico type="button" aria-label="حذف از Weiter" onClick={() => patch(r.id, { seen: 0 })} className="wb-glass absolute z-10 top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center"><X size={16} /></button>
                  <button data-no-ico type="button" aria-label={`ادامهٔ ${r.hit!.title}`} onClick={() => onWatch(r.hit!)} className="relative block w-[80%] mx-auto mt-12">
                    <Art src={art} className="w-full aspect-video rounded-xl shadow-xl" />
                    <span className="absolute inset-0 m-auto w-12 h-12 flex items-center justify-center rounded-full bg-black/55 backdrop-blur"><Play size={22} fill="currentColor" /></span>
                  </button>
                  <div className="p-3 text-left">
                    <p className="text-2xs text-white/70 truncate">{r.hit!.by}</p>
                    <p className="text-sm font-bold leading-snug line-clamp-2 min-h-[2lh]">{r.hit!.title}</p>
                    <div className="mt-2 h-1 rounded-full bg-white/30 overflow-hidden"><div className="h-full bg-white" style={{ width: `${r.dur ? (r.pos! / r.dur) * 100 : 0}%` }} /></div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <section className="space-y-1.5">
        <Heading title="Gespeichert" count={saved.length} onClick={() => setTab('saved')} />
        {saved.length ? <CompactGrid cards={saved.map(videoCard)} onMore={() => setTab('saved')} /> : empty('ستارهٔ کنار هر نتیجهٔ جستجو را بزن تا اینجا بیاید.')}
      </section>
      <section className="space-y-1.5">
        <Heading title="Ordner" count={folders.length} />
        <div className="grid grid-cols-2 gap-2">
          {folders.map(f => (
            <button data-no-ico key={f.id} type="button" onClick={() => setTab(f.id)} className="flex items-center gap-2 p-3 rounded-xl border border-line bg-card text-xs font-bold min-w-0"><Folder size={20} className="text-primary shrink-0" /><span dir="auto" className="truncate">{f.name}</span></button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (name.trim()) { patch(`f_${Date.now()}`, { name: name.trim() }); setName(''); } }}>
          <input dir="auto" value={name} onChange={e => setName(e.target.value)} placeholder="نام پوشهٔ تازه" className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm" />
          <button data-no-ico type="submit" className="h-10 px-4 rounded-full bg-primary-soft text-primary text-xs font-bold">ساختن</button>
        </form>
      </section>
      <section className="space-y-1.5">
        <Heading title="Übungen" count={clips.length} onClick={() => setTab('clips')} />
        {clips.length ? <CompactGrid cards={clips.map(clipCard)} onMore={() => setTab('clips')} /> : empty('هنوز تمرینی نساخته‌ای.')}
      </section>
    </div>
  );
};
