/**
 * Cloud account layer (Firebase Auth + Firestore).
 * LocalStorage stays the primary store; the cloud is an explicit mirror
 * controlled by the user (upload / download in CloudAccountModal).
 * Big arrays are chunked by serialized size (Firestore doc limit = 1 MiB).
 */
import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, signOut, onAuthStateChanged, type User
} from 'firebase/auth';
import {
  getFirestore, doc, getDoc, setDoc, collection, getDocs, writeBatch
} from 'firebase/firestore';
import { AppState, Word, HistItem } from '../types';
import { collectExtras, restoreExtras, VIDEO_LIB } from './extrasStore';
import { VIDEO_SUBS } from './videoSubSync';

const firebaseConfig = {
  apiKey: "AIzaSyCIKs70oQ93JdjZawuM78EPYXb1yLwSaqU",
  authDomain: "wortbuch-ca6e1.firebaseapp.com",
  projectId: "wortbuch-ca6e1",
  storageBucket: "wortbuch-ca6e1.firebasestorage.app",
  messagingSenderId: "343074765360",
  appId: "1:343074765360:web:78d37d3f72de4a4f088bf5"
};

let initialized = false;
function ensureInit() {
  if (!initialized) { initializeApp(firebaseConfig); initialized = true; }
}

/** راه‌اندازیِ یک‌بارهٔ Firebase برای ماژول‌های دیگر (مثل aiBank) — رفتار قبلی دست‌نخورده */
export function ensureFirebase(): void {
  ensureInit();
}

/** Subscribes to auth changes; returns an unsubscribe function. */
export function onCloudUserChanged(cb: (u: User | null) => void): () => void {
  ensureInit();
  return onAuthStateChanged(getAuth(), u => cb(u));
}

function friendly(e: any): string {
  const c = String(e?.code || '');
  if (c.includes('permission-denied')) return 'دسترسی توسط قوانین امنیتی Firestore رد شد: کنسول ← Firestore Database ← تب Regeln ← متن قوانین را کامل بگذار و Veröffentlichen بزن.';
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return 'پنجرهٔ ورود گوگل بسته شد.';
  if (c.includes('unauthorized-domain')) return 'دامنهٔ این سایت در Firebase مجاز نیست (Authentication ← Settings ← Authorized domains).';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-login-credentials')) return 'ایمیل یا رمز عبور درست نیست.';
  if (c.includes('email-already-in-use')) return 'این ایمیل قبلاً ثبت شده؛ «ورود» را بزن.';
  if (c.includes('weak-password')) return 'رمز عبور ضعیف است (حداقل ۶ کاراکتر).';
  if (c.includes('too-many-requests')) return 'تلاش‌های زیاد؛ کمی صبر کن و دوباره امتحان کن.';
  if (c.includes('network')) return 'اینترنت در دسترس نیست.';
  return e?.message || 'خطای نامشخص در اتصال ابری.';
}

export async function signInWithGoogle(): Promise<User> {
  ensureInit();
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(getAuth(), provider);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  ensureInit();
  const cred = await signInWithEmailAndPassword(getAuth(), email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(email: string, password: string): Promise<User> {
  ensureInit();
  const cred = await createUserWithEmailAndPassword(getAuth(), email.trim(), password);
  return cred.user;
}

export async function signOutCloud(): Promise<void> {
  ensureInit();
  await signOut(getAuth());
}

/** Firestore rejects undefined values — strip them recursively (keeps null as ""). */
function sanitize<T>(value: T): T {
  if (value === undefined) return undefined as unknown as T;
  if (value === null) return value;
  if (Array.isArray(value)) return value.map(v => sanitize(v)) as unknown as T;
  if (typeof value === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(value as any)) {
      const clean = sanitize(v);
      if (clean !== undefined) out[k] = clean === null ? '' : clean;
    }
    return out;
  }
  return value;
}

function chunkBySize<T>(items: T[], maxBytes = 550000): T[][] {
  const chunks: T[][] = [];
  let cur: T[] = [];
  let size = 2;
  for (const it of items) {
    const s = JSON.stringify(it).length + 1;
    if (cur.length && size + s > maxBytes) { chunks.push(cur); cur = []; size = 2; }
    cur.push(it); size += s;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

const SYNC_FLAG = (uid: string) => `wort.cloudSyncEnabled.${uid}`;
/** true only after the user has uploaded explicitly at least once from this device. */
export const isSyncEnabled = (uid: string): boolean => {
  try { return localStorage.getItem(SYNC_FLAG(uid)) === '1'; } catch { return false; }
};
export const enableSync = (uid: string): void => {
  try { localStorage.setItem(SYNC_FLAG(uid), '1'); } catch { /* ignore */ }
};

export interface CloudMeta {
  words: number;
  hist: number;
  updatedAt: number;
  /** شناسهٔ دستگاهی که آخرین بار آپلود کرده */
  by?: string;
}

/* ---------- شناسهٔ دستگاه + «سنگ‌قبر»ِ حذف‌ها (تا واژهٔ حذف‌شده با ادغام برنمی‌گردد) ---------- */
export const deviceId = (): string => {
  try {
    let d = localStorage.getItem('wort.deviceId');
    if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('wort.deviceId', d); }
    return d;
  } catch { return 'dev'; }
};
const TOMB_KEY = (uid: string) => `wort.tomb.${uid}`;
const TOMB_TTL = 180 * 864e5;
const TOMB_MAX = 3000;
export function getTombstones(uid: string): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(TOMB_KEY(uid)) || '{}') || {}; } catch { return {}; }
}
function saveTombstones(uid: string, t: Record<string, number>) {
  const now = Date.now();
  let e = Object.entries(t).filter(([, ts]) => now - ts < TOMB_TTL);
  if (e.length > TOMB_MAX) e = e.sort((x, y) => y[1] - x[1]).slice(0, TOMB_MAX);
  try { localStorage.setItem(TOMB_KEY(uid), JSON.stringify(Object.fromEntries(e))); } catch { /* ignore */ }
}
export function addTombstones(uid: string, ids: string[]): void {
  if (!ids.length) return;
  const t = getTombstones(uid); const now = Date.now();
  ids.forEach(id => { t[id] = now; });
  saveTombstones(uid, t);
}
export function mergeTombstones(uid: string, remote: string[]): void {
  if (!remote?.length) return;
  const t = getTombstones(uid); const now = Date.now();
  remote.forEach(id => { if (!(id in t)) t[id] = now; });
  saveTombstones(uid, t);
}

/* ---------- فقط چانک‌های تغییرکرده آپلود می‌شوند ----------
 * قبلاً با هر پاسخ همهٔ چانک‌های واژه‌ها و تاریخچه دوباره نوشته و کل مجموعه‌ها خوانده می‌شد.
 * حالا هش آخرین چانکِ آپلودشده در حافظهٔ همین نشست نگه داشته می‌شود و فقط چانک‌های متفاوت نوشته
 * می‌شوند. هر دانلود از ابر (شروع برنامه، تغییر از دستگاه دیگر) این حافظه را خالی می‌کند تا
 * آپلود بعدی کامل و امن باشد. */
const uploadedChunkHash = new Map<string, string>();
const uploadedChunkCount = new Map<string, number>();
export const chunkHash = (json: string): string => {
  let h = 5381;
  for (let i = 0; i < json.length; i++) h = (Math.imul(h, 33) ^ json.charCodeAt(i)) | 0;
  return `${json.length}:${h}`;
};
export function resetUploadCache(uid?: string): void {
  if (!uid) { uploadedChunkHash.clear(); uploadedChunkCount.clear(); return; }
  for (const k of Array.from(uploadedChunkHash.keys())) if (k.startsWith(uid + '|')) uploadedChunkHash.delete(k);
  for (const k of Array.from(uploadedChunkCount.keys())) if (k.startsWith(uid + '|')) uploadedChunkCount.delete(k);
}


/* ---------- فهرست‌های جانبی (تمرین‌های ذخیره‌شده، دفتر خطا، تاریخچهٔ آزمون، Komposita، …) ----------
 * تغییر ج: قبلاً فقط واژه‌ها/تاریخچه/تنظیمات به ابر می‌رفت. حالا زیرمجموعهٔ users/{uid}/extras هم هست.
 * شکست در این بخش هرگز همگام‌سازی واژه‌ها را خراب نمی‌کند (فقط یک‌بار در هر نشست پیام می‌دهد).
 * قوانین Firestore باید users/{uid}/extras را هم برای خود کاربر مجاز کنند. */
const MAX_EXTRA_ITEM = 900_000;
let extrasWarned = false;
const warnExtras = (e: any) => {
  if (extrasWarned) return; extrasWarned = true;
  try {
    const perm = String(e?.code || '').includes('permission');
    window.dispatchEvent(new CustomEvent('wb-storage-error', { detail: perm
      ? 'همگام‌سازی تمرین‌های ذخیره‌شده با ابر مجاز نیست: در Firebase ← Firestore ← Regeln مسیر users/{uid}/extras را هم مجاز کن (مثل words).'
      : 'همگام‌سازی تمرین‌های ذخیره‌شده با ابر ناموفق بود؛ بعداً دوباره تلاش می‌شود.' }));
  } catch { /* ignore */ }
};

async function uploadExtras(user: User, force: boolean): Promise<void> {
  try {
    const db = getFirestore();
    const ex = collectExtras();
    const plan: { key: string; items: any[] }[] = [];
    for (const key of Object.keys(ex)) {
      const items = (sanitize(ex[key]) as any[]).filter(i => JSON.stringify(i).length < MAX_EXTRA_ITEM);
      chunkBySize(items).forEach(items => plan.push({ key, items }));
    }
    let batch = writeBatch(db); let ops = 0;
    const add = async (fn: (b: ReturnType<typeof writeBatch>) => void) => {
      fn(batch); ops++;
      if (ops >= 400) { await batch.commit(); batch = writeBatch(db); ops = 0; }
    };
    const fresh = new Map<string, string>();
    for (let i = 0; i < plan.length; i++) {
      const ck = `${user.uid}|extras|e${i}`;
      const h = chunkHash(JSON.stringify(plan[i]));
      if (!force && uploadedChunkHash.get(ck) === h) continue;
      fresh.set(ck, h);
      await add(b => b.set(doc(db, 'users', user.uid, 'extras', `e${i}`), { i, key: plan[i].key, items: plan[i].items }));
    }
    const cnt = `${user.uid}|extras`;
    const known = uploadedChunkCount.get(cnt);
    if (force || known === undefined || plan.length < known) {
      const keep = new Set(plan.map((_, i) => `e${i}`));
      const snap = await getDocs(collection(db, 'users', user.uid, 'extras'));
      for (const d of snap.docs) if (!keep.has(d.id)) await add(b => b.delete(d.ref));
    }
    if (ops > 0) await batch.commit();
    uploadedChunkCount.set(cnt, plan.length);
    fresh.forEach((h, k) => uploadedChunkHash.set(k, h));
  } catch (e) { warnExtras(e); }
}

/** فهرست‌های جانبی ابر (کلید → آیتم‌ها). خطا → خالی؛ هرگز همگام‌سازی اصلی را نمی‌شکند. */
export async function fetchCloudExtras(user: User): Promise<Record<string, any[]>> {
  const out: Record<string, any[]> = {};
  try {
    ensureInit();
    const snap = await getDocs(collection(getFirestore(), 'users', user.uid, 'extras'));
    const parts: { i: number; key: string; items: any[] }[] = [];
    snap.forEach(d => { const v: any = d.data(); if (v?.key && Array.isArray(v.items)) parts.push({ i: +v.i || 0, key: String(v.key), items: v.items }); });
    parts.sort((a, b) => a.i - b.i);
    parts.forEach(p => { (out[p.key] = out[p.key] || []).push(...p.items); });
  } catch (e) { warnExtras(e); }
  return out;
}

/**
 * Writes the local state to the cloud mirror — SAFELY:
 *  1) new chunks are written first (old data is never deleted before new data exists),
 *  2) only stale chunk docs are removed afterwards, 3) meta is written last.
 *  Shrink guard: if this device holds far fewer words than the cloud (and the
 *  difference is not explained by recorded deletions) the upload is refused,
 *  so a fresh/empty device can never overwrite a big cloud library.
 */
export async function uploadStateToCloud(user: User, state: AppState, opts: { force?: boolean } = {}): Promise<void> {
  ensureInit();
  const db = getFirestore();
  const metaRef = doc(db, 'users', user.uid, 'meta', 'main');
  const tomb = Object.keys(getTombstones(user.uid));

  if (!opts.force) {
    const ms = await getDoc(metaRef);
    if (ms.exists()) {
      // دستگاه دیگری آخرین بار نوشته: ویدیوهایش پیش از بازنویسی ادغام شوند و همه‌چیز از نو نوشته شود
      if ((ms.data() as any).by !== deviceId()) {
        resetUploadCache(user.uid);
        const x = await fetchCloudExtras(user);
        restoreExtras({ [VIDEO_LIB]: x[VIDEO_LIB], [VIDEO_SUBS]: x[VIDEO_SUBS] });
      }
      const cw = +(ms.data() as any).words || 0;
      const drop = cw - state.words.length;
      if (drop > 3 && state.words.length < cw * 0.7 && drop > tomb.length) {
        throw { friendly: `محافظ داده: ابر ${cw} واژه دارد ولی این دستگاه فقط ${state.words.length} واژه. برای جلوگیری از پاک‌شدن، آپلود انجام نشد. ابتدا «دریافت از ابر» را بزن.` };
      }
    }
  }

  let batch = writeBatch(db);
  let ops = 0;
  const add = async (fn: (b: ReturnType<typeof writeBatch>) => void) => {
    fn(batch); ops++;
    if (ops >= 400) { await batch.commit(); batch = writeBatch(db); ops = 0; }
  };
  const flush = async () => { if (ops > 0) { await batch.commit(); batch = writeBatch(db); ops = 0; } };

  const plan: Record<'words' | 'hist', any[][]> = {
    words: chunkBySize(sanitize(state.words)),
    hist: chunkBySize(sanitize(state.hist)),
  };
  const fresh = new Map<string, string>(); // هشِ چانک‌هایی که در این آپلود نوشته می‌شوند
  for (const col of ['words', 'hist'] as const) {
    for (let i = 0; i < plan[col].length; i++) {
      const items = plan[col][i];
      const ck = `${user.uid}|${col}|c${i}`;
      const h = chunkHash(JSON.stringify(items));
      if (!opts.force && uploadedChunkHash.get(ck) === h) continue; // بدون تغییر نسبت به آخرین آپلود
      fresh.set(ck, h);
      await add(b => b.set(doc(db, 'users', user.uid, col, `c${i}`), { i, items }));
    }
  }
  await flush();

  // remove only stale chunks (e.g. library shrank). اگر تعداد چانک‌ها کم نشده و ابر را در این نشست
  // دانلود نکرده‌ایم/خالی نکرده‌ایم، خواندن کل مجموعه لازم نیست.
  for (const col of ['words', 'hist'] as const) {
    const ckCount = `${user.uid}|${col}`;
    const known = uploadedChunkCount.get(ckCount);
    if (!opts.force && known !== undefined && plan[col].length >= known) { uploadedChunkCount.set(ckCount, plan[col].length); continue; }
    const keep = new Set(plan[col].map((_, i) => `c${i}`));
    const snap = await getDocs(collection(db, 'users', user.uid, col));
    for (const d of snap.docs) if (!keep.has(d.id)) await add(b => b.delete(d.ref));
    uploadedChunkCount.set(ckCount, plan[col].length);
  }
  await flush();
  fresh.forEach((h, k) => uploadedChunkHash.set(k, h)); // فقط بعد از موفقیت کامل

  await uploadExtras(user, !!opts.force);

  try { window.dispatchEvent(new CustomEvent('wort-cloud-synced')); } catch { /* ignore */ }
  await setDoc(metaRef, sanitize({
    v: state.v, sv: state.sv, set: state.set, daily: state.daily,
    words: state.words.length, hist: state.hist.length, updatedAt: Date.now(),
    by: deviceId(), del: tomb.slice(0, TOMB_MAX)
  }));
}

/** Quick emptiness check of the cloud mirror (without pulling all chunks). */
export async function isCloudEmpty(user: User): Promise<boolean> {
  ensureInit();
  const snap = await getDoc(doc(getFirestore(), 'users', user.uid, 'meta', 'main'));
  return !snap.exists();
}

/** Metadata of the cloud mirror (null = cloud is empty). */
export async function fetchCloudMeta(user: User): Promise<CloudMeta | null> {
  ensureInit();
  const snap = await getDoc(doc(getFirestore(), 'users', user.uid, 'meta', 'main'));
  if (!snap.exists()) return null;
  const d = snap.data() as any;
  return { words: +d.words || 0, hist: +d.hist || 0, updatedAt: +d.updatedAt || 0, by: d.by || '' };
}

export interface CloudBundle { state: AppState; del: string[]; updatedAt: number; by: string; extras?: Record<string, any[]>; }

/** Downloads + validates the cloud mirror (null = empty). Throws if the read looks incomplete. */
export async function downloadCloudBundle(user: User): Promise<CloudBundle | null> {
  ensureInit();
  const db = getFirestore();
  const metaSnap = await getDoc(doc(db, 'users', user.uid, 'meta', 'main'));
  if (!metaSnap.exists()) return null;
  const meta = metaSnap.data() as any;

  const collect = async (col: string): Promise<any[]> => {
    const snap = await getDocs(collection(db, 'users', user.uid, col));
    const parts: { i: number; items: any[] }[] = [];
    snap.forEach(d => { const v = d.data(); parts.push({ i: +v.i || 0, items: Array.isArray(v.items) ? v.items : [] }); });
    parts.sort((a, b) => a.i - b.i);
    return parts.flatMap(p => p.items);
  };

  resetUploadCache(user.uid); // ابر تازه دیده شد؛ آپلود بعدی کامل و امن انجام شود
  const words = (await collect('words')) as Word[];
  const hist = (await collect('hist')) as HistItem[];
  if (words.length < (+meta.words || 0)) throw { friendly: 'دریافت از ابر ناقص بود؛ دوباره تلاش می‌شود.' };
  const extras = await fetchCloudExtras(user);
  return {
    state: {
      v: meta.v || 1, sv: meta.sv || 1,
      words, hist,
      set: meta.set || {}, daily: meta.daily || { d: '', n: 0, r: 0 }
    } as AppState,
    del: Array.isArray(meta.del) ? meta.del : [],
    updatedAt: +meta.updatedAt || 0,
    by: meta.by || '',
    extras
  };
}

/** Downloads the cloud mirror and reassembles the AppState (null = empty). */
export async function downloadStateFromCloud(user: User): Promise<AppState | null> {
  const b = await downloadCloudBundle(user);
  return b ? b.state : null;
}
