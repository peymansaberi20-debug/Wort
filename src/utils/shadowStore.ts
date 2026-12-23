/**
 * shadowStore.ts — ذخیرهٔ کلیپ‌های تب Shadowing
 *
 *  • متادیتا (عنوان، سطح، جمله‌ها با زمان، پیشرفت، نمودار موج فشرده) → localStorage با کلید SHADOW_KEY
 *    (در EXTRA_KEYS است، پس همراه پشتیبان و همگام‌سازی ابری می‌رود)
 *  • خودِ فایل صوتی/ویدیویی (حجیم) → IndexedDB همین دستگاه؛ در پشتیبان/ابر نمی‌رود.
 *    اگر کلیپ روی دستگاه دیگری ساخته شده باشد، متن و پیشرفتش هست و فقط باید فایل دوباره انتخاب شود.
 */
import { loadList, saveList, SHADOW_CLIPS, SHADOW_DELETED } from './extrasStore';
import type { Seg } from './shadowSubtitles';

export const SHADOW_KEY = SHADOW_CLIPS;

export type ShadowRating = 'very-hard' | 'hard' | 'medium' | 'easy';
export interface ShadowProg { learned?: boolean; best?: number; tries?: number }
/** منبع کلیپ: فایل محلی (پیش‌فرض) | لینک مستقیم (دانلودشده یا stream) | یوتیوب (پخش‌کنندهٔ رسمی، بدون فایل) */
export type ShadowSource =
  | { type: 'youtube'; id: string; url: string }
  | { type: 'url'; url: string; stream?: boolean; tv?: boolean };

/** شناسهٔ دسته: film | anim | exam | hoeren (قدیمی) | news | podcast | daily | cat_… (ساختهٔ کاربر) */
export type ShadowGenre = string;

export interface ShadowClip {
  id: string;
  title: string;
  lvl: string;                 // A1..C2 یا ''
  genre?: ShadowGenre | '';    // فیلم / انیمیشن (اختیاری، جدا از سطح)
  kind: 'audio' | 'video';
  mime: string;
  size: number;
  duration: number;
  updatedAt?: number;
  libId?: string;             // اضافه‌شده از کتابخانهٔ عمومی
  createdAt: number;
  segs: Seg[];
  prog: Record<string, ShadowProg>;
  /** نمودار موج فشرده: هر نویسه یک ستون با ارتفاع 0..35 (base36) — کم‌حجم برای همگام‌سازی */
  peaks?: string;
  /** جابه‌جایی زمان زیرنویس کل کلیپ (ثانیه) */
  offset?: number;
  rating?: ShadowRating;
  doneCount?: number;
  source?: ShadowSource;
}

export const loadClips = (): ShadowClip[] =>
  {
  const gone = new Set(loadList<{ id: string }>(SHADOW_DELETED).map(d => d.id));
  return loadList<ShadowClip>(SHADOW_KEY).filter(c => c && c.id && !gone.has(c.id) && Array.isArray(c.segs));
};

/** حذف فقط از فهرست خود کاربر (همراه همگام‌سازی، تا از ابر برنگردد) */
export const removeClipId = (id: string): void =>
  saveList(SHADOW_DELETED, [...loadList<{ id: string }>(SHADOW_DELETED), { id }]);

export const saveClips = (clips: ShadowClip[]): void => saveList(SHADOW_KEY, clips);

export const upsertClip = (clip: ShadowClip): ShadowClip[] => {
  const all = loadClips();
  const i = all.findIndex(c => c.id === clip.id);
  if (i >= 0) all[i] = clip; else all.unshift(clip);
  saveClips(all);
  return all;
};

export const newClipId = (): string => `sh_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const learnedCount = (c: ShadowClip): number =>
  c.segs.reduce((n, _, i) => n + (c.prog?.[i]?.learned ? 1 : 0), 0);

/* ───────────── IndexedDB (فایل رسانه) ───────────── */
const DB_NAME = 'wort_shadow';
const STORE = 'media';
let dbp: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (!dbp) {
    dbp = new Promise(resolve => {
      try {
        if (typeof indexedDB === 'undefined') { resolve(null); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch { resolve(null); }
    });
  }
  return dbp;
}

/** true = ذخیره شد */
export function mediaPut(id: string, blob: Blob): Promise<boolean> {
  return new Promise(resolve => {
    open().then(db => {
      if (!db) { resolve(false); return; }
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(blob, id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch { resolve(false); }
    });
  });
}

export function mediaGet(id: string): Promise<Blob | null> {
  return new Promise(resolve => {
    open().then(db => {
      if (!db) { resolve(null); return; }
      try {
        const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
        req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
        req.onerror = () => resolve(null);
      } catch { resolve(null); }
    });
  });
}

export function mediaDelete(id: string): Promise<void> {
  return new Promise(resolve => {
    open().then(db => {
      if (!db) { resolve(); return; }
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch { resolve(); }
    });
  });
}

/* ───────────── نمودار موج فشرده ───────────── */
export const packPeaks = (p: number[]): string =>
  p.map(v => Math.max(0, Math.min(35, Math.round(v * 35))).toString(36)).join('');
export const unpackPeaks = (s?: string): number[] =>
  s ? Array.from(s).map(ch => parseInt(ch, 36) / 35) : [];