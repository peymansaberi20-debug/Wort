/** متن قسمت‌ها روی همین دستگاه + نشانِ «متنش را خودم ساخته‌ام» (Whisper). */
import { useEffect, useState } from 'react';
import { parseTranscript, type Seg } from './shadowSubtitles';
import { alignText, covers, sentences, within, type Span } from './podWhisper';
import type { Episode, Range } from './podcasts';

export interface Tx { segs: Seg[]; lines: string[]; ai: { from: number; to: number }[]; offset: number; none?: boolean;
  /** متن ناشرِ همگام‌شده: segs[i] زمانِ جملهٔ شمارهٔ at[i] از متن اصلی است */
  at?: number[];
  /** آخرین بازه‌ای که از Worker گرفته شده (دقیقه)؛ برای استفادهٔ دوباره از کش */
  req?: Range }
const KEY = 'wb_pod_tx_v1';
const MADE = 'wb_pod_made_v1';
export const TX_EVENT = 'wb-pod-tx';
const CACHE = 'wb-whisper-v1';
/** قسمت‌هایی که متن ناشرشان همگام شده (اگر از حافظه پاک شود، اول متن ناشر خوانده می‌شود) */
const SYNCED = 'wb_pod_synced_v1';
export const wasSynced = (ep: Episode) => read<string[]>(SYNCED, []).includes(ep.url);

const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) || '') as T; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* حافظه پر */ } };
const all = () => read<[number, Tx][]>(KEY, []);
export const cachedTx = (id: number) => all().find(x => x[0] === id)?.[1] || null;
export const saveTx = (id: number, tx: Tx) => write(KEY, [[id, tx], ...all().filter(x => x[0] !== id)].slice(0, 12));

/* نشان‌ها با آدرس صدا نگه داشته می‌شوند تا در فهرست Apple و RSS یکی باشند */
const made = () => new Set(read<string[]>(MADE, []));
const announce = () => window.dispatchEvent(new Event(TX_EVENT));
const markMade = (urls: string[]) => {
  const s = made(), n = s.size;
  urls.forEach(u => s.add(u));
  if (s.size !== n) { write(MADE, [...s]); announce(); }
};
export const hasOwnText = (ep: Episode) => made().has(ep.url) || !!cachedTx(ep.id)?.ai.length;

/** با ساخته شدن متن تازه، فهرست‌ها دوباره رندر می‌شوند */
export const useOwnText = () => {
  const [, set] = useState(0);
  useEffect(() => {
    const on = () => set(x => x + 1);
    window.addEventListener(TX_EVENT, on);
    return () => window.removeEventListener(TX_EVENT, on);
  }, []);
};

/** متن با صدا هماهنگ است و Whisper دیگر لازم نیست (dur به ثانیه) */
export const isSynced = (tx: Tx, dur: number): boolean => {
  if (tx.segs.length && !tx.ai.length && !tx.lines.length) return true; // متن زمان‌دار ناشر
  if (tx.lines.length && tx.at?.length === sentences(tx.lines).length) return true;
  return dur > 0 && covers(tx.ai, 0, dur / 60, 0.1);
};

/**
 * جمله‌های Whisper (زمان مطلق، ثانیه) برای بازهٔ span را در متن قسمت می‌نشاند.
 * اگر متن ناشر موجود باشد، فقط زمان‌دار می‌شود و خود متن عوض نمی‌شود.
 */
export const mergeSegs = (ep: Episode, heard: Seg[], span: Span, req?: Range): Tx | null => {
  const tx = cachedTx(ep.id);
  const range: Range = { from: span.from / 60, to: span.to / 60 };
  const ai = [...(tx?.ai || []).filter(r => r.from !== range.from || r.to !== range.to), range];
  const outside = (s: Seg) => s.start < span.from || s.start >= span.to;
  let next: Tx;
  if (tx?.lines.length) {
    const text = sentences(tx.lines);
    const times = alignText(text, heard);
    if (!times.size) return null;
    const byLine = new Map<number, Seg>((tx.at || []).map((line, i) => [line, tx.segs[i]]));
    times.forEach((t, line) => byLine.set(line, { ...t, de: text[line] }));
    const at = [...byLine.keys()].sort((a, b) => a - b);
    next = { segs: at.map(i => byLine.get(i)!), at, lines: tx.lines, ai, req: req || range, offset: tx.offset || 0 };
    write(SYNCED, [...new Set([...read<string[]>(SYNCED, []), ep.url])]);
  } else {
    const add = within(heard, span);
    if (!add.length) return null;
    next = { segs: [...(tx?.segs || []).filter(outside), ...add].sort((a, b) => a.start - b.start), lines: [], ai, req: req || range, offset: tx?.offset || 0 };
  }
  saveTx(ep.id, next);
  markMade([ep.url]);
  return next;
};

/** خروجی Whisper (زمان‌ها از صفرِ بازه) را در متن قسمت ادغام و ذخیره می‌کند */
export const mergeWhisper = (ep: Episode, srt: string, range: Range, span?: Span): Tx | null => {
  const p = parseTranscript(srt);
  if (p.kind !== 'timed') return null;
  const at = Math.round(range.from * 60);
  const heard = p.segs.map(s => ({ ...s, start: s.start + at, end: s.end + at }));
  return mergeSegs(ep, heard, span || { from: at, to: Math.round(range.to * 60) }, range);
};

/* کلیدهای کش Whisper: …/?url=<صدا>&from=<ثانیه>&dur=<ثانیه> */
const cacheEntries = async () => {
  const cache = await caches.open(CACHE);
  return (await cache.keys()).map(req => {
    const q = new URL(req.url).searchParams;
    const from = Number(q.get('from')) / 60;
    return { cache, req, url: q.get('url') || '', range: { from, to: from + Number(q.get('dur')) / 60 } };
  }).filter(x => x.url);
};

/** متن‌هایی که قبلاً ساخته شده‌اند هم نشان «متن دارد» بگیرند */
export const syncOwnTexts = () => cacheEntries().then(l => markMade(l.map(x => x.url))).catch(() => { /* کش در دسترس نیست */ });

/** بازسازی متنِ ساختهٔ خودم از کش (بدون مصرف سهمیه) */
export const restoreOwnText = async (ep: Episode): Promise<Tx | null> => {
  let tx: Tx | null = null;
  try {
    for (const x of (await cacheEntries()).filter(e => e.url === ep.url)) {
      const res = await x.cache.match(x.req);
      if (res) tx = mergeWhisper(ep, String((await res.formData()).get('srt')), x.range) || tx;
    }
  } catch { /* کش در دسترس نیست */ }
  return tx;
};
