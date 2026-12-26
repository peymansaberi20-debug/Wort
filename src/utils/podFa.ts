/**
 * ترجمهٔ فارسی متن پادکست: هر جمله جدا ذخیره می‌شود (localStorage → پشتش IndexedDB، kvStore).
 * «کل متن» در پس‌زمینه و دسته‌دسته از بالا ترجمه می‌شود تا درخواست‌ها کوتاه بمانند و گیر نکنند.
 */
import { useEffect, useState } from 'react';
import { generateText, unwrapChatText } from './aiProvider';
import { translateLines } from './faTranslate';
import { faKey } from './genderHomonyms';

const KEY = 'wb_pod_fa_v1';
const MAX_ITEMS = 6000;
const CHUNK_CHARS = 1200; // خروجیِ کوتاه؛ داخل سقف حالت lean می‌ماند
const CHUNK_LINES = 10;
const GAP_MS = 2500;      // فاصلهٔ دسته‌ها تا به سقف دقیقه‌ای نخوریم
const WAIT_429_MS = 30000;

const hash = (s: string) => {
  let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; }
  return `${a.toString(36)}.${b.toString(36)}.${s.length}`;
};

let map: Map<string, string> | null = null;
const store = () => {
  if (!map) {
    try { map = new Map(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { map = new Map(); }
  }
  return map;
};

const listeners = new Set<() => void>();
const emit = () => listeners.forEach(f => f());

export const getFa = (de: string): string => store().get(hash(faKey(de.trim()))) || '';

const saveMany = (pairs: [string, string][]) => {
  if (!pairs.length) return;
  const m = store();
  pairs.forEach(([de, fa]) => m.set(hash(faKey(de.trim())), fa));
  while (m.size > MAX_ITEMS) m.delete(m.keys().next().value as string);
  try { localStorage.setItem(KEY, JSON.stringify([...m])); } catch { /* حافظه پر: فعلاً فقط در همین نشست */ }
  emit();
};

/** ترجمهٔ دستی کاربر (خالی = دوباره خودکار ترجمه شود) */
export const setFaMany = (pairs: [string, string][]) => saveMany(pairs);

const digits = (s: string) => s.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

async function ask(part: string[]): Promise<[string, string][]> {
  const prompt = `Translate each numbered German line of a podcast transcript into natural Persian. The lines are consecutive, use them as context. Reply only with the same numbered lines as "number| translation".\n${part.map((s, i) => `${i + 1}| ${s.replace(/\s+/g, ' ')}`).join('\n')}`;
  const got = new Map<number, string>();
  // اگر حالت سبک جواب ندهد (مدلی که «فکر کردن» سقف خروجی را پر می‌کند)، یک بار با حالت عادی
  for (const lean of [true, false]) {
    let raw = '';
    try { raw = await generateText(prompt, { json: false, timeoutMs: 40000, retries: 1, lean }); }
    catch (e: any) { if (lean && e?.code === 'AI_EMPTY') continue; throw e; }
    for (const line of unwrapChatText(raw).split('\n')) {
      const m = digits(line).match(/^\W*(\d+)\s*[|｜]/);
      const fa = line.slice(line.search(/[|｜]/) + 1).trim();
      if (m && fa && part[+m[1] - 1]) got.set(+m[1] - 1, fa);
    }
    // جواب ناقص: ممکن است خط آخر نصفه بریده شده باشد
    if (got.size && got.size < part.length && part.length > 1) got.delete(Math.max(...got.keys()));
    if (got.size) break;
  }
  if (!got.size) throw new Error('ترجمه‌ای برنگشت؛ دوباره امتحان کن.');
  return [...got].map(([i, fa]) => [part[i], fa]);
}

const translate = async (part: string[]): Promise<[string, string][]> =>
  [...await translateLines(part, async rest => new Map(await ask(rest)))];

const single = new Map<string, Promise<void>>();
/** ترجمهٔ یک جمله، همان لحظه */
export function translateOne(de: string): Promise<void> {
  if (getFa(de)) return Promise.resolve();
  let p = single.get(de);
  if (!p) {
    p = translate([de]).then(saveMany).finally(() => single.delete(de));
    single.set(de, p);
  }
  return p;
}

/** چند جملهٔ جلوتر هم پیشاپیش ترجمه می‌شود */
export const AHEAD = 5;

/** جملهٔ فعلی و بعدی‌ها یک‌جا؛ آنچه ذخیره یا در راه است دوباره درخواست نمی‌شود */
export function translateAhead(des: string[]): Promise<void> {
  const list = [...new Set(des.filter(d => d.trim()))];
  const need = list.filter(d => !getFa(d) && !single.has(d));
  if (need.length) {
    const p = translate(need).then(saveMany).finally(() => need.forEach(d => single.delete(d)));
    need.forEach(d => single.set(d, p));
  }
  return Promise.all(list.map(d => single.get(d))).then(() => undefined);
}

export interface FaJob { epId: number; done: number; total: number; running: boolean; waiting: boolean; error: string }
let job: FaJob | null = null;
let run = 0;
const setJob = (j: FaJob | null) => { job = j; emit(); };

export function stopAll() { run++; setJob(null); }

/** کل متن، از بالا و دسته‌دسته؛ بستن پخش‌کننده آن را قطع نمی‌کند. جمله‌های ترجمه‌شده رد می‌شوند. */
export async function translateAll(epId: number, texts: string[]) {
  const me = ++run;
  const all = [...new Set(texts)];
  const left = () => all.filter(t => !getFa(t));
  const state = (p: Partial<FaJob>) => {
    if (me === run) setJob({ epId, done: all.length - left().length, total: all.length, running: true, waiting: false, error: '', ...p });
  };
  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
  let limited = 0, empty = 0;
  state({});
  while (me === run) {
    const part: string[] = [];
    let chars = 0;
    for (const t of left()) {
      if (part.length && (part.length >= CHUNK_LINES || chars + t.length > CHUNK_CHARS)) break;
      part.push(t); chars += t.length;
    }
    if (!part.length) break;
    try {
      const before = left().length;
      const got = await translate(part);
      saveMany(got); // حتی اگر توقف زده شده باشد، آنچه رسیده ذخیره می‌شود
      empty = left().length < before ? 0 : empty + 1;
      if (empty >= 3) throw new Error('بخشی از متن ترجمه نشد.');
      limited = 0;
      state({});
      if (left().length) await sleep(GAP_MS);
    } catch (e: any) {
      if (e?.code === 'AI_HTTP_429' && limited++ < 2) { state({ waiting: true }); await sleep(WAIT_429_MS); continue; }
      state({ running: false, error: e?.message || 'ترجمه ناموفق بود' });
      return;
    }
  }
  if (me === run) setJob(null);
}

/** با رسیدن هر ترجمه یا تغییر وضعیت، دوباره رندر می‌شود */
export const useFa = (): FaJob | null => {
  const [, set] = useState(0);
  useEffect(() => {
    const on = () => set(x => x + 1);
    listeners.add(on);
    on();
    return () => { listeners.delete(on); };
  }, []);
  return job;
};
