/** گرفتن زیرنویس آمادهٔ یوتیوب (Supadata، حالت native = بدون هوش مصنوعی) + لینک DownSub */
import { markSubs } from './videoSubSync';

const KEY = 'shadow_supadata_key';
const CACHE = 'shadow_subs_';
const API = 'https://api.supadata.ai/v1/transcript';

export const getSubKey = (): string => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
export const setSubKey = (v: string) => { try { v ? localStorage.setItem(KEY, v.trim()) : localStorage.removeItem(KEY); } catch { /* ignore */ } };

export const downsubUrl = (id: string) =>
  `https://downsub.com/?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;

type Cue = { text: string; offset: number; duration: number };
export type Subs = { srt: string; lang: string };

const stamp = (ms: number) => new Date(Math.max(0, ms)).toISOString().slice(11, 23).replace('.', ',');

export const toSrt = (cues: Cue[]) => cues
  .map(c => ({ ...c, text: (c.text || '').replace(/\s+/g, ' ').trim() }))
  .filter(c => c.text && !/^\[.*\]$/.test(c.text))
  .map((c, i, a) => {
    // زیرنویس خودکار هم‌پوشانی دارد؛ پایان هر خط از شروع خط بعد جلو نمی‌زند
    const end = Math.min(c.offset + c.duration, a[i + 1]?.offset ?? Infinity);
    return `${i + 1}\n${stamp(c.offset)} --> ${stamp(end)}\n${c.text}\n`;
  }).join('\n');

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

async function call(url: string, key: string): Promise<{ status: number; data: any }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 30000);
  try {
    const res = await fetch(url, { headers: { 'x-api-key': key }, signal: ctl.signal });
    if (res.status === 401 || res.status === 403) throw new Error('کلید Supadata نامعتبر است.');
    if (res.status === 429 || res.status === 402) throw new Error('سهمیهٔ Supadata تمام شده است.');
    if (res.status === 206) throw new Error('این ویدیو زیرنویس آماده ندارد.');
    if (!res.ok) throw new Error(`خطای سرویس زیرنویس (کد ${res.status}).`);
    return { status: res.status, data: await res.json() };
  } catch (e: any) {
    if (e?.name === 'AbortError' || e instanceof TypeError) throw new Error('اتصال به سرویس زیرنویس برقرار نشد؛ از دکمهٔ DownSub استفاده کن.');
    throw e;
  } finally { clearTimeout(t); }
}

/** زیرنویس آلمانیِ ذخیره‌شدهٔ ویدیو (بدون درخواست تازه و بدون کم‌شدن سهمیه) */
export const cachedSubs = (id: string): Subs | null => { try { return JSON.parse(localStorage.getItem(CACHE + id) || 'null'); } catch { return null; } };
/** زیرنویس زمان‌داری که کاربر خودش وارد کرده */
export const keepSubs = (id: string, segs: { start: number; end: number; de: string }[]) => {
  const srt = toSrt(segs.map(s => ({ text: s.de, offset: s.start * 1000, duration: (s.end - s.start) * 1000 })));
  const raw = JSON.stringify({ srt, lang: 'de' });
  try { localStorage.setItem(CACHE + id, raw); } catch { /* حافظه پر */ }
  markSubs(id, raw);
};
export const dropSubs = (id: string) => { try { localStorage.removeItem(CACHE + id); localStorage.removeItem('shadow_ai_parts_' + id); } catch { /* ignore */ } markSubs(id, null); };

export async function fetchSubs(id: string, want = 'de', force = false): Promise<Subs> {
  // هر ویدیو فقط یک بار از سهمیه کم می‌کند
  try { const c = !force && localStorage.getItem(CACHE + id + (want === 'de' ? '' : `_${want}`)); if (c) return JSON.parse(c); } catch { /* ignore */ }
  const key = getSubKey();
  const request = async (lang: string) => {
    const q = new URLSearchParams({ url: `https://www.youtube.com/watch?v=${id}`, lang, mode: 'native' });
    let { status, data } = await call(`${API}?${q}`, key);
    if (status === 202) {
      const job = data.jobId;
      for (let i = 0; i < 40; i++) {
        await wait(2000);
        ({ data } = await call(`${API}/${job}`, key));
        if (data.status === 'completed' || data.status === 'failed') break;
      }
    }
    return data;
  };
  let data = await request(want);
  const langs: string[] = Array.isArray(data?.availableLangs) ? data.availableLangs : [];
  // Supadata به‌جای زبانِ نبوده، اولین زبان موجود را می‌دهد؛ شاید با کد دیگری هست (de-DE, de-AT)
  if (!String(data?.lang || '').startsWith(want)) {
    const other = langs.find(l => l.startsWith(want) && l !== want);
    if (other) data = await request(other);
  }
  if (!Array.isArray(data?.content)) throw new Error('زیرنویسی دریافت نشد.');
  const out: Subs = { srt: toSrt(data.content), lang: data.lang || '' };
  if (!out.srt) throw new Error('زیرنویس خالی بود.');
  // زیرنویس زبان دیگر هرگز به‌جای آلمانی وارد نشود
  if (want === 'de' && out.lang && !out.lang.startsWith('de')) {
    throw new Error(`این ویدیو زیرنویس آلمانی آماده ندارد (موجود: ${langs.join('، ') || out.lang}).`);
  }
  if (out.lang.startsWith(want)) { try { localStorage.setItem(CACHE + id + (want === 'de' ? '' : `_${want}`), JSON.stringify(out)); } catch { /* ignore */ } }
  return out;
}
