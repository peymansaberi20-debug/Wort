/**
 * wiktionary.ts — خواندن اطلاعات یک واژه از de.wiktionary (رایگان، بدون توکن هوش مصنوعی)
 *
 * خروجی: آرتیکل، جمع، Präteritum/Perfekt، Komparativ/Superlativ، تعریف‌های آلمانی و جمله‌های مثال.
 * کاربردها:
 *   • فرم «افزودن واژه» و «ترجمهٔ سریع»: واقعیت‌های دستوری از ویکی‌واژه می‌آید (نه از حافظهٔ مدل)،
 *     و تعریف/مثال‌ها به‌عنوان مادهٔ خام به پرامپت می‌روند (ex = تعریف‌مانند و بلند، ex2 = کاربردی/Redemittel).
 *   • نتیجه در حافظهٔ نشست و localStorage کش می‌شود (جستجوی دوباره = بدون اینترنت).
 * داده‌های ویکی‌واژه تحت مجوز CC BY-SA است (ذکر منبع در «دربارهٔ برنامه»).
 */

import { stripHeadAnnotation } from './conjugation';

export type WiktKind = 'noun' | 'verb' | 'adj' | 'other';

export interface WiktEntry {
  title: string;
  kind: WiktKind;
  art?: 'der' | 'die' | 'das';
  pl?: string;
  prat?: string;
  perf?: string;
  /** Hilfsverb(e) طبق ویکی‌واژه: ['haben'] / ['sein'] / هر دو */
  aux?: ('haben' | 'sein')[];
  /** Partizip II (بدون Hilfsverb) */
  pp?: string;
  komparativ?: string;
  superlativ?: string;
  /** تعریف‌های آلمانی (پاک‌شده از نشانه‌گذاری ویکی) */
  defs: string[];
  /** جمله‌های مثال */
  examples: string[];
  /** مترادف‌ها ({{Synonyme}}) و متضادها ({{Gegenwörter}}) طبق ویکی‌واژه، بدون آرتیکل */
  syn?: string[];
  ant?: string[];
}

const API = 'https://de.wiktionary.org/w/api.php';
const LS_KEY = 'wb_wikt_v3'; // v3: مدخل‌ها syn/ant هم دارند (v2: Hilfsverb)؛ کش قدیمی نادیده گرفته می‌شود
const LS_MAX = 250;
const MEM = new Map<string, WiktEntry[]>();
const FETCH_TIMEOUT_MS = 8000;

const loadLs = (): Record<string, WiktEntry[]> => {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch { return {}; }
};
const saveLs = (key: string, v: WiktEntry[]) => {
  try {
    const all = loadLs();
    all[key] = v;
    const keys = Object.keys(all);
    if (keys.length > LS_MAX) keys.slice(0, keys.length - LS_MAX).forEach(k => delete all[k]);
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch { /* پر بودن حافظه — مهم نیست */ }
};

/** پاک‌کردن نشانه‌گذاری ویکی از یک خط */
const clean = (s: string): string => {
  let t = String(s || '');
  t = t.replace(/<ref[\s\S]*?<\/ref>/gi, '').replace(/<ref[^>]*\/>/gi, '');
  for (let i = 0; i < 6; i++) {
    const n = t.replace(/\{\{[^{}]*\}\}/g, '');
    if (n === t) break;
    t = n;
  }
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/^\s*\[[\d,\s–-]+\]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
};

const field = (block: string, name: string): string => {
  const m = new RegExp(`\\|\\s*${name}\\s*=\\s*([^\\n|}]+)`).exec(block);
  const v = m ? clean(m[1]) : '';
  return v && !/^[—–-]+$/.test(v) && !/fehlt/i.test(v) ? v : '';
};

/** Hilfsverb از قالب: |Hilfsverb=haben / sein / «haben, sein» و نوع دوم |Hilfsverb*= */
const parseAux = (b: string): ('haben' | 'sein')[] => {
  const raw = `${field(b, 'Hilfsverb')} ${field(b, 'Hilfsverb\\*')}`.toLowerCase();
  const out: ('haben' | 'sein')[] = [];
  const re = /\b(haben|sein)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) if (!out.includes(m[1] as 'haben' | 'sein')) out.push(m[1] as 'haben' | 'sein');
  return out;
};

/** «hat» / «ist» / «hat/ist» از فهرست Hilfsverb */
export const auxWord = (aux: readonly string[] | undefined): string =>
  Array.from(new Set((aux || []).map(a => (a === 'sein' ? 'ist' : 'hat')))).join('/');

const AUX_TOKEN = /^(hat|ist|habe|hast|haben|habt|hatte|bin|bist|sind|seid|war)(\/(hat|ist))*$/i;

/** آیا perf با Hilfsverb شروع می‌شود؟ («hat gemacht»، «ist gegangen»، «hat/ist gestanden») */
export const perfHasAux = (perf: string | undefined): boolean => {
  const toks = String(perf || '').trim().split(/\s+/).filter(Boolean);
  return toks.length > 1 && AUX_TOKEN.test(toks[0]);
};

/**
 * اگر Perfekt بدون Hilfsverb است (مثلاً «gemacht» یا «sich gefreut»)، Hilfsverb ویکی‌واژه را جلویش می‌گذارد.
 * اگر Hilfsverb ویکی‌واژه معلوم نیست یا perf خالی/دارای Hilfsverb است، بدون تغییر برمی‌گردد.
 */
export function ensurePerfAux(perf: string | undefined, e: Pick<WiktEntry, 'aux'> | null | undefined, reflexive = false): string {
  const p = String(perf || '').trim();
  if (!p || perfHasAux(p)) return p;
  const a = auxWord(e?.aux);
  if (!a) return p;
  const withSich = reflexive && !/^sich\s/i.test(p) ? `sich ${p}` : p;
  return `${a} ${withSich}`;
}

/** خطوط «:[n] …» بعد از یک سرتیتر مثل {{Bedeutungen}} تا سرتیتر بعدی */
const listAfter = (sec: string, head: string): string[] => {
  const i = sec.indexOf(`{{${head}}}`);
  if (i < 0) return [];
  const out: string[] = [];
  for (const line of sec.slice(i + head.length + 4).split('\n').slice(1)) {
    if (/^\{\{[^}|]+\}\}\s*$/.test(line) || /^=/.test(line)) break;
    if (/^:\s*\[/.test(line)) {
      const c = clean(line.replace(/^:/, ''));
      if (c) out.push(c);
    }
  }
  return out;
};

/** پیوندهای [[…]] خطوط «:[n] …» زیر یک سرتیتر ({{Synonyme}} / {{Gegenwörter}}) — فقط واژه‌های آلمانیِ ساده */
const linksAfter = (sec: string, head: string, max: number): string[] => {
  const i = sec.indexOf(`{{${head}}}`);
  if (i < 0) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const line of sec.slice(i + head.length + 4).split('\n').slice(1)) {
    if (/^\{\{[^}|]+\}\}\s*$/.test(line) || /^=/.test(line)) break;
    if (!/^[:*]\s*\[/.test(line)) continue;
    const re = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const w = m[1].trim();
      const k = w.toLowerCase();
      if (!w || w.includes(':') || w.split(/\s+/).length > 3 || /[()0-9]/.test(w) || seen.has(k)) continue;
      seen.add(k);
      out.push(w);
      if (out.length >= max) return out;
    }
  }
  return out;
};

const parseSection = (title: string, sec: string): WiktEntry[] => {
  const res: WiktEntry[] = [];
  const blocks = sec.split(/\n(?====\s*\{\{Wortart\|)/);
  for (const b of blocks) {
    const w = /\{\{Wortart\|([^|}]+)\|Deutsch\}\}/.exec(b);
    if (!w) continue;
    const wa = w[1].trim();
    const e: WiktEntry = {
      title,
      kind: wa === 'Substantiv' ? 'noun' : wa === 'Verb' ? 'verb' : wa === 'Adjektiv' ? 'adj' : 'other',
      defs: listAfter(b, 'Bedeutungen').filter(d => d.length > 8).slice(0, 3),
      examples: listAfter(b, 'Beispiele')
        .filter(x => x.split(/\s+/).length >= 3 && !/[{}|<>]/.test(x))
        .slice(0, 8),
    };
    const synL = linksAfter(b, 'Synonyme', 8), antL = linksAfter(b, 'Gegenwörter', 6);
    if (synL.length) e.syn = synL;
    if (antL.length) e.ant = antL;
    if (e.kind === 'noun') {
      const g = /\|\s*Genus(?: 1)?\s*=\s*([mfn])/.exec(b);
      if (g) e.art = g[1] === 'm' ? 'der' : g[1] === 'f' ? 'die' : 'das';
      const pl = field(b, 'Nominativ Plural(?: 1)?');
      if (pl) e.pl = pl;
    } else if (e.kind === 'verb') {
      const prat = field(b, 'Präteritum_ich');
      const pp = field(b, 'Partizip II');
      const aux = parseAux(b);
      if (prat) e.prat = prat;
      if (pp) e.pp = pp;
      if (aux.length) e.aux = aux;
      // بدون Hilfsverb معتبر حدس نمی‌زنیم (hat/ist اشتباه بدتر از خالی است)
      if (pp && aux.length) e.perf = `${auxWord(aux)} ${pp}`;
    } else if (e.kind === 'adj') {
      const k = field(b, 'Komparativ');
      const sRaw = field(b, 'Superlativ');
      const s = sRaw ? (/^am\s/i.test(sRaw) ? sRaw : `am ${sRaw}`) : '';
      if (k) e.komparativ = k;
      if (s) e.superlativ = s;
    }
    res.push(e);
  }
  return res;
};

const parsePage = (title: string, text: string): WiktEntry[] => {
  const m = /(^|\n)==\s[^\n=]*\{\{Sprache\|Deutsch\}\}[^\n]*==\s*\n/.exec(text);
  if (!m) return [];
  const rest = text.slice(m.index + m[0].length);
  const next = rest.search(/\n==\s[^=]/);
  return parseSection(title, next >= 0 ? rest.slice(0, next) : rest);
};

/** دریافت پیشاپیش در پس‌زمینه (بی‌صدا) تا هنگام «تکمیل» نتیجه آماده در کش باشد */
export function wiktPrefetch(word: string): void {
  const t = wiktTitle(word);
  if (t.length < 3 || t.length > 40 || !/^[A-Za-zÄÖÜäöüß' -]+$/.test(t)) return;
  void wiktEntries(t).catch(() => null);
}

/** واژه را برای جستجو آماده می‌کند: بدون آرتیکل، sich و توضیح حالت (+A) */
export const wiktTitle = (w: string): string =>
  stripHeadAnnotation(String(w || '').split('\n')[0]) // «warten auf +A» → «warten»
    .replace(/\s*\+\s*(?:a|d|g|akk|dat|gen)\b.*$/i, '')
    .replace(/^(der|die|das)\s+/i, '')
    .replace(/^sich\s+/i, '')
    .trim();

/** همهٔ مدخل‌های آلمانی برای یک واژه (اسم/فعل/صفت…)؛ null = اینترنت در دسترس نبود */
export async function wiktEntries(word: string): Promise<WiktEntry[] | null> {
  const t = wiktTitle(word);
  if (!t || t.length > 60) return [];
  const key = t.toLowerCase();
  const mem = MEM.get(key);
  if (mem) return mem;
  const ls = loadLs()[key];
  if (ls) { MEM.set(key, ls); return ls; }

  const alt = t.charAt(0) === t.charAt(0).toUpperCase() ? t.charAt(0).toLowerCase() + t.slice(1) : t.charAt(0).toUpperCase() + t.slice(1);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = `${API}?action=query&titles=${encodeURIComponent(`${t}|${alt}`)}&redirects=1&prop=revisions&rvprop=content&rvslots=main&format=json&origin=*`;
    const resp = await fetch(url, { signal: ctl.signal });
    if (!resp.ok) return null;
    const j: any = await resp.json();
    if (j?.error) return null; // خطای API (rate limit …) = «نتیجه‌ای نیست» نیست؛ کش نشود
    const pages: any[] = j?.query?.pages ? Object.values(j.query.pages) : [];
    const out: WiktEntry[] = [];
    for (const pg of pages) {
      if (!pg || pg.missing !== undefined) continue;
      const txt: string = pg?.revisions?.[0]?.slots?.main?.['*'] ?? pg?.revisions?.[0]?.['*'] ?? '';
      out.push(...parsePage(String(pg.title || t), txt));
    }
    // مدخل با عنوان دقیقاً مثل ورودی اول
    out.sort((a, b) => Number(b.title === t) - Number(a.title === t));
    MEM.set(key, out);
    if (out.length) saveLs(key, out); // جواب خالی فقط در همین نشست کش می‌شود، نه برای همیشه
    return out;
  } catch { return null; }
  finally { clearTimeout(timer); }
}

/** بهترین مدخل: با آرتیکل/نوع مورد نظر هماهنگ باشد */
export async function wiktEntry(word: string, hint?: { art?: string; kind?: WiktKind }): Promise<WiktEntry | null> {
  const all = await wiktEntries(word);
  if (!all || !all.length) return null;
  const typed = wiktTitle(word);
  const wantNoun = hint?.kind === 'noun' || (!!hint?.art && hint.kind !== 'verb' && hint.kind !== 'adj');
  const pool = hint?.kind ? all.filter(e => e.kind === hint.kind) : wantNoun ? all.filter(e => e.kind === 'noun') : all;
  const list = pool.length ? pool : all;
  return list.find(e => e.title === typed) || list[0];
}

/** مادهٔ خام برای پرامپت (واقعیت‌های تأییدشده + تعریف/مثال) */
export function wiktFactsPrompt(e: WiktEntry | null, depth: 'light' | 'mid' | 'full'): string {
  if (!e || depth === 'light') return '';
  const f: string[] = [];
  if (e.art) f.push(`article: ${e.art}`);
  if (e.pl) f.push(`plural: ${e.pl}`);
  if (e.prat) f.push(`Präteritum (3rd sg): ${e.prat}`);
  if (e.perf) f.push(`Perfekt (3rd sg): ${e.perf}`);
  if (e.komparativ) f.push(`Komparativ: ${e.komparativ}`);
  if (e.superlativ) f.push(`Superlativ: ${e.superlativ}`);
  if (!f.length && (depth === 'mid' || !(e.defs.length || e.examples.length))) return '';
  let s = `\n\nVERIFIED FACTS from de.wiktionary (they override your memory; copy them exactly into the matching JSON keys):\n${f.map(x => '- ' + x).join('\n')}`;
  if (depth === 'full') {
    if (e.defs.length) s += `\n- German definitions (raw, may be fragmentary): ${e.defs.map((d, i) => `[${i + 1}] ${d}`).join(' ')}`;
    if (e.examples.length) s += `\n- Example sentences found there: ${e.examples.slice(0, 5).map((d, i) => `(${i + 1}) ${d}`).join(' ')}`;
    s += `\nExample rules with this material: "ex" = a LONG, definition-like German explanation (1–2 full sentences, CEFR B1–B2) built from the first definition; never a plain example sentence. "ex2" = ONE short practical A1–A2 everyday sentence or spoken Redemittel; you may reuse or simplify one of the wiktionary examples if it is natural and practical, otherwise write your own. Never copy a long literary example as ex2. Keep exFa/ex2Fa/cloze/ans consistent with the final ex/ex2.`;
  }
  return s;
}

/** واقعیت‌های ویکی‌واژه را (اگر هست) روی خروجی مدل می‌نویسد — واقعیت دستوری از ویکی معتبرتر است */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function applyWiktFacts(raw: any, e: WiktEntry | null, target: string): any {
  if (!raw || !e) return raw;
  const reflexive = /^sich\s/i.test(String(target || '').trim());
  if (e.kind === 'noun') {
    if (e.art) raw.art = e.art;
    if (e.pl) raw.pl = e.pl;
  } else if (e.kind === 'verb') {
    if (!reflexive) {
      if (e.prat) raw.prat = e.prat;
      if (e.perf) raw.perf = e.perf;
    }
    // در هر حال (حتی فعل بازتابی): Perfekt بدون Hilfsverb نماند
    if (raw.perf) raw.perf = ensurePerfAux(String(raw.perf), e, reflexive);
  } else if (e.kind === 'adj') {
    if (e.komparativ) raw.komparativ = e.komparativ;
    if (e.superlativ) raw.superlativ = e.superlativ;
  }
  return raw;
}

/** برچسب نوع واژه (فارسی/آلمانی) → نوع مدخل ویکی‌واژه */
export function wiktKindOf(pos?: string): WiktKind | undefined {
  const p = String(pos || '').toLowerCase();
  if (/فعل|verb/.test(p)) return 'verb';
  if (/اسم|nomen|substantiv|noun/.test(p)) return 'noun';
  if (/صفت|adjektiv|adj/.test(p)) return 'adj';
  return undefined;
}

/**
 * بعد از «تکمیل درجا»: mergeCompletion بار اول فقط جاهای خالی را پر می‌کند، پس perf قدیمیِ بدون Hilfsverb می‌ماند.
 * اگر خروجی تازه (که از ویکی‌واژه Hilfsverb گرفته) آن را دارد، فقط perf را کامل می‌کنیم.
 */
export function keepAuxFromWikt<T extends { perf?: string }>(merged: T, got: { perf?: string }): T {
  if (!perfHasAux(merged.perf) && perfHasAux(got.perf)) return { ...merged, perf: got.perf };
  return merged;
}

/** فقط برای تست */
export const wiktParsePage = parsePage;
