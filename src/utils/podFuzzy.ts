/** جستجوی نرم: بخشی از واژه، بدون اوملاوت، و با غلط تایپی */
import { searchShows, type Show } from './podcasts';

export const soft = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/(a|o|u)e/g, '$1');

/** کمترین تعداد خطا برای پیدا شدن needle در هر جای hay */
const distance = (needle: string, hay: string) => {
  let prev = new Array(hay.length + 1).fill(0);
  for (let i = 1; i <= needle.length; i++) {
    const cur = [i];
    for (let j = 1; j <= hay.length; j++) cur[j] = Math.min(prev[j - 1] + (needle[i - 1] === hay[j - 1] ? 0 : 1), prev[j] + 1, cur[j - 1] + 1);
    prev = cur;
  }
  return Math.min(...prev);
};

/** 0 = نامربوط؛ هرچه بیشتر، نزدیک‌تر. text فقط برای تطبیق دقیق، title برای غلط تایپی هم */
export const score = (query: string, title: string, text = ''): number => {
  const words = soft(query).split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  const t = soft(title), all = text ? `${t} ${soft(text)}` : t;
  let sum = 0;
  for (const w of words) {
    if (t.includes(w)) sum += 3;
    else if (all.includes(w)) sum += 2;
    else if (w.length >= 4 && distance(w, t) <= (w.length >= 7 ? 2 : 1)) sum += 1;
    else return 0;
  }
  return sum / words.length;
};

const SEEN = 'wb_pod_seen_v1';
export const seenShows = (): Show[] => { try { return JSON.parse(localStorage.getItem(SEEN) || '[]'); } catch { return []; } };
const remember = (l: Show[]) => {
  const ids = new Set(l.map(s => s.id));
  try { localStorage.setItem(SEEN, JSON.stringify([...l, ...seenShows().filter(s => !ids.has(s.id))].slice(0, 300))); } catch { /* حافظه پر */ }
};

/** خود عبارت + (اگر نتیجه کم بود) شکل‌های نزدیک؛ همراه پادکست‌های آشنا، مرتب بر اساس نزدیکی */
export async function fuzzySearch(term: string, known: Show[]): Promise<Show[]> {
  const q = term.trim();
  let failed: unknown = null;
  const ask = (x: string) => searchShows(x).catch(e => { failed = e; return [] as Show[]; });
  let remote = await ask(q);
  if (remote.length < 8 && q.length >= 3) {
    const umlaut = q.replace(/ae/gi, 'ä').replace(/oe/gi, 'ö').replace(/ue/gi, 'ü');
    const plain = q.replace(/[aou]/i, c => ({ a: 'ä', o: 'ö', u: 'ü' } as Record<string, string>)[c.toLowerCase()]);
    const variants = [...new Set([umlaut, plain, `${q}en`, q.length >= 5 ? q.slice(0, -2) : ''])].filter(v => v && v !== q);
    for (const v of variants) {
      remote = [...remote, ...await ask(v)];
      if (remote.length >= 20) break;
    }
  }
  remember(remote.slice(0, 60));
  const pool = new Map<number, Show>();
  [...known, ...seenShows(), ...remote].forEach(s => { if (s?.id && !pool.has(s.id)) pool.set(s.id, s); });
  const direct = new Set(remote.map(s => s.id));
  const out = [...pool.values()]
    .map(s => ({ s, n: score(q, s.title, s.by) || (direct.has(s.id) ? 0.5 : 0) }))
    .filter(x => x.n).sort((a, b) => b.n - a.n).map(x => x.s);
  if (!out.length && failed) throw failed;
  return out;
}
