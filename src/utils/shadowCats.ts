/**
 * دسته‌های «نوع» کلیپ‌های Shadowing.
 * خودِ کلیپ‌ها هیچ‌وقت بازنویسی نمی‌شوند: ادغام = اشاره‌گر «into» و حذف = نشان «deleted».
 * پس هیچ داده‌ای گم نمی‌شود، هر دو برگشت‌پذیرند، و روی کلیپ‌های کتابخانهٔ عمومی هم اعمال می‌شوند.
 * رکوردها در EXTRA_KEYS هستند (پشتیبان + همگام‌سازی؛ تازه‌ترین updatedAt برنده است).
 */
import { useEffect, useState } from 'react';
import { EXTRAS_EVENT, SHADOW_CATS, loadList, saveList } from './extrasStore';

export interface CatRec { id: string; name?: string; into?: string; deleted?: boolean; updatedAt: number }
export interface Cat { id: string; name: string }

const BUILTIN: Cat[] = [
  { id: 'film', name: '🎬 فیلم و سریال' }, { id: 'anim', name: '🧸 انیمیشن' }, { id: 'daily', name: '💬 گفتگوی روزمره' },
  { id: 'news', name: '📰 اخبار و مستند' }, { id: 'podcast', name: '🎙 پادکست' }, { id: 'exam', name: '🎧 آزمون Hören' },
];

export const loadCats = (): CatRec[] => loadList<CatRec>(SHADOW_CATS).filter(r => r && r.id);

/** «hoeren» دستهٔ قدیمی است و با «آزمون Hören» یکی است */
const norm = (g?: string) => (g === 'hoeren' ? 'exam' : g || '');
const nameOf = (id: string, recs: CatRec[]) => recs.find(r => r.id === id)?.name || BUILTIN.find(b => b.id === id)?.name || '';

/** دستهٔ مؤثر یک شناسه؛ '' = بدون دسته (حذف‌شده یا ناشناخته) */
export function resolveCat(g: string | undefined, recs: CatRec[] = loadCats()): string {
  let id = norm(g);
  const seen: string[] = [];
  for (;;) {
    const r = recs.find(x => x.id === id);
    if (r?.deleted) return '';
    if (!r?.into) return nameOf(id, recs) ? id : '';
    seen.push(id);
    const next = norm(r.into);
    // حلقه (ادغام‌های متضاد روی دو دستگاه): همه به یک عضو ثابت می‌روند
    if (seen.includes(next)) return seen.slice(seen.indexOf(next)).sort()[0];
    id = next;
  }
}

export const genreLabel = (g?: string, recs: CatRec[] = loadCats()): string => nameOf(resolveCat(g, recs), recs);

export const listCats = (recs: CatRec[] = loadCats()): Cat[] =>
  [...BUILTIN.map(b => b.id), ...recs.filter(r => !BUILTIN.some(b => b.id === r.id)).map(r => r.id)]
    .filter(id => resolveCat(id, recs) === id)
    .map(id => ({ id, name: nameOf(id, recs) }));

export const removedCats = (recs: CatRec[] = loadCats()): Cat[] =>
  recs.filter(r => (r.deleted || r.into) && resolveCat(r.id, recs) !== r.id).map(r => ({ id: r.id, name: nameOf(r.id, recs) }));

/** مقایسهٔ نام بدون ایموجی، فاصله، نیم‌فاصله، بزرگی حروف و تفاوت ي/ی و ك/ک */
export const nameKey = (s: string) =>
  s.normalize('NFKC').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[^\p{L}\p{N}]/gu, '') || s.trim();

const put = (id: string, patch: Partial<CatRec>) => {
  const recs = loadCats();
  const old = recs.find(r => r.id === id);
  const next: CatRec = { ...old, ...patch, id, updatedAt: Math.max(Date.now(), (old?.updatedAt || 0) + 1) };
  saveList(SHADOW_CATS, old ? recs.map(r => (r.id === id ? next : r)) : [...recs, next]);
};

const checkName = (name: string, self = ''): string => {
  if (!name) return 'نام دسته خالی است.';
  if (listCats().some(c => c.id !== self && nameKey(c.name) === nameKey(name))) return 'دسته‌ای با همین نام وجود دارد.';
  if (removedCats().some(c => c.id !== self && nameKey(c.name) === nameKey(name))) return 'این نام مال دسته‌ای حذف یا ادغام‌شده است؛ از پایین بازگردانی‌اش کن.';
  return '';
};

/** هر عملیات '' برمی‌گرداند یا متن خطا */
export function addCat(raw: string): string {
  const name = raw.trim();
  const err = checkName(name);
  if (!err) put(`cat_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, { name });
  return err;
}
export function renameCat(id: string, raw: string): string {
  const name = raw.trim();
  const err = checkName(name, id);
  if (!err) put(id, { name });
  return err;
}
export function deleteCat(id: string): string {
  if (!listCats().some(c => c.id === id)) return 'این دسته وجود ندارد.';
  put(id, { deleted: true, into: undefined });
  return '';
}
export function mergeCat(from: string, to: string): string {
  const ids = listCats().map(c => c.id);
  if (from === to || !ids.includes(from) || !ids.includes(to)) return 'دستهٔ مقصد را درست انتخاب کن.';
  put(from, { into: to, deleted: false });
  return '';
}
export function restoreCat(id: string): string {
  const base = nameOf(id, loadCats());
  let name = base;
  for (let n = 2; listCats().some(c => c.id !== id && nameKey(c.name) === nameKey(name)); n++) name = `${base} ${n}`;
  put(id, { name, deleted: false, into: undefined });
  return '';
}

export function useCats(): CatRec[] {
  const [recs, setRecs] = useState(loadCats);
  useEffect(() => {
    const h = () => setRecs(loadCats());
    h();
    window.addEventListener(EXTRAS_EVENT, h);
    window.addEventListener('storage', h);
    return () => { window.removeEventListener(EXTRAS_EVENT, h); window.removeEventListener('storage', h); };
  }, []);
  return recs;
}
