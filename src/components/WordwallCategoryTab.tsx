import React, { useEffect, useState } from 'react';
import { useScrollReleaseAfter } from '../utils/scrollRelease';
import { Header } from './WordwallHub';
import { WW_ALL, WW_LEVELS, WW_TOPICS, wwLoad, wwSubscribe, type WwData } from '../utils/wordwallStore';
import { isMappedWwTopic } from '../data/grammarCategories';

import { ModalBackdrop } from './ModalBackdrop';
const rank = (l: string) => (l === WW_ALL ? WW_LEVELS.length : WW_LEVELS.indexOf(l));
const levelName = (l: string) => (l === WW_ALL ? 'کلیهٔ سطوح' : l);

/**
 * نمای «بازی و گرامر» برای یک تب (یا کل یک دستهٔ) گرامر — فقط نمایش (فقط‌خواندنی) از همان ذخیره‌سازی تب اصلی «بازی و گرامر».
 * هر تمرین زیر موضوع خودش و زیر سطح خودش نشان داده می‌شود؛ ذخیره/حذف فقط در تب اصلی انجام می‌شود.
 * rest=true (تب «متفرقه»): همهٔ موضوع‌هایی که به هیچ تب دیگری وصل نیستند، خودکار اینجا می‌نشینند.
 */
export default function WordwallCategoryTab({ topics, label, onClose, rest = false }: { topics: string[]; label: string; onClose: () => void; rest?: boolean }) {
  const [data, setData] = useState<WwData | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  useScrollReleaseAfter(!!playing);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    const load = () => wwLoad().then(d => { if (alive) { setData(d); setErr(''); } }).catch(() => { if (alive) setErr('خواندن تمرین‌های ذخیره‌شده انجام نشد.'); });
    load();
    const off = wwSubscribe(load); // با ذخیره/حذف در تب اصلی، همین‌جا هم خودکار به‌روز می‌شود
    return () => { alive = false; off(); };
  }, []);

  // ترتیب موضوع‌ها مطابق فهرست اصلی؛ زیر هر موضوع، سطح‌ها از A1 به بالا
  const names: string[] = rest
    ? Array.from(new Set([...WW_TOPICS.map(t => t[0]), ...Object.keys(data || {}).map(k => k.split('|')[1])])).filter(n => n && !isMappedWwTopic(n))
    : [...WW_TOPICS.map(t => t[0]).filter(n => topics.includes(n)), ...topics.filter(n => !WW_TOPICS.some(t => t[0] === n))]; // + موضوع‌های اختصاصی هر تب
  const sections = names.map(name => ({
    name,
    levels: Object.keys(data || {})
      .map(key => { const [lvl, n] = key.split('|'); return { key, lvl, n, items: (data || {})[key] || [] }; })
      .filter(g => g.n === name && g.items.length)
      .sort((a, b) => rank(a.lvl) - rank(b.lvl)),
  })).filter(s => s.levels.length);

  const soft = 'rounded-xl px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800';
  const safe = { paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' };

  return (<ModalBackdrop layer="top" onClose={onClose} closeOnBackdrop={false} className="overflow-y-auto bg-card text-slate-900 dark:text-slate-100 text-right" style={safe}>
      <div className="max-w-none mx-auto p-3 space-y-3">
        <Header icon="🎮" title={`بازی و گرامر — ${label}`} onClose={onClose} />
        {err && <p className="text-xs text-red-600">{err}</p>}
        {data && !sections.length && <p className="text-2xs text-muted">هنوز بازی‌ای برای این تب ذخیره نشده. با دکمهٔ 🎮 کنار هر تب گرامر بازی اضافه کن؛ خودکار همین‌جا هم نشان داده می‌شود.</p>}
        {sections.map(s => (
          <div key={s.name} className="space-y-2">
            <b className="text-sm block" dir="ltr">{s.name}</b>
            {s.levels.map(g => (
              <div key={g.key} className="space-y-1.5">
                <p className="text-2xs font-extrabold text-muted">{levelName(g.lvl)}</p>
                {g.items.map(x => (
                  <button key={x.src} className={`${soft} w-full min-h-[3.75rem] !py-4 !text-sm leading-6 break-words text-left`} dir="ltr" onClick={() => setPlaying(x.src)}>▶ {x.title}</button>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      {playing && (
        <ModalBackdrop layer="top" onClose={() => setPlaying(null)} closeOnBackdrop={false} className="flex flex-col bg-black" style={safe}>
          <button className="self-start m-2 rounded-xl bg-white text-black px-4 py-2 text-sm font-bold" onClick={() => setPlaying(null)}>✕ بستن</button>
          <iframe src={playing} title="Wordwall" className="flex-1 w-full border-0" allow="fullscreen; autoplay" allowFullScreen />
        </ModalBackdrop>
      )}
    </ModalBackdrop>
  );
}
