/**
 * komposita.ts — منطق خالصِ تمرین «Komposita» (واژه‌های مرکب + آرتیکل).
 *  - بانک: ۱) بانک داخلی (برگهٔ کتاب، kompositaBank.ts)  ۲) افزوده‌های دستی کاربر  ۳) ساخته‌شده با هوش مصنوعی
 *  - همه‌چیز در localStorage ذخیره می‌شود و در پشتیبان‌گیری (trainerKit.EXTRA_KEYS) هم هست.
 *  - داوری: واژهٔ کامل (بخش داده‌شده + بخش تایپ‌شده) با «همهٔ» پاسخ‌های هم‌کلید در بانک مقایسه می‌شود؛
 *    پاسخی که در بانک نیست «نامشخص» است و با AI قابل بررسی؛ اگر معتبر بود به بانک اضافه می‌شود.
 */
import { KOMP_TOPICS } from '../data/kompositaBank';
import { generateText } from './aiProvider';
import { loadList, saveList } from './trainerKit';

export type Art = 'der' | 'die' | 'das';
export type KPos = 'e' | 's';
export interface KSol { art: Art; word: string; fa?: string }
export interface KItem { id: string; pos: KPos; given: string; topic: string; sols: KSol[]; src: 'seed' | 'user' | 'ai'; t?: number }
export type KVerdict = 'ok' | 'close' | 'art' | 'unknown' | 'bad';

export const KOMP_USER_KEY = 'wb_komp_user_v1';
export const KOMP_EXTRA_KEY = 'wb_komp_extra_v1';
export const KOMP_HIST_KEY = 'wb_komp_history_v1';
export const KOMP_EVENT = 'wb-komp-changed';
export const ARTS: Art[] = ['der', 'die', 'das'];
export const AI_TOPIC = 'ai';
export const USER_TOPIC = 'user';

const ping = () => { try { window.dispatchEvent(new CustomEvent(KOMP_EVENT)); } catch { /* ignore */ } };
export const uid = (): string => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/* ───────────── نرمال‌سازی ───────────── */
/** دقیق: حروف کوچک، ß→ss، umlaut→ae/oe/ue، بدون فاصله و خط‌تیره */
export const nk = (s: string): string =>
  String(s ?? '').normalize('NFC').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/[\s\-‐–·.]/g, '');
/** سهل‌گیرانه: umlaut بدون نقطه هم قبول (Prufung = Prüfung = Pruefung) */
export const nkLoose = (s: string): string =>
  nk(s).replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
const keyOf = (pos: KPos, given: string): string => `${pos}|${nk(given)}`;

export const parseSol = (raw: string): KSol | null => {
  const m = String(raw || '').replace(/\(Pl\.?\)/gi, '').trim().match(/^(der|die|das)\s+(.+)$/i);
  if (!m) return null;
  return { art: m[1].toLowerCase() as Art, word: m[2].trim() };
};

/** آیا واژهٔ مرکب واقعاً با بخش داده‌شده می‌سازد؟ (e: انتهای واژه، s: ابتدای واژه) */
export const fits = (pos: KPos, given: string, word: string): boolean => {
  const g = nk(given), w = nk(word);
  if (!g || !w || w === g || w.length < g.length + 2) return false;
  return pos === 'e' ? w.endsWith(g) : w.startsWith(g);
};

/** بخشِ «ننوشته» از یک واژهٔ مرکب (برای نمایش پاسخ) */
export const missingPart = (pos: KPos, given: string, word: string): string => {
  const w = String(word);
  const gl = given.length;
  if (pos === 'e') return w.slice(0, Math.max(0, w.length - gl));
  return w.slice(gl);
};

export const fullOf = (pos: KPos, given: string, typed: string): string => {
  const t = typed.trim();
  if (!t) return '';
  // اگر کاربر کل واژه را نوشته بود
  if (fits(pos, given, t)) return t;
  return pos === 'e' ? t + given : given + t;
};

/* ───────────── بانک ───────────── */
export const topicTitle = (id: string): string =>
  id === AI_TOPIC ? '🤖 ساخته‌شده با AI' : id === USER_TOPIC ? '🧑 افزوده‌های من' : (KOMP_TOPICS.find(t => t.id === id)?.title || id);

let seedCache: KItem[] | null = null;
export const seedItems = (): KItem[] => {
  if (seedCache) return seedCache;
  const out: KItem[] = [];
  KOMP_TOPICS.forEach(tp => tp.rows.forEach(([pos, given, sols], i) => {
    out.push({
      id: `${tp.id}-${i + 1}`, pos, given, topic: tp.id, src: 'seed',
      sols: sols.split('|').map(parseSol).filter((x): x is KSol => !!x),
    });
  }));
  seedCache = out;
  return out;
};

export const loadUserItems = (): KItem[] =>
  loadList<KItem>(KOMP_USER_KEY).filter(x => x && x.id && x.given && Array.isArray(x.sols));
const loadExtras = (): { id: string; sols: KSol[] }[] =>
  loadList<{ id: string; sols: KSol[] }>(KOMP_EXTRA_KEY).filter(x => x && x.id && Array.isArray(x.sols));

/** همهٔ آیتم‌ها؛ پاسخ‌های آیتم‌های هم‌کلید (pos+given) با هم ادغام می‌شوند و پاسخ‌های تأییدشده با AI هم اضافه است */
export const allItems = (): KItem[] => {
  const base = [...seedItems(), ...loadUserItems()];
  const extras = new Map(loadExtras().map(e => [e.id, e.sols]));
  const pool = new Map<string, KSol[]>();
  const push = (k: string, s: KSol) => {
    const arr = pool.get(k) || [];
    if (!arr.some(x => nk(x.word) === nk(s.word))) arr.push(s);
    else if (s.fa) { const f = arr.find(x => nk(x.word) === nk(s.word)); if (f && !f.fa) f.fa = s.fa; }
    pool.set(k, arr);
  };
  base.forEach(it => { [...it.sols, ...(extras.get(it.id) || [])].forEach(s => push(keyOf(it.pos, it.given), { ...s })); });
  return base.map(it => ({ ...it, sols: (pool.get(keyOf(it.pos, it.given)) || it.sols).map(s => ({ ...s })) }));
};

/** حذف آیتم‌های هم‌کلید در فهرست نمایش (هر pos+given یک بار) */
export const uniqueItems = (items: KItem[]): KItem[] => {
  const seen = new Set<string>();
  return items.filter(it => { const k = keyOf(it.pos, it.given); if (seen.has(k)) return false; seen.add(k); return true; });
};

export const addUserItems = (list: Omit<KItem, 'id' | 't'>[]): { added: number; merged: number } => {
  const cur = loadUserItems();
  const all = allItems();
  let added = 0, merged = 0;
  const extras = loadExtras();
  list.forEach(n => {
    const k = keyOf(n.pos, n.given);
    const ex = all.find(a => keyOf(a.pos, a.given) === k);
    if (ex) {
      const fresh = n.sols.filter(s => !ex.sols.some(x => nk(x.word) === nk(s.word)));
      if (fresh.length) {
        const rec = extras.find(e => e.id === ex.id);
        if (rec) rec.sols.push(...fresh); else extras.push({ id: ex.id, sols: fresh });
        ex.sols.push(...fresh);
        merged++;
      }
      return;
    }
    const it: KItem = { ...n, id: uid(), t: Date.now() };
    cur.push(it); all.push(it); added++;
  });
  saveList(KOMP_USER_KEY, cur);
  saveList(KOMP_EXTRA_KEY, extras);
  ping();
  return { added, merged };
};

export const removeUserItem = (id: string): void => {
  saveList(KOMP_USER_KEY, loadUserItems().filter(x => x.id !== id));
  ping();
};

export const addVerifiedSol = (item: { id: string }, sol: KSol): void => {
  const extras = loadExtras();
  const rec = extras.find(e => e.id === item.id);
  if (rec) { if (!rec.sols.some(s => nk(s.word) === nk(sol.word))) rec.sols.push(sol); } else extras.push({ id: item.id, sols: [sol] });
  saveList(KOMP_EXTRA_KEY, extras);
  ping();
};

/* ───────────── داوری ───────────── */
export interface Judged { verdict: KVerdict; full: string; sol?: KSol }
export const judge = (it: { pos: KPos; given: string; sols: KSol[] }, art: string, typed: string): Judged => {
  const full = fullOf(it.pos, it.given, typed);
  if (!full) return { verdict: 'bad', full: '' };
  const exact = it.sols.find(s => nk(s.word) === nk(full));
  if (exact) return { verdict: !art || art !== exact.art ? 'art' : 'ok', full, sol: exact };
  const loose = it.sols.find(s => nkLoose(s.word) === nkLoose(full));
  if (loose) return { verdict: !art || art !== loose.art ? 'art' : 'close', full, sol: loose };
  return { verdict: fits(it.pos, it.given, full) ? 'unknown' : 'bad', full };
};
export const scoreOf = (v?: KVerdict, hinted?: boolean): number =>
  (v === 'ok' || v === 'close') ? (hinted ? 0.5 : 1) : v === 'art' ? 0.5 : 0;

/* ───────────── هوش مصنوعی ───────────── */
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const stripJson = (raw: string, open: '[' | '{', close: ']' | '}'): any => {
  const t = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf(open), b = t.lastIndexOf(close);
  if (a < 0 || b <= a) throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.');
  try { return JSON.parse(t.slice(a, b + 1)); } catch { throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.'); }
};

export const buildKompPrompt = (topic: string, level: string, count: number, avoid: string[]): string => `You are a careful German teacher making a "Komposita" worksheet for a Persian-speaking learner.
Task: create ${count} exercise rows. In every row ONE part of a German compound noun is given, the learner must add the other part and the article.
Topic: ${topic ? `"${topic.replace(/"/g, "'")}"` : 'everyday life (mixed topics)'}.   Level: ${level || 'B1'} (CEFR).

Return ONLY a JSON array, no markdown. Each element:
{"pos":"e"|"s","given":string,"topic":string,"sols":[{"art":"der"|"die"|"das","word":string,"fa":string}]}

Rules:
- pos "e": the given part is the END of the compound (the Grundwort, written lowercase, e.g. "vertrag"). The learner writes the first part (Mietvertrag).
- pos "s": the given part is the START of the compound (the Bestimmungswort, capitalised, e.g. "Freizeit"). The learner writes the second part (Freizeitaktivität).
- Use about half "e" and half "s". Never repeat a given part.
- "sols": 3 to 4 REAL, common compound nouns that really contain the given part at the right end/start (keep Fugenelemente, e.g. Arbeits-). "word" = the full compound WITHOUT article, correctly capitalised and spelled. "art" = the correct article (plural-only words use "die"). "fa" = short Persian meaning in Persian script.
- Only genuine words you are sure about; no invented compounds. Level-appropriate vocabulary.
- "topic": a short German topic label.
${avoid.length ? `- Do NOT use these given parts again: ${avoid.slice(0, 60).join(', ')}.` : ''}`;

export const parseKompJson = (raw: string): Omit<KItem, 'id' | 't'>[] => {
  const arr = stripJson(raw, '[', ']');
  if (!Array.isArray(arr)) throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.');
  const out: Omit<KItem, 'id' | 't'>[] = [];
  arr.forEach((o: any) => {
    const pos: KPos = o?.pos === 's' ? 's' : 'e';
    let given = String(o?.given ?? '').trim();
    if (!given || /\s/.test(given) || given.length > 24) return;
    given = pos === 's' ? given.charAt(0).toUpperCase() + given.slice(1) : given.charAt(0).toLowerCase() + given.slice(1);
    const sols: KSol[] = [];
    (Array.isArray(o?.sols) ? o.sols : []).forEach((s: any) => {
      const art = String(s?.art ?? '').toLowerCase() as Art;
      const word = String(s?.word ?? '').replace(/^(der|die|das)\s+/i, '').trim();
      if (!ARTS.includes(art) || !fits(pos, given, word)) return;
      if (sols.some(x => nk(x.word) === nk(word))) return;
      const fa = String(s?.fa ?? '').trim();
      sols.push({ art, word, ...(fa ? { fa } : {}) });
    });
    if (sols.length >= 2) out.push({ pos, given, topic: AI_TOPIC, sols, src: 'ai' });
  });
  if (!out.length) throw new Error('هوش مصنوعی ردیف معتبری برنگرداند؛ دوباره تلاش کن.');
  return out;
};

export async function generateKompItems(topic: string, level: string, count: number): Promise<Omit<KItem, 'id' | 't'>[]> {
  const avoid = uniqueItems(allItems()).map(i => i.given);
  const raw = await generateText(buildKompPrompt(topic, level, count, avoid), { json: true, retries: 1, timeoutMs: 70000 });
  return parseKompJson(raw);
}

/** پر کردن پاسخ‌ها برای یک بخش داده‌شده (فرم افزودن دستی) */
export async function generateSolsFor(pos: KPos, given: string): Promise<KSol[]> {
  const p = `You are a careful German lexicographer. The learner gives the ${pos === 'e' ? 'END (Grundwort)' : 'START (Bestimmungswort)'} of German compound nouns: "${given.replace(/"/g, "'")}".
Return ONLY a JSON array of 3 to 5 REAL, common compound nouns that really ${pos === 'e' ? 'end' : 'start'} with it:
[{"art":"der"|"die"|"das","word":"full compound without article","fa":"short Persian meaning"}]
Keep Fugenelemente. Plural-only words use "die". No invented words.`;
  const raw = await generateText(p, { json: true, lean: true, retries: 1, timeoutMs: 45000 });
  const arr = stripJson(raw, '[', ']');
  const sols: KSol[] = [];
  (Array.isArray(arr) ? arr : []).forEach((s: any) => {
    const art = String(s?.art ?? '').toLowerCase() as Art;
    const word = String(s?.word ?? '').replace(/^(der|die|das)\s+/i, '').trim();
    if (ARTS.includes(art) && fits(pos, given, word) && !sols.some(x => nk(x.word) === nk(word))) sols.push({ art, word, ...(s?.fa ? { fa: String(s.fa).trim() } : {}) });
  });
  if (!sols.length) throw new Error('پاسخ معتبری پیدا نشد.');
  return sols;
}

/** بررسی یک واژهٔ مرکبِ ناشناخته با AI */
export async function verifyCompound(word: string): Promise<{ valid: boolean; art?: Art; fa?: string; why?: string }> {
  const p = `Is "${word.replace(/"/g, "'")}" a real, correctly spelled German compound noun that native speakers use?
Return ONLY JSON: {"valid":true|false,"art":"der"|"die"|"das","fa":"short Persian meaning","why":"one short Persian sentence"}`;
  const raw = await generateText(p, { json: true, lean: true, retries: 1, timeoutMs: 40000 });
  const o = stripJson(raw, '{', '}');
  const art = String(o?.art ?? '').toLowerCase() as Art;
  return { valid: o?.valid === true, art: ARTS.includes(art) ? art : undefined, fa: o?.fa ? String(o.fa).trim() : undefined, why: o?.why ? String(o.why).trim() : undefined };
}

export const KOMP_LEVELS = LEVELS;
