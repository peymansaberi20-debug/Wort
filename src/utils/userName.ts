/**
 * نام کاربر + «سلام معلم» — لایهٔ سراسری.
 *  - نام در تنظیمات (AppState.set.userName) ذخیره می‌شود و با همگام‌سازی ابری روی همهٔ دستگاه‌های یک حساب یکسان می‌شود.
 *  - App هر بار که نام عوض شد setUserName را صدا می‌زند؛ همهٔ چت‌های معلم فقط از greetFirst استفاده می‌کنند.
 */
const LS_KEY = 'wort.userName';
let current = '';
try { current = (localStorage.getItem(LS_KEY) || '').trim(); } catch { /* ignore */ }

export const getUserName = (): string => current;

export const setUserName = (name: string | undefined | null): void => {
  const n = (name || '').trim();
  if (n === current) return;
  current = n;
  try { if (n) localStorage.setItem(LS_KEY, n); else localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
};

/**
 * سلام با اسم، فقط در «اولین پاسخ معلم» هر چت جدید.
 * @param answer  پاسخ معلم
 * @param history پیام‌های قبلی همین چت (قبل از پرسش فعلی)؛ اگر هیچ پاسخ معلمی در آن نیست، این اولین پیام است.
 * سلام سمت کلاینت اضافه می‌شود (نه داخل پرامپت) تا پاسخ‌های اشتراکیِ کش‌شده آلوده نشوند.
 */
export const greetFirst = (answer: string, history: ReadonlyArray<{ role: string }> = []): string => {
  const name = getUserName();
  const out = String(answer ?? '');
  if (!name || !out.trim()) return out;
  if (history.some(m => m.role === 'ai' || m.role === 'assistant' || m.role === 'teacher')) return out;
  return `${name}، ${out}`;
};
