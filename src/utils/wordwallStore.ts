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

export interface WwSaved { src: string; title: string }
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
export const wwLoad = async (): Promise<WwData> => (await wwDbGet<WwData>('saved')) || {};
