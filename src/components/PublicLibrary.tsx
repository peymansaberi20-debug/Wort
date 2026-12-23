/** فهرست کلیپ‌های همهٔ کاربران + افزودن به تمرین‌های خودم */
import React, { useEffect, useState } from 'react';
import { btnPrimary, card, inp } from './ui';
import { fromLibrary, listLibrary, type LibraryItem } from '../utils/shadowLibrary';
import { GenreChips } from './GenreChips';
import { genreLabel, resolveCat, useCats } from '../utils/shadowCats';
import { LevelChips } from './LevelChips';
import { ClipThumb } from './ClipThumb';
import { PublicClipPreview } from './PublicClipPreview';
import type { ShadowClip, ShadowGenre } from '../utils/shadowStore';

export const PublicLibrary: React.FC<{ mine: ShadowClip[]; onAdd: (c: ShadowClip) => void }> = ({ mine, onAdd }) => {
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [max, setMax] = useState(30);
  const [q, setQ] = useState('');
  const [lvl, setLvl] = useState('');
  const [genre, setGenre] = useState<ShadowGenre | ''>('');
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState<LibraryItem | null>(null);

  useEffect(() => {
    let alive = true;
    setErr('');
    listLibrary(max)
      .then(l => { if (alive) setItems(l); })
      .catch(e => { if (alive) setErr(String(e?.code || '').includes('permission') ? 'قانون Firestore برای کتابخانه هنوز فعال نشده است.' : 'کتابخانه بارگیری نشد؛ اینترنت را بررسی کن.'); });
    return () => { alive = false; };
  }, [max]);

  const cats = useCats();
  const wanted = resolveCat(genre, cats);
  const have = new Set(mine.flatMap(c => [c.id, c.libId]));
  const shown = (items || []).filter(i => (!lvl || i.lvl === lvl) && (!wanted || resolveCat(i.genre, cats) === wanted) && i.title.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="space-y-2">
      <input dir="auto" className={inp} value={q} onChange={e => setQ(e.target.value)} placeholder="جستجو در عنوان‌ها" />
      <div className="flex flex-wrap items-center gap-1.5">
        <LevelChips value={lvl} onChange={setLvl} all label={false} />
        <GenreChips value={genre} onChange={setGenre} all />
      </div>
      {err && <div className="text-xs text-danger">{err}</div>}
      {!items && !err && <div className="text-xs text-muted">در حال بارگیری…</div>}
      {items && !shown.length && <div className="text-xs text-muted">کلیپی پیدا نشد.</div>}
      {shown.map(i => (
        <div key={i.id} className={`${card} flex items-center gap-2`}>
          <ClipThumb clip={i} />
          <div className="min-w-0 flex-1">
            <div dir="auto" className="text-sm font-bold truncate">{i.title}</div>
            <div className="text-2xs text-muted">{i.lvl || 'بدون سطح'} · {genreLabel(i.genre) ? `${genreLabel(i.genre)} · ` : ''} {i.segs.length.toLocaleString('fa')} جمله · {i.segs.some(s => s.de) ? 'با متن' : 'بدون متن'}</div>
          </div>
          <button type="button" className={btnPrimary} disabled={have.has(i.id)} onClick={() => setPreview(i)}>
            {have.has(i.id) ? 'اضافه شده' : 'افزودن'}
          </button>
        </div>
      ))}
      {preview && (
        <PublicClipPreview
          key={preview.id} item={preview} added={have.has(preview.id)}
          onAdd={() => { onAdd(fromLibrary(preview)); setPreview(null); }}
          onCancel={() => setPreview(null)}
        />
      )}
      {items?.length === max && <button type="button" className="w-full text-xs underline text-primary" onClick={() => setMax(m => m + 30)}>بیشتر</button>}
    </div>
  );
};
