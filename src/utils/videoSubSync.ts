/** همگام‌سازی زیرنویس‌های ویدیو: کنار کش shadow_subs_* یک فهرست زمان‌دار (جزو EXTRA_KEYS) نگه داشته می‌شود */
export const VIDEO_SUBS = 'wb_video_subs_v1';
const CACHE = 'shadow_subs_';

interface Entry { id: string; updatedAt: number; del?: boolean; raw?: string }

const read = (): Entry[] => { try { const a = JSON.parse(localStorage.getItem(VIDEO_SUBS) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* حافظه پر */ } };

/** ثبت افزودن/تعویض (raw) یا حذف (null) */
export function markSubs(id: string, raw: string | null): void {
  const e: Entry = raw === null ? { id, updatedAt: Date.now(), del: true } : { id, updatedAt: Date.now(), raw };
  write(VIDEO_SUBS, JSON.stringify([e, ...read().filter(x => x.id !== id)]));
  try { window.dispatchEvent(new CustomEvent('wb-extras-changed')); } catch { /* ignore */ }
}

/** زیرنویس‌هایی که فقط در کش این دستگاه‌اند وارد فهرست می‌شوند */
export function captureSubs(): void {
  const map = new Map(read().map(e => [e.id, e]));
  let changed = false;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) || '';
    // شناسهٔ یوتیوب ۱۱ نویسه است؛ کلیدهای ترجمه (پسوند زبان) بلندترند
    if (!k.startsWith(CACHE) || k.length !== CACHE.length + 11) continue;
    const id = k.slice(CACHE.length), old = map.get(id);
    if (old && !old.del) continue;
    map.set(id, { id, updatedAt: old ? Date.now() : 1, raw: localStorage.getItem(k) || '' });
    changed = true;
  }
  if (changed) write(VIDEO_SUBS, JSON.stringify([...map.values()]));
}

/** فهرست ادغام‌شده را روی کش اعمال می‌کند */
export function applySubs(): void {
  for (const e of read()) {
    if (e.del) localStorage.removeItem(CACHE + e.id);
    else if (e.raw && localStorage.getItem(CACHE + e.id) !== e.raw) write(CACHE + e.id, e.raw);
  }
}
