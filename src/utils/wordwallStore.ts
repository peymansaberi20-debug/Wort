import { collection, getDocs, getFirestore, query, where } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { deviceId, ensureFirebase } from './cloud';
import { AI_BANK_COL, flushAiBankOutbox, pushAiBank } from './aiBank';
import { KASUS_CAT_LABEL } from '../data/kasusData';
/** ذخیرهٔ مشترک «بازی و گرامر» (Wordwall) — تنها منبع داده؛ تب اصلی و نمایش‌های دسته‌های گرامر هر دو از همین‌جا می‌خوانند. */
export const WW_KEY = 'wb_wordwall';
export const WW_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const WW_ALL = 'all'; // تمرین‌هایی که با «کلیهٔ سطوح» ذخیره شده‌اند
/** [نام موضوع، اسلاگ، سطوح] */
export const WW_TOPICS: [string, string, string[]][] = [
  ['Artikel', 'artikel', ['A1', 'A2']], ['Verben konjugieren', 'verben-konjugieren', ['A1']],
  ['Akkusativ', 'akkusativ', ['A1', 'A2']], ['Dativ', 'dativ', ['A2', 'B1']], ['Perfekt', 'perfekt', ['A2', 'B1']],
  ['Nebensätze', 'nebensätze', ['A2', 'B1']], ['Adjektivdeklination', 'adjektivdeklination', ['A2', 'B1', 'B2']],
  ['Präpositionen', 'präpositionen', ['A2', 'B1', 'B2']], ['Verben mit Präpositionen', 'verben-mit-präpositionen', ['B1', 'B2']],
  ['Relativsätze', 'relativsätze', ['B1', 'B2']], ['Passiv', 'passiv', ['B1', 'B2', 'C1']],
  ['Konjunktiv II', 'konjunktiv-2', ['B1', 'B2']], ['Konnektoren', 'konnektoren', ['B1', 'B2', 'C1']],
  ['Nomen-Verb-Verbindungen', 'nomen-verb-verbindungen', ['B2', 'C1']], ['Konjunktiv I', 'konjunktiv-1', ['C1']],
  ['Nominalisierung', 'nominalisierung', ['B2', 'C1']],
];
/** موضوع‌های «بازی و گرامر» که در هر دستهٔ گرامر نشان داده می‌شوند (کلید = برچسب دسته در GRAMMATIK_CATS) */
export const WW_CAT_TOPICS: Record<string, string[]> = {
  'فعل و زمان‌ها': ['Verben konjugieren', 'Perfekt'],
  [KASUS_CAT_LABEL]: ['Artikel', 'Akkusativ', 'Dativ'],
  'صفت (Adjektive)': ['Adjektivdeklination'],
  'حروف اضافه': ['Präpositionen', 'Verben mit Präpositionen'],
  'حروف ربط و جمله‌سازی': ['Nebensätze', 'Relativsätze', 'Konnektoren'],
  'B2 Spezifisch': ['Passiv', 'Konjunktiv II', 'Konjunktiv I', 'Nomen-Verb-Verbindungen', 'Nominalisierung'],
};

/** id/owner/dev: شناسهٔ سند ابری و ایجادکننده */
export interface WwSaved { src: string; title: string; id?: string; owner?: string; dev?: string }
export type WwData = Record<string, WwSaved[]>;

// ذخیره در IndexedDB: وقتی localStorage برنامه پر است هم کار می‌کند
const idb = <T,>(mode: IDBTransactionMode, run: (st: IDBObjectStore) => IDBRequest): Promise<T> => new Promise((ok, fail) => {
  const open = indexedDB.open(WW_KEY, 1);
  open.onupgradeneeded = () => open.result.createObjectStore('kv');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const tx = db.transaction('kv', mode);
    const req = run(tx.objectStore('kv'));
    tx.oncomplete = () => { db.close(); ok(req.result as T); };
    tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); };
  };
});
export const wwDbGet = <T,>(k: string) => idb<T | undefined>('readonly', st => st.get(k));
export const wwDbSet = (k: string, v: unknown) => idb('readwrite', st => st.put(v, k));

const EVT = 'wb-wordwall-changed';
/** بعد از هر تغییر در تمرین‌های ذخیره‌شده صدا زده می‌شود تا نمایش‌های دیگر خودکار تازه شوند */
export const wwNotify = () => { try { window.dispatchEvent(new Event(EVT)); } catch { /* ignore */ } };
export const wwSubscribe = (fn: () => void) => { window.addEventListener(EVT, fn); return () => window.removeEventListener(EVT, fn); };
// ───────── فضای ابری مشترک (Firestore `ai_bank`، skill = wwg) ─────────
const SKILL = 'wwg';
interface Rec { id: string; key: string; src: string; title: string; owner: string; dev: string; deleted?: boolean; ts: number }

const uid = (): string => { try { ensureFirebase(); return getAuth().currentUser?.uid || ''; } catch { return ''; } };
/** فقط ایجادکننده (همین حساب یا همین دستگاه) اجازهٔ حذف/انتقال دارد */
export const wwIsMine = (x: WwSaved): boolean => !x.owner || x.dev === deviceId() || (!!uid() && x.owner === uid());

const hash = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
const push = (r: Rec) => pushAiBank(SKILL, r.id, r, { kind: 'wordwall', title: r.title });
const toRec = (key: string, x: WwSaved, extra: Partial<Rec> = {}): Rec =>
  ({ id: x.id!, key, src: x.src, title: x.title, owner: x.owner!, dev: x.dev!, ts: Date.now(), ...extra });

const readLocal = async (): Promise<WwData> => {
  let data = await wwDbGet<WwData>('saved');
  // انتقال ذخیرهٔ خیلی قدیمی از localStorage
  const old = (() => { try { return localStorage.getItem(WW_KEY); } catch { return null; } })();
  if (!data && old) { data = JSON.parse(old) as WwData; await wwDbSet('saved', data); }
  if (old) localStorage.removeItem(WW_KEY);
  return data || {};
};

// همهٔ تغییرها پشت سر هم اجرا می‌شوند تا همگام‌سازی، تغییر تازه را بازنویسی نکند
let chain: Promise<unknown> = Promise.resolve();
const queue = <T,>(job: () => Promise<T>): Promise<T> => { const p = chain.then(job, job); chain = p.catch(() => undefined); return p; };
const commit = async (data: WwData) => { await wwDbSet('saved', data); wwNotify(); };

export const wwAdd = (key: string, src: string, title: string) => queue(async () => {
  const data = await readLocal();
  const list = data[key] || [];
  if (list.some(x => x.src === src)) return;
  let id = hash(`${src}|${key}`);
  if (Object.values(data).some(l => l.some(x => x.id === id))) id += Date.now().toString(36);
  const item: WwSaved = { src, title: title || `تمرین ${list.length + 1}`, id, owner: uid() || deviceId(), dev: deviceId() };
  await commit({ ...data, [key]: [...list, item] });
  push(toRec(key, item));
});

export const wwRemove = (key: string, src: string) => queue(async () => {
  const data = await readLocal();
  const x = (data[key] || []).find(y => y.src === src);
  if (!x || !wwIsMine(x)) return;
  await commit({ ...data, [key]: data[key].filter(y => y !== x) });
  if (x.id) push(toRec(key, x, { deleted: true }));
});

/** انتقال (برش) تمرین‌ها به موضوع دیگر؛ سطح هر تمرین حفظ می‌شود */
export const wwMove = (picks: { key: string; src: string }[], topic: string) => queue(async () => {
  const data: WwData = { ...(await readLocal()) };
  const changed: Rec[] = [];
  for (const { key, src } of picks) {
    const x = (data[key] || []).find(y => y.src === src);
    const to = `${key.split('|')[0]}|${topic}`;
    if (!x || !wwIsMine(x) || to === key) continue;
    data[key] = data[key].filter(y => y !== x);
    if ((data[to] || []).some(y => y.src === src)) { if (x.id) changed.push(toRec(key, x, { deleted: true })); continue; }
    data[to] = [...(data[to] || []), x];
    if (x.id) changed.push(toRec(to, x));
  }
  await commit(data);
  changed.forEach(push);
});

const sync = () => queue(async () => {
  ensureFirebase();
  await flushAiBankOutbox();
  const snap = await getDocs(query(collection(getFirestore(), AI_BANK_COL), where('skill', '==', SKILL)));
  if (snap.metadata.fromCache) return;
  const cloud = new Map<string, Rec>();
  snap.forEach(d => { const r = (d.data() as any)?.data as Rec; if (r?.id && r.key && r.src) cloud.set(r.id, r); });
  const local = await readLocal();
  const next: WwData = {};
  const seen = new Set<string>();
  const add = (key: string, x: WwSaved) => {
    if (seen.has(`${key}|${x.src}`)) return;
    seen.add(`${key}|${x.src}`);
    (next[key] ||= []).push(x);
  };
  Array.from(cloud.values()).sort((a, b) => a.ts - b.ts).forEach(r => {
    if (!r.deleted) add(r.key, { src: r.src, title: r.title, id: r.id, owner: r.owner, dev: r.dev });
  });
  // تمرین‌های محلی که هنوز در ابر نیستند (از جمله ذخیره‌های قبلی همین دستگاه) آپلود می‌شوند
  for (const [key, items] of Object.entries(local)) for (const x of items) {
    if (x.id && cloud.has(x.id)) continue;
    if (seen.has(`${key}|${x.src}`)) continue;
    const item = x.id ? x : { ...x, id: hash(`${x.src}|${key}`), owner: uid() || deviceId(), dev: deviceId() };
    if (item.id && cloud.has(item.id) && !x.id) continue; // قبلاً حذف یا منتقل شده
    add(key, item);
    if (wwIsMine(item)) push(toRec(key, item));
  }
  if (JSON.stringify(next) !== JSON.stringify(local)) await commit(next);
});

let lastSync = 0;
export const wwLoad = async (): Promise<WwData> => {
  if (Date.now() - lastSync > 30000) { lastSync = Date.now(); void sync().catch(() => { lastSync = 0; }); }
  return readLocal();
};
