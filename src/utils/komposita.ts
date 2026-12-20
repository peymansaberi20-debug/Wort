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
export type KVerdict = 'ok' | 'close' | 'art' | 'typo' | 'unknown' | 'bad';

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
  (v === 'ok' || v === 'close') ? (hinted ? 0.5 : 1) : (v === 'art' || v === 'typo') ? 0.5 : 0;

/* ───────────── بررسی چندمرحله‌ای یک ردیف (خودکار، پشت پرده) ─────────────
 * ۱) پاسخ‌های همان ردیف   ۲) کل بانک تمرین (همهٔ ردیف‌ها)   ۳) لیست واژگان کاربر   ۴) de.wiktionary
 * ۵) اگر نبود: نزدیک به یک واژهٔ شناخته‌شده؟ → «غلط تایپی»   ۶) وگرنه «وجود ندارد» و پیشنهاد کنترل با AI */
export interface VocabLite { de: string; art?: string; fa?: string }
export type FoundIn = 'row' | 'bank' | 'vocab' | 'wiki';
export interface RowResult {
  verdict: KVerdict; full: string; found?: FoundIn;
  /** واژهٔ شناخته‌شدهٔ مطابق (برای آرتیکل درست / املای دقیق) */
  sol?: KSol;
  /** پیشنهاد اصلاح غلط تایپی */
  suggest?: KSol;
  /** واژهٔ تازه‌ای که باید به بانک همین ردیف اضافه شود */
  learn?: KSol;
  /** اتصال به de.wiktionary ممکن نشد */
  offline?: boolean;
}

const stripArtWord = (s: string): string => String(s || '').replace(/^(der|die|das)\s+/i, '').trim();

/** فاصلهٔ ویرایشی (با جابه‌جایی دو حرف مجاور = ۱ اشتباه) */
export const editDistance = (a: string, b: string): number => {
  const n = a.length, m = b.length;
  if (!n) return m; if (!m) return n;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => { const r = new Array(m + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[n][m];
};
const typoLimit = (len: number): number => (len >= 14 ? 2 : len >= 8 ? 2 : 1);

/** همهٔ واژه‌های شناخته‌شده: کل بانک تمرین + لیست واژگان (فقط اسم‌های دارای آرتیکل) */
export const knownWords = (vocab: VocabLite[] = []): { sol: KSol; from: FoundIn }[] => {
  const out: { sol: KSol; from: FoundIn }[] = [];
  const seen = new Set<string>();
  const push = (sol: KSol, from: FoundIn) => { const k = nk(sol.word); if (k && !seen.has(k)) { seen.add(k); out.push({ sol, from }); } };
  allItems().forEach(it => it.sols.forEach(s => push(s, 'bank')));
  vocab.forEach(w => {
    const art = String(w.art || '').toLowerCase() as Art;
    const word = stripArtWord(w.de);
    if (ARTS.includes(art) && word && !/\s/.test(word)) push({ art, word: word.charAt(0).toUpperCase() + word.slice(1), ...(w.fa ? { fa: w.fa } : {}) }, 'vocab');
  });
  return out;
};

/* ── de.wiktionary ── */
const WIKT_API = 'https://de.wiktionary.org/w/api.php';
const wiktCache = new Map<string, { found: boolean; art?: Art; offline?: boolean }>();
export async function wiktLookup(word: string): Promise<{ found: boolean; art?: Art; offline?: boolean }> {
  const title = word.charAt(0).toUpperCase() + word.slice(1);
  const hit = wiktCache.get(title.toLowerCase());
  if (hit) return hit;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 7000);
  try {
    const url = `${WIKT_API}?action=query&titles=${encodeURIComponent(title)}&redirects=1&prop=revisions&rvprop=content&rvslots=main&format=json&origin=*`;
    const j: any = await (await fetch(url, { signal: ctl.signal })).json();
    const pages = j?.query?.pages ? (Object.values(j.query.pages) as any[]) : [];
    const pg = pages[0];
    if (!pg || pg.missing !== undefined) { const r = { found: false }; wiktCache.set(title.toLowerCase(), r); return r; }
    const txt: string = pg?.revisions?.[0]?.slots?.main?.['*'] ?? pg?.revisions?.[0]?.['*'] ?? '';
    const german = /\{\{Sprache\|Deutsch\}\}/.test(txt);
    const noun = /\{\{Wortart\|Substantiv\|Deutsch\}\}/.test(txt);
    if (!german || !noun) { const r = { found: false }; wiktCache.set(title.toLowerCase(), r); return r; }
    const g = txt.match(/\|Genus(?: 1)?\s*=\s*([mfn])/);
    const art: Art | undefined = g ? (g[1] === 'm' ? 'der' : g[1] === 'f' ? 'die' : 'das') : undefined;
    const r = { found: true, ...(art ? { art } : {}) };
    wiktCache.set(title.toLowerCase(), r);
    return r;
  } catch { return { found: false, offline: true }; }
  finally { clearTimeout(timer); }
}

const verdictForKnown = (sol: KSol, art: string): KVerdict => (!art || art !== sol.art ? 'art' : 'ok');

export async function resolveCompound(
  it: { pos: KPos; given: string; sols: KSol[] }, art: string, typed: string, vocab: VocabLite[] = [],
): Promise<RowResult> {
  const full = fullOf(it.pos, it.given, typed);
  if (!full) return { verdict: 'bad', full: '' };
  // ۱) همان ردیف
  const j = judge(it, art, typed);
  if (j.verdict === 'ok' || j.verdict === 'close' || j.verdict === 'art') return { verdict: j.verdict, full, sol: j.sol, found: 'row' };
  if (!fits(it.pos, it.given, full)) return { verdict: 'bad', full };
  // ۲+۳) کل بانک و لیست واژگان
  const known = knownWords(vocab).filter(k => fits(it.pos, it.given, k.sol.word));
  const exact = known.find(k => nk(k.sol.word) === nk(full));
  const loose = exact || known.find(k => nkLoose(k.sol.word) === nkLoose(full));
  if (loose) {
    const v = verdictForKnown(loose.sol, art);
    return { verdict: exact ? v : (v === 'ok' ? 'close' : v), full, sol: loose.sol, found: loose.from, learn: loose.sol };
  }
  // ۴) de.wiktionary
  const w = await wiktLookup(full);
  if (w.found) {
    const sol: KSol = { art: (w.art || (art as Art) || 'der'), word: full.charAt(0).toUpperCase() + full.slice(1) };
    if (!w.art) return { verdict: 'ok', full, sol: { ...sol, art: (ARTS.includes(art as Art) ? (art as Art) : 'der') }, found: 'wiki', learn: undefined };
    return { verdict: verdictForKnown(sol, art), full, sol, found: 'wiki', learn: sol };
  }
  // ۵) غلط تایپی؟
  const k = nk(full);
  const cands = [...it.sols.map(s => ({ sol: s })), ...known.map(x => ({ sol: x.sol }))];
  let best: { sol: KSol; d: number } | null = null;
  for (const c of cands) {
    const cw = nk(c.sol.word);
    const d = Math.min(editDistance(k, cw), editDistance(nkLoose(full), nkLoose(c.sol.word)));
    if (d > 0 && d <= typoLimit(Math.max(k.length, cw.length)) && (!best || d < best.d)) best = { sol: c.sol, d };
  }
  if (best) return { verdict: 'typo', full, suggest: best.sol, offline: w.offline };
  // ۶) هیچ‌جا پیدا نشد
  return { verdict: 'unknown', full, offline: w.offline };
}

/* ───────────── هوش مصنوعی ───────────── */
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const stripJson = (raw: string, open: '[' | '{', close: ']' | '}'): any => {
  const t = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf(open), b = t.lastIndexOf(close);
  if (a < 0 || b <= a) throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.');
  try { return JSON.parse(t.slice(a, b + 1)); } catch { throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.'); }
};

const LEVEL_HINT: Record<string, string> = {
  A1: 'A1: only the most basic everyday words a beginner knows (Haustür, Handtasche, Wochenende); short compounds of two very common nouns.',
  A2: 'A2: simple everyday vocabulary (Bahnhof, Kinderzimmer, Arbeitszeit); compounds of two common nouns, few Fugenelemente.',
  B1: 'B1: common everyday and work vocabulary (Mietvertrag, Freizeitaktivität, Krankenversicherung); some Fugenelemente.',
  B2: 'B2: more abstract/professional vocabulary (Arbeitsmarkt, Umweltschutz, Gesundheitswesen, Bewerbungsunterlagen).',
  C1: 'C1: demanding, formal or specialised vocabulary (Nachhaltigkeitsbericht, Gesetzgebungsverfahren); longer compounds.',
  C2: 'C2: sophisticated, rare or highly specialised vocabulary; long compounds with several parts.',
};
const levelHint = (level: string): string => {
  const l = String(level || 'B1').toUpperCase().trim();
  if (LEVEL_HINT[l]) return LEVEL_HINT[l];
  return `${l}: spread the rows across the whole range ${l}; label no row above the highest level of this range and use at least two different levels.`;
};

export const buildKompPrompt = (topic: string, level: string, count: number, avoid: string[]): string => `You are a careful German teacher making a "Komposita" worksheet for a Persian-speaking learner.
Task: create EXACTLY ${count} exercise rows (not ${count - 1}, not ${count + 1} — exactly ${count}). In every row ONE part of a German compound noun is given, the learner must add the other part and the article.
Topic: ${topic ? `"${topic.replace(/"/g, "'")}"` : 'everyday life (mixed topics)'}.   Level: ${level || 'B1'} (CEFR).
Level guide — ${levelHint(level)}
Every given part AND every solution must fit this level; do not use easier or harder words than the level asks.

Return ONLY a JSON array with exactly ${count} elements, no markdown, no comments. Each element:
{"pos":"e"|"s","given":string,"topic":string,"sols":[{"art":"der"|"die"|"das","word":string,"fa":string}]}

Rules:
- The array length MUST be ${count}. Count your elements before answering.
- pos "e": the given part is the END of the compound (the Grundwort, written lowercase, e.g. "vertrag"). The learner writes the first part (Mietvertrag).
- pos "s": the given part is the START of the compound (the Bestimmungswort, capitalised, e.g. "Freizeit"). The learner writes the second part (Freizeitaktivität).
- Use about half "e" and half "s". Never repeat a given part.
- "sols": 3 to 4 REAL, common compound nouns that really contain the given part at the right end/start (keep Fugenelemente, e.g. Arbeits-). "word" = the full compound WITHOUT article, correctly capitalised and spelled. "art" = the correct article (plural-only words use "die"). "fa" = short Persian meaning in Persian script.
- Only genuine words you are sure about; no invented compounds.
- "topic": a short German topic label.
${avoid.length ? `- Do NOT use these given parts: ${avoid.slice(0, 80).join(', ')}.` : ''}`;

type MadeRow = Omit<KItem, 'id' | 't'>;

/** یک شیء خام (از JSON) را به ردیف معتبر تبدیل می‌کند؛ در غیر این صورت دلیل رد را برمی‌گرداند */
const normalizeRow = (o: any, minSols: number): { row?: MadeRow; reason?: string } => {
  const pos: KPos = o?.pos === 's' ? 's' : 'e';
  let given = String(o?.given ?? '').trim();
  if (!given) return { reason: 'بخش داده‌شده (given) خالی است' };
  if (/\s/.test(given) || given.length > 24) return { reason: 'given باید یک واژهٔ کوتاه بدون فاصله باشد' };
  given = pos === 's' ? given.charAt(0).toUpperCase() + given.slice(1) : given.charAt(0).toLowerCase() + given.slice(1);
  const sols: KSol[] = [];
  const bad: string[] = [];
  (Array.isArray(o?.sols) ? o.sols : []).forEach((x: any) => {
    const art = String(x?.art ?? '').toLowerCase().trim() as Art;
    const word = String(x?.word ?? '').replace(/^(der|die|das)\s+/i, '').trim();
    if (!ARTS.includes(art)) { bad.push(`${word || '?'}: آرتیکل نامعتبر`); return; }
    if (!fits(pos, given, word)) { bad.push(`${word || '?'}: با «${given}» ${pos === 'e' ? 'تمام' : 'شروع'} نمی‌شود`); return; }
    if (sols.some(y => nk(y.word) === nk(word))) return;
    const fa = String(x?.fa ?? '').trim();
    sols.push({ art, word, ...(fa ? { fa } : {}) });
  });
  if (sols.length < minSols) return { reason: bad.length ? bad.slice(0, 2).join(' ؛ ') : 'پاسخ (sols) ندارد' };
  return { row: { pos, given, topic: AI_TOPIC, sols, src: 'ai' } };
};

/** نقل‌قول‌های خمیده، کاماهای اضافه و کاراکترهای نامرئی را برای JSON.parse آماده می‌کند */
const cleanJsonText = (raw: string): string =>
  String(raw || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/[\u201C\u201D\u201E\u201F\u00AB\u00BB]/g, '"')
    .replace(/,\s*([}\]])/g, '$1');

/** همهٔ اشیای سطح اول را از متن بیرون می‌کشد (حتی اگر بیرون از [ ] یا با متن اضافه باشند) */
const splitObjects = (t: string): string[] => {
  const out: string[] = [];
  let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; continue; }
    if (c === '{') { if (depth === 0) start = i; depth++; }
    else if (c === '}' && depth > 0) { depth--; if (depth === 0 && start >= 0) { out.push(t.slice(start, i + 1)); start = -1; } }
  }
  return out;
};

export interface KompParseReport { items: MadeRow[]; total: number; rejected: { given: string; reason: string }[] }

/** خواندن مقاوم: اول کل آرایه؛ اگر نشد، شیء‌به‌شیء. هر ردیف خراب فقط خودش رد می‌شود */
export const parseKompReport = (raw: string, minSols = 1): KompParseReport => {
  const t = cleanJsonText(raw).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '');
  let objs: any[] = [];
  const rejected: { given: string; reason: string }[] = [];
  const a = t.indexOf('['), z = t.lastIndexOf(']');
  if (a >= 0 && z > a) {
    try { const j = JSON.parse(t.slice(a, z + 1)); if (Array.isArray(j)) objs = j; } catch { /* برو سراغ شیء‌به‌شیء */ }
  }
  if (!objs.length) {
    splitObjects(t).forEach(str => {
      try {
        const o = JSON.parse(str);
        if (Array.isArray(o?.items)) objs.push(...o.items); else if (Array.isArray(o?.rows)) objs.push(...o.rows); else objs.push(o);
      } catch { rejected.push({ given: str.slice(0, 24).replace(/\s+/g, ' '), reason: 'JSON این بخش خراب است' }); }
    });
  }
  const items: MadeRow[] = [];
  objs.forEach(o => {
    const r = normalizeRow(o, minSols);
    if (r.row) items.push(r.row); else rejected.push({ given: String(o?.given ?? '?'), reason: r.reason || 'نامعتبر' });
  });
  return { items, total: objs.length + rejected.filter(x => x.reason.startsWith('JSON')).length, rejected };
};

export const parseKompJson = (raw: string, minSols = 2): MadeRow[] => {
  const r = parseKompReport(raw, minSols);
  if (!r.items.length) throw new Error('هوش مصنوعی ردیف معتبری برنگرداند؛ دوباره تلاش کن.');
  return r.items;
};

/** حذف ردیف‌های تکراری (هم‌کلید pos+given) و ردیف‌هایی که قبلاً در این دسته بوده‌اند */
const dedupeMade = (list: Omit<KItem, 'id' | 't'>[], taken: Set<string>): Omit<KItem, 'id' | 't'>[] => {
  const out: Omit<KItem, 'id' | 't'>[] = [];
  list.forEach(m => { const k = nk(m.given); if (!k || taken.has(k)) return; taken.add(k); out.push(m); });
  return out;
};

/**
 * ساخت با AI با «تعداد دقیق»: مدل گاهی کمتر/بیشتر برمی‌گرداند یا ردیف نامعتبر می‌دهد (حذف می‌شود).
 * پس تا رسیدن به count حداکثر ۴ دور مابقی را می‌خواهیم (با کمی اضافه برای جبران ردیف‌های ردشده)،
 * و در پایان دقیقاً count ردیف برمی‌گردد (مگر آنکه AI در ۴ دور نتواند — آن‌وقت هرچه معتبر بود).
 */
export async function generateKompItems(topic: string, level: string, count: number): Promise<Omit<KItem, 'id' | 't'>[]> {
  const want = Math.max(1, Math.round(count));
  const taken = new Set(uniqueItems(allItems()).map(i => nk(i.given)));
  const out: Omit<KItem, 'id' | 't'>[] = [];
  let lastErr: unknown = null;
  for (let round = 0; round < 4 && out.length < want; round++) {
    const need = want - out.length;
    const ask = round === 0 ? need : need + Math.max(2, Math.ceil(need * 0.5));
    const avoid = uniqueItems(allItems()).map(i => i.given).concat(out.map(o => o.given));
    try {
      const raw = await generateText(buildKompPrompt(topic, level, ask, avoid), { json: true, retries: 1, timeoutMs: 70000 });
      out.push(...dedupeMade(parseKompJson(raw), taken));
    } catch (e) { lastErr = e; }
  }
  if (!out.length) throw (lastErr instanceof Error ? lastErr : new Error('هوش مصنوعی ردیف معتبری برنگرداند؛ دوباره تلاش کن.'));
  return out.slice(0, want);
}

/** ورود دستی: متن/JSON گرفته‌شده از هوش مصنوعی بیرونی (حداقل یک پاسخ معتبر در هر ردیف) — با گزارش ردشده‌ها */
export function parseKompImport(raw: string): KompParseReport {
  const r = parseKompReport(raw, 1);
  const items = dedupeMade(r.items, new Set()).slice(0, 40);
  if (!items.length) {
    const why = r.rejected[0] ? ` (${r.rejected[0].given}: ${r.rejected[0].reason})` : '';
    throw new Error(`ردیف معتبری در متن پیدا نشد${why}`);
  }
  return { ...r, items };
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
