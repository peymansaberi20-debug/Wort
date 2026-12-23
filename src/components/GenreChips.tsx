/** دسته‌بندی نوع کلیپ؛ مستقل از سطح، تا بشود مثلاً «B1 + انیمیشن» را فیلتر کرد */
import React, { useState } from 'react';
import { Check, GitMerge, Pencil, RotateCcw, Settings2, Trash2 } from 'lucide-react';
import { btnPrimary, chip, inp } from './ui';
import { askConfirm } from '../utils/feedback';
import { addCat, deleteCat, listCats, mergeCat, removedCats, renameCat, resolveCat, restoreCat, useCats, type Cat } from '../utils/shadowCats';
import { loadClips, type ShadowGenre } from '../utils/shadowStore';

const icon = 'shrink-0 p-2 rounded-lg border border-line text-ink';

const Manager: React.FC = () => {
  const recs = useCats();
  const cats = listCats(recs);
  const [name, setName] = useState('');
  const [edit, setEdit] = useState<Cat | null>(null);
  const [from, setFrom] = useState('');
  const [err, setErr] = useState('');
  const count = (id: string) => loadClips().filter(c => resolveCat(c.genre) === id).length.toLocaleString('fa');
  const add = () => { const e = addCat(name); setErr(e); if (!e) setName(''); };
  const save = () => { if (!edit) return; const e = renameCat(edit.id, edit.name); setErr(e); if (!e) setEdit(null); };
  return (
    <div className="space-y-2 rounded-xl border border-line p-2">
      <div className="flex gap-1.5">
        <input dir="auto" maxLength={40} className={`${inp} flex-1 min-w-0`} value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="نام دستهٔ تازه" />
        <button type="button" className={btnPrimary} onClick={add}>افزودن</button>
      </div>
      {err && <div role="alert" className="text-xs text-danger">{err}</div>}
      {cats.map(c => (
        <div key={c.id} className="space-y-1">
          <div className="flex items-center gap-1.5">
            {edit?.id === c.id ? <>
              <input dir="auto" autoFocus maxLength={40} aria-label="نام دسته" className={`${inp} flex-1 min-w-0`} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} onKeyDown={e => e.key === 'Enter' && save()} />
              <button type="button" title="ذخیرهٔ نام" className={icon} onClick={save}><Check size={14} /></button>
            </> : <>
              <span dir="auto" className="flex-1 min-w-0 truncate text-xs font-bold">{c.name} <span className="text-muted">({count(c.id)})</span></span>
              <button type="button" title="تغییر نام" className={icon} onClick={() => { setEdit(c); setErr(''); }}><Pencil size={14} /></button>
            </>}
            <button type="button" title="ادغام در دستهٔ دیگر" className={icon} disabled={cats.length < 2} onClick={() => setFrom(from === c.id ? '' : c.id)}><GitMerge size={14} /></button>
            <button type="button" title="حذف دسته" className={icon} onClick={async () => {
              if (await askConfirm('حذف دسته', `«${c.name}» حذف شود؟ تمرین‌ها پاک نمی‌شوند؛ بدون دسته می‌مانند و با بازگردانی برمی‌گردند.`, 'حذف')) setErr(deleteCat(c.id));
            }}><Trash2 size={14} /></button>
          </div>
          {from === c.id && (
            <select aria-label="دستهٔ مقصد" className={inp} value="" onChange={async e => {
              const to = cats.find(x => x.id === e.target.value);
              if (to && await askConfirm('ادغام دسته', `همهٔ تمرین‌های «${c.name}» به «${to.name}» منتقل شوند؟`, 'ادغام')) { setErr(mergeCat(c.id, to.id)); setFrom(''); }
            }}>
              <option value="">ادغام در…</option>
              {cats.filter(x => x.id !== c.id).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          )}
        </div>
      ))}
      {removedCats(recs).map(c => (
        <button key={c.id} type="button" className="flex items-center gap-1.5 text-xs text-muted" onClick={() => setErr(restoreCat(c.id))}>
          <RotateCcw size={12} /> بازگردانی «{c.name}»
        </button>
      ))}
    </div>
  );
};

/** انتخاب دوباره روی گزینهٔ فعال، آن را برمی‌دارد؛ all = گزینهٔ «همه» اول ردیف (برای فیلتر) */
export const GenreChips: React.FC<{ value: ShadowGenre | ''; onChange: (v: ShadowGenre | '') => void; all?: boolean }> = ({ value, onChange, all }) => {
  const recs = useCats();
  const [open, setOpen] = useState(false);
  const current = resolveCat(value, recs);
  return (
    <div className="w-full min-w-0 space-y-1.5">
      <div className="flex items-center gap-1.5">
        <div data-no-swipe className="flex flex-1 min-w-0 flex-nowrap gap-1.5 overflow-x-auto overscroll-x-contain pb-1" style={{ scrollbarWidth: 'thin' }} role="group" aria-label="نوع ویدیو">
          {all && <button type="button" aria-pressed={!current} onClick={() => onChange('')} className={chip(!current)}>همه</button>}
          {listCats(recs).map(({ id, name }) => {
            const on = current === id;
            return <button key={id} type="button" dir="auto" aria-pressed={on} onClick={() => onChange(on ? '' : id)} className={chip(on)}>{name}</button>;
          })}
        </div>
        <button type="button" title="مدیریت دسته‌ها" aria-label="مدیریت دسته‌ها" aria-expanded={open} className={icon} onClick={() => setOpen(!open)}><Settings2 size={14} /></button>
      </div>
      {open && <Manager />}
    </div>
  );
};
