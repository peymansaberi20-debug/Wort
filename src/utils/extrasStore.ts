/**
 * extrasStore.ts — فهرست‌های ماندگار «جانبی» (تمرین‌های ذخیره‌شده، دفتر خطا، تاریخچهٔ آزمون، Komposita، …)
 *
 * قبلاً در trainerKit.ts بود؛ برای اینکه ابر (cloud.ts)، پشتیبان و snapshot هم بتوانند بدون وابستگی
 * چرخه‌ای از آن استفاده کنند به فایل مستقل منتقل شد. trainerKit همهٔ این نام‌ها را دوباره export می‌کند،
 * پس هیچ import دیگری عوض نمی‌شود.
 *
 * ذخیره‌سازی پشت localStorage به IndexedDB می‌رود (kvStore.ts)؛ سهمیهٔ ۵MB دیگر مشکل نیست.
 */
import { STORAGE_ERROR_EVENT } from './kvStore';
import { POD_SYNC, capturePods, applyPods } from './podSync';
import { VIDEO_SUBS, captureSubs, applySubs } from './videoSubSync';

export const ARCHIVE_HOEREN = 'hoeren_trainer_archive_list_v3';
export const ARCHIVE_LESEN = 'wb_lesen_exam_archive_v1';
export const RESULTS_LESEN = 'wb_lesen_results_v1';
export const ERROR_BOOK = 'wb_error_book';
export const EXAM_HISTORY = 'wb_fullexam_history_v1';
export const PHRASE_SRS = 'wb_phrase_srs_v1';
export const PHRASE_USER = 'wb_phrase_user_v1';
export const KOMP_KEYS = ['wb_komp_user_v1', 'wb_komp_extra_v1', 'wb_komp_history_v1'];
/** کلیپ‌های تب Shadowing — فقط متادیتا (جمله‌ها، زمان‌ها، پیشرفت)؛ فایل صوتی/ویدیویی در IndexedDB همان دستگاه می‌ماند */
export const SHADOW_CLIPS = 'wb_shadow_clips_v1';
export const SHADOW_DELETED = 'wb_shadow_deleted_v1';
/** دسته‌های «نوع» در Shadowing: تغییر نام، دستهٔ تازه، حذف و ادغام */
export const SHADOW_CATS = 'wb_shadow_cats_v1';
export const VIDEO_LIB = 'wb_video_lib_v1';
export const EXTRA_KEYS = [VIDEO_LIB, ARCHIVE_HOEREN, ARCHIVE_LESEN, RESULTS_LESEN, ERROR_BOOK, EXAM_HISTORY, PHRASE_SRS, PHRASE_USER, SHADOW_CLIPS, SHADOW_DELETED, SHADOW_CATS, ...KOMP_KEYS, POD_SYNC, VIDEO_SUBS];
export const EXTRAS_EVENT = 'wb-extras-changed';
/** دادهٔ ادغام‌شده از ابر/پشتیبان؛ فقط برای تازه‌سازی نمایش (آپلود را راه نمی‌اندازد) */
export const EXTRAS_MERGED_EVENT = 'wb-extras-merged';

export const loadList = <T,>(key: string): T[] => {
  try { const a = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
};

/** حافظهٔ مرورگر پر است → صندوق ارسال بانک ابری (فقط کش آفلاین) را به تازه‌ترین موارد کم می‌کند */
const freeLocalSpace = (): boolean => {
  try {
    const k = 'wb_aibank_outbox_v1';
    const box = JSON.parse(localStorage.getItem(k) || '[]');
    if (!Array.isArray(box) || box.length <= 12) return false;
    localStorage.setItem(k, JSON.stringify(box.slice(-12)));
    return true;
  } catch { return false; }
};

const reportSaveFail = () => {
  try {
    window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, {
      detail: 'ذخیرهٔ این فهرست (تمرین/آرشیو) ناموفق بود: حافظهٔ مرورگر پر است. از تنظیمات ← «فضای ذخیره‌سازی» کش‌ها را پاک کن و یک پشتیبان بگیر.'
    }));
  } catch { /* ignore */ }
};

/** ذخیرهٔ فهرست. شکست دیگر بی‌صدا نیست (رویداد wb-storage-error → پیام به کاربر). */
export const saveList = (key: string, list: any[], silent = false): void => {
  const json = JSON.stringify(list);
  try { localStorage.setItem(key, json); } catch {
    // پر بودن حافظه: یک‌بار جا باز می‌کنیم و دوباره تلاش می‌کنیم
    if (!freeLocalSpace()) { reportSaveFail(); return; }
    try { localStorage.setItem(key, json); } catch { reportSaveFail(); return; }
  }
  if (!silent) { try { window.dispatchEvent(new CustomEvent(EXTRAS_EVENT)); } catch { /* ignore */ } }
};

export const collectExtras = (): Record<string, any[]> => {
  capturePods();
  captureSubs();
  const o: Record<string, any[]> = {};
  EXTRA_KEYS.forEach(k => { const l = loadList<any>(k); if (l.length) o[k] = l; });
  return o;
};

/** Union by id (local wins). Never deletes local data. */
export const restoreExtras = (x?: Record<string, any>) => {
  if (!x) return;
  capturePods();
  captureSubs();
  let merged = false;
  EXTRA_KEYS.forEach(k => {
    const inc = Array.isArray(x[k]) ? x[k] : [];
    if (!inc.length) return;
    const cur = loadList<any>(k);
    const ids = new Set(cur.map(i => i?.id));
    const add = inc.filter((i: any) => i && i.id && !ids.has(i.id));
    // نسخهٔ ویرایش‌شدهٔ تازه‌تر جایگزین نسخهٔ قدیمی محلی می‌شود
    const byId = new Map(inc.map((i: any) => [i?.id, i]));
    let changed = false;
    const next = cur.map(i => {
      const r: any = byId.get(i?.id);
      if (r && (r.updatedAt || 0) > (i?.updatedAt || 0)) { changed = true; return r; }
      return i;
    });
    if (add.length || changed) { saveList(k, [...next, ...add], true); merged = true; }
  });
  applyPods();
  applySubs();
  if (merged) { try { window.dispatchEvent(new CustomEvent(EXTRAS_MERGED_EVENT)); } catch { /* ignore */ } }
};

/** امضای ارزان (فقط طول رشته‌ها، بدون پارس JSON) برای تشخیص تغییر فهرست‌ها */
export const extrasSig = (): string => {
  try { return EXTRA_KEYS.map(k => { const r = localStorage.getItem(k) || ''; return `${r.length}:${(r.match(/"updatedAt":\d+/g) || []).sort().pop() || ''}`; }).join(','); } catch { return ''; }
};

/** آیا چیزی در این دستگاه هست که در نسخهٔ ابری نیست؟ (برای تصمیم به آپلود دوباره) */
export const extrasMissingIn = (cloud?: Record<string, any[]>): boolean => {
  capturePods();
  captureSubs();
  for (const k of EXTRA_KEYS) {
    const loc = loadList<any>(k).filter(i => i && i.id);
    if (!loc.length) continue;
    const at = new Map((cloud?.[k] || []).map((i: any) => [i?.id, i?.updatedAt || 0]));
    if (loc.some(i => !at.has(i.id) || (i.updatedAt || 0) > (at.get(i.id) as number))) return true;
  }
  return false;
};
