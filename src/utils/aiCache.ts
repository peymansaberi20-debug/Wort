/**
 * aiCache.ts — حافظهٔ مشترکِ توضیح‌های تکراریِ معلم
 *
 * اولین کاربری که یک توضیح/تعریف/ترجمه را می‌خواهد، هوش مصنوعی آن را می‌سازد؛ نتیجه روی
 * دستگاه و در بانک مشترک (Firestore `ai_bank`) ذخیره می‌شود. دفعه‌های بعد هر کاربری،
 * بدون تماس با هوش مصنوعی و بدون نیاز به کلید، همان را می‌گیرد.
 *
 * ترتیب جستجو: حافظه → localStorage → ابر → (در نبود) هوش مصنوعی در محلِ فراخوانی.
 */
import { doc, getDoc, getFirestore } from 'firebase/firestore';
import { ensureFirebase } from './cloud';
import { AI_BANK_COL, aiBankDocId, pushAiBank } from './aiBank';

const SKILL = 'xpl';
const LS_KEY = 'wb_xpl_cache_v1';
const LS_MAX = 600;
const CLOUD_TIMEOUT_MS = 3500;
/** با تغییر اساسیِ پرامپت‌ها این عدد را بالا ببر تا توضیح‌ها از نو ساخته شوند */
const VERSION = 1;

const mem = new Map<string, unknown>();

/** هش کوتاه و پایدار (FNV-1a دوبل) — حروف بزرگ/کوچک حفظ می‌شود (Essen ≠ essen) */
function hash(s: string): string {
  let a = 0x811c9dc5, b = 0x1000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

const keyOf = (kind: string, parts: unknown[]): string => {
  const norm = parts.map(p => String(p ?? '').normalize('NFC').replace(/\s+/g, ' ').trim());
  return `${kind}_${hash(JSON.stringify([VERSION, kind, ...norm]))}`;
};

const loadLocal = (): Record<string, unknown> => {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch { return {}; }
};

function saveLocal(key: string, value: unknown): void {
  try {
    const all = loadLocal();
    all[key] = value;
    let keys = Object.keys(all);
    if (keys.length > LS_MAX) keys.slice(0, keys.length - LS_MAX).forEach(k => { delete all[k]; });
    try { localStorage.setItem(LS_KEY, JSON.stringify(all)); }
    catch {
      // حافظهٔ مرورگر پر است → نیمهٔ قدیمی‌تر کنار گذاشته می‌شود (نسخهٔ ابری باقی است)
      keys = Object.keys(all);
      keys.slice(0, Math.ceil(keys.length / 2)).forEach(k => { delete all[k]; });
      localStorage.setItem(LS_KEY, JSON.stringify(all));
    }
  } catch { /* ignore */ }
}

/** توضیح ذخیره‌شده را برمی‌گرداند یا null — هیچ‌وقت throw نمی‌کند */
export async function getExplain<T = string>(kind: string, parts: unknown[]): Promise<T | null> {
  const key = keyOf(kind, parts);
  if (mem.has(key)) return mem.get(key) as T;
  const local = loadLocal()[key];
  if (local !== undefined) { mem.set(key, local); return local as T; }
  try {
    ensureFirebase();
    const snap = await Promise.race([
      getDoc(doc(getFirestore(), AI_BANK_COL, aiBankDocId(SKILL, key))),
      new Promise<null>(resolve => setTimeout(() => resolve(null), CLOUD_TIMEOUT_MS))
    ]);
    const raw = snap && snap.exists() ? (snap.data() as any)?.data?.j : null;
    if (typeof raw !== 'string') return null;
    const value = JSON.parse(raw) as T;
    mem.set(key, value);
    saveLocal(key, value);
    return value;
  } catch {
    return null; // آفلاین / قوانین / خطا → مسیر عادی هوش مصنوعی
  }
}

/** ذخیرهٔ پاسخ موفق (محلی + ابر). پاسخ خالی ذخیره نمی‌شود. */
export function saveExplain(kind: string, parts: unknown[], value: unknown): void {
  if (value === null || value === undefined || value === '') return;
  const key = keyOf(kind, parts);
  mem.set(key, value);
  saveLocal(key, value);
  pushAiBank(SKILL, key, { j: JSON.stringify(value), ts: Date.now() }, { kind });
}
