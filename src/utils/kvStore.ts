/**
 * kvStore.ts — ذخیره‌گاه بزرگ‌ظرفیت پشت localStorage (تغییر الف + ه)
 *
 * مشکل: localStorage فقط ~۵MB برای کل سایت جا دارد و تمرین‌های ذخیره‌شده، دفتر خطا، تاریخچهٔ آزمون،
 * Komposita، کش‌ها و … همه در همان ۵MB بودند؛ با پر شدن آن، ذخیره‌ها بی‌صدا گم می‌شدند.
 *
 * راه‌حل: همان فراخوانی‌های localStorage.getItem/setItem/removeItem/key/length در کل برنامه کار می‌کنند،
 * ولی پشت صحنه مقدارها در حافظه (برای خواندن همزمان) و در IndexedDB (ذخیره‌گاه واقعی، صدها مگابایت) نگه
 * داشته می‌شوند. هیچ فایل دیگری لازم نیست عوض شود.
 *
 *  • فقط مقدارهای کوچک (≤ MIRROR_MAX کاراکتر) هنوز یک کپی در localStorage واقعی دارند (دسترسی‌های
 *    پیش از آماده‌شدن، رویداد storage بین تب‌ها، و حالت اضطراری). مقدارهای بزرگ از localStorage واقعی حذف
 *    می‌شوند تا سهمیه آزاد بماند.
 *  • کلید state اصلی (deutschlab_pro_fa_v1) و کلیدهای firebase دست‌نخورده می‌مانند (مدیریت جدا دارند).
 *  • اگر IndexedDB در دسترس نباشد یا باز نشود، همه‌چیز مثل قبل مستقیم روی localStorage کار می‌کند.
 *  • مهاجرت یک‌باره و خودکار: مقدارهای فعلی localStorage در اولین اجرا به IndexedDB منتقل می‌شوند.
 *    در تعارض، مقدار localStorage واقعی برنده است (چون همیشه تازه‌ترین نوشتهٔ همزمان است).
 */

const DB_NAME = 'wort_kv';
const STORE = 'ls';
const MAIN_KEY = 'deutschlab_pro_fa_v1';
/** مقدارهای بزرگ‌تر از این فقط در IndexedDB نگه داشته می‌شوند (کاراکتر UTF-16) */
export const MIRROR_MAX = 40_000;
/** کش‌های قابل‌بازسازی که پاک کردنشان امن است (به کاربر پیشنهاد می‌شود) */
export const CLEARABLE_KEYS = ['wb_aicache_v1', 'wb_xpl_cache_v1', 'wb_aibank_outbox_v1'];

export const STORAGE_ERROR_EVENT = 'wb-storage-error';

const isPass = (k: string): boolean => k === MAIN_KEY || k.startsWith('firebase');

type Orig = {
  get: (k: string) => string | null;
  set: (k: string, v: string) => void;
  rem: (k: string) => void;
  clear: () => void;
  key: (i: number) => string | null;
  len: () => number;
};

let real: Storage | null = null;
let orig: Orig | null = null;
let ready = false;
let broken = false;
let db: IDBDatabase | null = null;
let persisted: boolean | null = null;
const mem = new Map<string, string>();
const dirty = new Set<string>(); // نوشته‌شده پیش از آماده‌شدن
let keysCache: string[] | null = null;

/* ------------------------------ گزارش خطا ------------------------------ */
let lastErrAt = 0;
function reportError(msg: string): void {
  const now = Date.now();
  if (now - lastErrAt < 30_000) return;
  lastErrAt = now;
  try { window.dispatchEvent(new CustomEvent(STORAGE_ERROR_EVENT, { detail: msg })); } catch { /* ignore */ }
}

/* ------------------------------ IndexedDB ------------------------------ */
function openDb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('blocked'));
  });
}

function readAll(d: IDBDatabase): Promise<Map<string, string>> {
  return new Promise((res, rej) => {
    const out = new Map<string, string>();
    const rq = d.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    rq.onsuccess = () => {
      const c = rq.result;
      if (c) { if (typeof c.value === 'string') out.set(String(c.key), c.value); c.continue(); } else res(out);
    };
    rq.onerror = () => rej(rq.error);
  });
}

function putBatch(d: IDBDatabase, batch: Map<string, string | null>): Promise<void> {
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    batch.forEach((v, k) => { if (v === null) st.delete(k); else st.put(v, k); });
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error || new Error('aborted'));
  });
}

const pending = new Map<string, string | null>();
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

function enqueue(k: string, v: string | null): void {
  pending.set(k, v);
  if (!timer) timer = setTimeout(() => { timer = null; void flush(); }, 120);
}

async function flush(): Promise<void> {
  if (flushing) { if (!timer) timer = setTimeout(() => { timer = null; void flush(); }, 120); return; }
  if (!pending.size || !db) return;
  flushing = true;
  const batch = new Map(pending);
  pending.clear();
  try {
    await putBatch(db, batch);
  } catch {
    // IndexedDB پر یا مسدود: از این لحظه نوشتن مستقیم روی localStorage (مثل قبل) و تلاش برای نجات این دسته
    broken = true;
    let failed = false;
    batch.forEach((v, k) => {
      try { if (v === null) orig!.rem.call(real, k); else orig!.set.call(real, k, v); } catch { failed = true; }
    });
    reportError(failed
      ? 'ذخیرهٔ برخی داده‌ها در مرورگر ناموفق بود (حافظه پر یا مسدود است). همین حالا از تنظیمات ← پشتیبان‌گیری بگیر.'
      : 'ذخیره‌گاه اصلی مرورگر (IndexedDB) در دسترس نیست؛ داده‌ها موقتاً در حافظهٔ کوچک‌تر ذخیره می‌شوند. یک پشتیبان بگیر.');
  } finally {
    flushing = false;
    if (pending.size && !timer) timer = setTimeout(() => { timer = null; void flush(); }, 0);
  }
}

/* ------------------------- پچ Storage.prototype ------------------------- */
const keyList = (): string[] => {
  if (keysCache) return keysCache;
  const ks = Array.from(mem.keys());
  try {
    const n = orig!.len.call(real);
    for (let i = 0; i < n; i++) {
      const k = orig!.key.call(real, i);
      if (k && isPass(k) && !mem.has(k)) ks.push(k);
    }
  } catch { /* ignore */ }
  keysCache = ks;
  return ks;
};

function install(): void {
  try {
    if (typeof window === 'undefined' || typeof Storage === 'undefined') return;
    real = window.localStorage; // ممکن است در حالت مسدود throw کند
    if (!real) return;
    const P = Storage.prototype as any;
    const lenDesc = Object.getOwnPropertyDescriptor(P, 'length');
    orig = {
      get: P.getItem, set: P.setItem, rem: P.removeItem, clear: P.clear, key: P.key,
      len: () => (lenDesc?.get ? lenDesc.get.call(real) : (real as Storage).length)
    } as Orig;
    const o = orig;
    const mine = (self: any, k: any): boolean => ready && self === real && !isPass(String(k));

    P.getItem = function (k: string) {
      if (!mine(this, k)) return o.get.call(this, k);
      const v = mem.get(String(k));
      return v === undefined ? null : v;
    };
    P.setItem = function (k: string, v: any) {
      const key = String(k);
      if (this === real && !ready && !isPass(key)) dirty.add(key);
      if (!mine(this, key)) return o.set.call(this, key, v);
      const val = String(v);
      if (broken) { o.set.call(this, key, val); mem.set(key, val); return; } // قبلی: ممکن است QuotaExceeded بدهد
      if (!mem.has(key)) keysCache = null;
      mem.set(key, val);
      enqueue(key, val);
      if (val.length <= MIRROR_MAX) { try { o.set.call(this, key, val); } catch { /* فقط آینه است */ } }
      else { try { o.rem.call(this, key); } catch { /* ignore */ } }
    };
    P.removeItem = function (k: string) {
      const key = String(k);
      if (this === real && !ready && !isPass(key)) dirty.add(key);
      if (!mine(this, key)) return o.rem.call(this, key);
      if (mem.delete(key)) keysCache = null;
      enqueue(key, null);
      try { o.rem.call(this, key); } catch { /* ignore */ }
    };
    P.clear = function () {
      if (ready && this === real) { mem.clear(); keysCache = null; pending.clear(); wipeDb(); }
      return o.clear.call(this);
    };
    P.key = function (i: number) {
      if (!(ready && this === real)) return o.key.call(this, i);
      return keyList()[i] ?? null;
    };
    if (lenDesc?.get) {
      Object.defineProperty(P, 'length', {
        configurable: true,
        get() { return ready && this === real ? keyList().length : lenDesc.get!.call(this); }
      });
    }
  } catch { real = null; orig = null; }
}

function wipeDb(): void {
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
  } catch { /* ignore */ }
}

/* -------------------------------- راه‌اندازی -------------------------------- */
let initPromise: Promise<void> | null = null;

/** یک‌بار پیش از رندر اپ await می‌شود (از initStorage). بدون خطا؛ در بدترین حالت همه‌چیز مثل قبل می‌ماند. */
export function initKv(): Promise<void> {
  if (!initPromise) initPromise = doInit();
  return initPromise;
}

async function doInit(): Promise<void> {
  if (!real || !orig || typeof indexedDB === 'undefined') return;
  const o = orig;
  let d: IDBDatabase;
  let stored: Map<string, string>;
  try {
    d = await openDb();
    stored = await readAll(d);
  } catch { return; } // IndexedDB کار نمی‌کند → رفتار قدیمی (مستقیم روی localStorage)

  // ادغام: مقدار localStorage واقعی برنده است (تازه‌ترین نوشتهٔ همزمان؛ مقدارهای بزرگ فقط وقتی آنجا هستند که
  // در یک نشستِ بدون IndexedDB نوشته شده‌اند)
  const toPut = new Map<string, string | null>();
  const realBig: string[] = [];
  try {
    const n = o.len.call(real);
    const realKeys: string[] = [];
    for (let i = 0; i < n; i++) { const k = o.key.call(real, i); if (k && !isPass(k)) realKeys.push(k); }
    for (const k of realKeys) {
      const v = o.get.call(real, k);
      if (v === null) continue;
      if (stored.get(k) !== v) { stored.set(k, v); toPut.set(k, v); }
      if (v.length > MIRROR_MAX) realBig.push(k);
    }
    // حذف‌های پیش از آماده‌شدن (کلید از localStorage واقعی رفته ولی در IndexedDB هست)
    dirty.forEach(k => { if (o.get.call(real, k) === null && stored.has(k)) { stored.delete(k); toPut.set(k, null); } });
  } catch { /* ignore */ }

  if (toPut.size) {
    try { await putBatch(d, toPut); } catch { return; } // انتقال ماندگار نشد → ایمن: رفتار قدیمی
  }
  stored.forEach((v, k) => mem.set(k, v));
  db = d;
  keysCache = null;
  ready = true;
  // آزادکردن سهمیهٔ localStorage: مقدارهای بزرگ فقط در IndexedDB می‌مانند
  realBig.forEach(k => { try { o.rem.call(real, k); } catch { /* ignore */ } });
  mem.forEach((v, k) => { if (v.length > MIRROR_MAX) { try { o.rem.call(real, k); } catch { /* ignore */ } } });
  dirty.clear();

  try { persisted = (await navigator.storage?.persist?.()) ?? null; } catch { persisted = null; }
  try {
    const flushNow = () => { if (timer) { clearTimeout(timer); timer = null; } void flush(); };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow(); });
  } catch { /* ignore */ }
}

install();

/* --------------------------------- گزارش --------------------------------- */
export interface KvReport {
  ready: boolean;
  broken: boolean;
  persisted: boolean | null;
  usage?: number;
  quota?: number;
  /** حجم تقریبی مقدارهای نگه‌داری‌شده در ذخیره‌گاه بزرگ (بایت) */
  kvBytes: number;
  /** حجم تقریبی localStorage واقعی (بایت) */
  lsBytes: number;
  top: { key: string; bytes: number }[];
  clearableBytes: number;
}

export async function kvReport(): Promise<KvReport> {
  let kvBytes = 0;
  const sizes: { key: string; bytes: number }[] = [];
  mem.forEach((v, k) => { const b = (v.length + k.length) * 2; kvBytes += b; sizes.push({ key: k, bytes: b }); });
  let lsBytes = 0;
  try {
    if (real && orig) {
      const n = orig.len.call(real);
      for (let i = 0; i < n; i++) {
        const k = orig.key.call(real, i);
        if (!k) continue;
        const v = orig.get.call(real, k) || '';
        const b = (v.length + k.length) * 2;
        lsBytes += b;
        if (isPass(k)) sizes.push({ key: k, bytes: b });
      }
    }
  } catch { /* ignore */ }
  let usage: number | undefined; let quota: number | undefined;
  try { const e = await navigator.storage?.estimate?.(); usage = e?.usage; quota = e?.quota; } catch { /* ignore */ }
  try { if (navigator.storage?.persisted) persisted = await navigator.storage.persisted(); } catch { /* ignore */ }
  sizes.sort((a, b) => b.bytes - a.bytes);
  const clearableBytes = sizes.filter(s => CLEARABLE_KEYS.includes(s.key)).reduce((a, s) => a + s.bytes, 0);
  return { ready, broken, persisted, usage, quota, kvBytes, lsBytes, top: sizes.slice(0, 6), clearableBytes };
}

/** درخواست «ذخیرهٔ دائمی» از مرورگر (جلوگیری از پاک‌شدن خودکار داده‌ها) */
export async function requestPersistent(): Promise<boolean> {
  try { persisted = (await navigator.storage?.persist?.()) ?? false; } catch { persisted = false; }
  return !!persisted;
}

/** پاک‌کردن کش‌های قابل‌بازسازی (کش هوش مصنوعی، صندوق ارسال بانک ابری). داده‌های شخصی دست نمی‌خورند. */
export function clearRebuildableCaches(): number {
  let freed = 0;
  CLEARABLE_KEYS.forEach(k => {
    try { const v = localStorage.getItem(k); if (v) { freed += (v.length + k.length) * 2; localStorage.removeItem(k); } } catch { /* ignore */ }
  });
  return freed;
}

export const kvIsReady = (): boolean => ready;
