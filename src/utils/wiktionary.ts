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

import { splitConj, stripHeadAnnotation } from './conjugation';
import { healReflexiveConj, normalizeConj } from './german';

export type WiktKind = 'noun' | 'verb' | 'adj' | 'other';

export interface WiktRekt { prep: string; kase: 'A' | 'D' | 'G' }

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
  /** Präsens شش‌شخصه: «gehe|gehst|geht|gehen|geht|gehen» (فعل جداشدنی: «rufe an|…»). فقط وقتی شکل کامل و قابل‌اعتماد بود */
  conj?: string;
  /** پیشوند جداشدنی طبق ویکی‌واژه (از شکل ich: «rufe an» → an) */
  sep?: string;
  /** Konjunktiv II، شکل ich («ginge»؛ جداشدنی «riefe an») */
  /** Rektion طبق «Charakteristische Wortkombinationen» (فقط الگوهای صریح مثل «auf jemanden/etwas warten») — چک ثانویه، نه منبع اصلی */
  rekt?: WiktRekt[];
  konj2?: string;
  /** Imperativ du / ihr («geh» ، «geht»؛ جداشدنی «ruf an» ، «ruft an») */
  impDu?: string;
  impIhr?: string;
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
const LS_KEY = 'wb_wikt_v6'; // v4: مدخل‌ها conj (Präsens) هم دارند؛ v3: syn/ant، v2: Hilfsverb — کش قدیمی نادیده گرفته می‌شود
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

/** نخستین شکل از «backt, bäckt» یا «a/b»؛ علامت «!» امر هم حذف می‌شود */
const firstVariant = (s: string): string =>
  String(s || '').split(/\s*[,;/]\s*/)[0].replace(/!+$/, '').replace(/\s+/g, ' ').trim();

const VOWEL_CH = /[aeiouäöüy]/i;

/** ihr-Form از ریشهٔ مصدر (ریشهٔ مصدر + t/et) — فقط وقتی «Imperativ Plural» در ویکی‌واژه نبود (مثلاً افعال وجهی) */
const ihrFromInfinitive = (main: string): string => {
  const stem = /(eln|ern)$/.test(main) ? main.slice(0, -1) : /en$/.test(main) ? main.slice(0, -2) : main.slice(0, -1);
  if (stem.length < 2) return '';
  const last = stem.slice(-1).toLowerCase();
  const prev = stem.slice(-2, -1).toLowerCase();
  let needE = last === 'd' || last === 't';
  if (!needE && (last === 'm' || last === 'n')) {
    needE = !VOWEL_CH.test(prev) && !'lrmn'.includes(prev) && !(prev === 'h' && VOWEL_CH.test(stem.slice(-3, -2)));
  }
  return stem + (needE ? 'et' : 't');
};

const FORM_OK = /^[A-Za-zÄÖÜäöüß]+( [A-Za-zÄÖÜäöüß]+)?$/;

/**
 * Präsens شش‌شخصه. ویکی‌واژه فقط ich/du/er را در قالب دارد؛ wir/sie همان مصدرند (جز sein → sind)
 * و ihr از «Imperativ Plural» می‌آید. اگر چیزی کامل/قطعی نبود null برمی‌گردد (حدس نمی‌زنیم).
 */
const buildConj = (title: string, ich: string, du: string, er: string, impPl: string): { conj: string; sep: string } | null => {
  if (!ich || !du || !er || !title || /\s/.test(title) || !/^[a-zäöüß]/.test(title)) return null;
  const ti = ich.split(' ');
  if (ti.length > 2) return null;
  const particle = ti.length === 2 ? ti[1] : '';
  const shapeOk = (f: string) => { const t = f.split(' '); return particle ? t.length === 2 && t[1] === particle : t.length === 1; };
  if (!shapeOk(du) || !shapeOk(er)) return null;
  let main = title;
  if (particle) {
    if (!main.startsWith(particle) || main.length - particle.length < 3) return null;
    main = main.slice(particle.length);
  }
  if (!/n$/.test(main)) return null;
  const withP = (v: string) => (particle ? `${v} ${particle}` : v);
  const isSein = main === 'sein' && /^bin\b/.test(ich);
  const wir = withP(isSein ? 'sind' : main);
  let ihr = '';
  if (isSein) ihr = withP('seid');
  else {
    const ip = firstVariant(impPl);
    if (ip && shapeOk(ip) && ip.slice(0, 2).toLowerCase() === main.slice(0, 2).toLowerCase()) ihr = ip;
    else { const r = ihrFromInfinitive(main); if (r) ihr = withP(r); }
  }
  const forms = [ich, du, er, wir, ihr, wir];
  if (forms.some(f => !f || !FORM_OK.test(f))) return null;
  return { conj: forms.join('|'), sep: particle };
};

/* ───────── Rektion از «Charakteristische Wortkombinationen» ─────────
 * ویکی‌واژه برای Rektion فیلد ساختاریافته ندارد؛ این بخش متن آزادِ ویراستارهاست. پس فقط الگوی صریح
 * «[حرف اضافه] jemanden|jemandem|jemandes|etwas» کنار خودِ فعل خوانده می‌شود و هر چیز مبهم (مثلاً «auf etwas»
 * بدون jemanden/jemandem) نادیده می‌ماند. نتیجه فقط برای تأیید/هشدار است، نه جایگزین داده‌های برنامه. */
const PREP_FIXED: Record<string, 'A' | 'D'> = { für: 'A', gegen: 'A', um: 'A', durch: 'A', ohne: 'A', mit: 'D', von: 'D', aus: 'D', bei: 'D', nach: 'D', zu: 'D' };
const PREP_WECHSEL = ['an', 'auf', 'in', 'über', 'unter', 'vor', 'hinter', 'neben', 'zwischen'];
const OBJ_CASE: Record<string, 'A' | 'D' | 'G' | ''> = { jemanden: 'A', jemandem: 'D', jemandes: 'G', etwas: '', jemand: '' };

export const rektionFromLines = (lines: string[], title: string): WiktRekt[] => {
  const bare = String(title || '').toLowerCase();
  const out: WiktRekt[] = [];
  const add = (r: WiktRekt) => { if (!out.some(o => o.prep === r.prep && o.kase === r.kase)) out.push(r); };
  const preps = [...Object.keys(PREP_FIXED), ...PREP_WECHSEL].join('|');
  const re = new RegExp(`(?:^|[^a-zäöüß])(${preps})\\s+((?:jemand(?:en|em|es)?|etwas)(?:\\s*/\\s*(?:jemand(?:en|em|es)?|etwas))*)(?![a-zäöüß])`, 'gi');
  for (const raw of lines) {
    const line = String(raw || '').replace(/^\[[^\]]*\]\s*/, '');
    for (const seg of line.split(/[;,]/)) {
      const t = seg.toLowerCase();
      if (!bare || !t.includes(bare)) continue; // Segment muss den Infinitiv enthalten (sonst evtl. Substantiv-Kollokation)
      let m: RegExpExecArray | null;
      re.lastIndex = 0;
      while ((m = re.exec(t))) {
        const prep = m[1];
        const objs = m[2].split('/').map(x => x.trim());
        const cases = [...new Set(objs.map(o => OBJ_CASE[o]).filter(Boolean))] as ('A' | 'D' | 'G')[];
        if (PREP_FIXED[prep]) add({ prep, kase: PREP_FIXED[prep] });
        else if (cases.length === 1) add({ prep, kase: cases[0] }); // Wechselpräposition: nur wenn jemanden/jemandem eindeutig
      }
    }
  }
  return out.slice(0, 3);
};

export type RektStatus =
  | { status: 'silent' }
  | { status: 'confirmed' }
  | { status: 'differs'; cands: WiktRekt[] }
  | { status: 'suggest'; cands: WiktRekt[] };

/** مقایسهٔ Rektion فعلیِ برنامه (prep/kase، kase ممکن است A/D باشد) با ویکی‌واژه */
export function compareRektion(current: { prep: string; kase: string } | null | undefined, cands: WiktRekt[] | undefined): RektStatus {
  if (!cands || !cands.length) return { status: 'silent' };
  if (!current || !(current.prep || current.kase)) return { status: 'suggest', cands };
  const ok = cands.some(c => c.prep === (current.prep || '').toLowerCase() && String(current.kase).toUpperCase().split('/').includes(c.kase));
  return ok ? { status: 'confirmed' } : { status: 'differs', cands };
}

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
      // Präsens: ich/du/er از قالب؛ wir/sie از مصدر؛ ihr از Imperativ Plural (شکل ناقص → conj نمی‌سازیم)
      const c = buildConj(
        title,
        firstVariant(field(b, 'Präsens_ich')),
        firstVariant(field(b, 'Präsens_du')),
        firstVariant(field(b, 'Präsens_er[^=|\\n]*')),
        firstVariant(field(b, 'Imperativ Plural'))
      );
      if (c) { e.conj = c.conj; if (c.sep) e.sep = c.sep; }
      // Konjunktiv II (ich) و Imperativ: فقط شکل‌های هم‌قالب با پیشوند جداشدنی (تک‌کلمه یا «فعل + ذره»)
      const part = c?.sep || '';
      const tailOk = (f: string) => {
        if (!f || !FORM_OK.test(f)) return false;
        const t = f.split(' ');
        return part ? t.length === 2 && t[1] === part : t.length === 1;
      };
      const rk = rektionFromLines(listAfter(b, 'Charakteristische Wortkombinationen'), title);
      if (rk.length) e.rekt = rk;
      const k2 = firstVariant(field(b, 'Konjunktiv II_ich'));
      if (tailOk(k2)) e.konj2 = k2;
      const iDu = firstVariant(field(b, 'Imperativ Singular'));
      const iIhr = firstVariant(field(b, 'Imperativ Plural'));
      if (tailOk(iDu)) e.impDu = iDu;
      if (tailOk(iIhr)) e.impIhr = iIhr;
    } else if (e.kind === 'adj') {
      const k = field(b, 'Komparativ');
      const sRaw = field(b, 'Superlativ');
      const s = sRaw ? (/^am\s/i.test(sRaw) ? sRaw : `am ${sRaw}`) : '';
      if (k) e.komparativ = k;
      if (s) e.superlativ = s;
    }
    res.push(e);
  }
  // دو مدخل فعل با صرف‌های متفاوت در یک صفحه (مثل umfahren جداشدنی/ناجداشدنی): کدام مال این واژه است معلوم نیست → حدس نمی‌زنیم
  const vc = res.filter(x => x.kind === 'verb' && x.conj);
  if (new Set(vc.map(x => x.conj)).size > 1) vc.forEach(x => { delete x.conj; delete x.sep; });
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
  if (e.conj) f.push(`Präsens, JSON key "conj" (ich|du|er/sie/es|wir|ihr|sie/Sie; a reflexive verb gets its reflexive pronoun added to every form): ${e.conj}`);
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
    // Präsens: خالی → پر می‌شود؛ با ویکی‌واژه فرق دارد → اصلاح می‌شود. جداشدنی/بازتابی: فقط با شکل کامل (حدس نمی‌زنیم)
    const curConj = String(raw.conj || '').trim();
    const wc = wiktConjFor(e, target, String(raw.sep || ''), !curConj);
    if (wc) {
      if (!curConj || conjDiffers(curConj, wc)) {
        raw.conj = wc;
        if (!String(raw.sep || '').trim() && e.sep) raw.sep = e.sep;
      }
      markWiktConj(String(raw.conj));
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

/** conjهایی که در همین نشست از ویکی‌واژه نشسته‌اند (برای تشخیص اینکه got.conj تأییدشده است) */
const WIKT_CONJ = new Set<string>();
const markWiktConj = (c: string) => { WIKT_CONJ.add(c); WIKT_CONJ.add(normalizeConj(c)); };

const REFL_PRON = /\b(mich|dich|sich|uns|euch)\b/gi;
const conjCore = (c: string): string =>
  splitConj(c).map(f => f.toLowerCase().replace(REFL_PRON, ' ').replace(/\s+/g, ' ').trim()).join('|');

/** آیا جدول ذخیره‌شده با ویکی‌واژه فرق دارد؟ (بدون در نظر گرفتن حروف بزرگ/کوچک و ضمیر بازتابی؛ جدول ناقص هم «فرق دارد») */
export const conjDiffers = (current: string, wiktConj: string): boolean =>
  !!String(current || '').trim() && !!wiktConj && conjCore(current) !== conjCore(wiktConj);

/**
 * conj نهایی برای یک واژهٔ برنامه از روی مدخل ویکی‌واژه (با ضمیر بازتابی و پیشوند جداشدنی) یا '' اگر شکل کامل/سازگار نبود.
 * پیشوند جداشدنی واژه با ویکی‌واژه نخواند → حدس نمی‌زنیم. واژه بدون پیشوند ولی ویکی‌واژه جداشدنی →
 * فقط با allowAddSep (وقتی خودِ جدول خالی است و پر می‌شود).
 */
export function wiktConjFor(
  e: Pick<WiktEntry, 'kind' | 'conj' | 'sep'> | null | undefined,
  de: string,
  sep = '',
  allowAddSep = false
): string {
  if (!e || e.kind !== 'verb' || !e.conj) return '';
  const mine = String(sep || '').trim().toLowerCase();
  const theirs = String(e.sep || '').trim().toLowerCase();
  if (mine && mine !== theirs) return '';
  if (!mine && theirs && !allowAddSep) return '';
  const reflexive = /^sich\s/i.test(String(de || '').trim());
  return reflexive ? healReflexiveConj(e.conj, de, theirs) : e.conj;
}

/**
 * بعد از «تکمیل درجا»: mergeCompletion بار اول فقط جاهای خالی را پر می‌کند، پس perf قدیمیِ بدون Hilfsverb
 * و Präsensِ قدیمی (خالی/ناقص/متفاوت با ویکی‌واژه) می‌ماند. اگر خروجی تازه از ویکی‌واژه آمده، آن‌ها را اصلاح می‌کنیم.
 */
export function keepAuxFromWikt<T extends { perf?: string; conj?: string; sep?: string }>(merged: T, got: { perf?: string; conj?: string; sep?: string }): T {
  let out = merged;
  if (!perfHasAux(out.perf) && perfHasAux(got.perf)) out = { ...out, perf: got.perf };
  if (got.conj && WIKT_CONJ.has(got.conj) && out.conj !== got.conj) {
    const a = String(out.sep || '').trim().toLowerCase(), b = String(got.sep || '').trim().toLowerCase();
    if (!a || a === b) out = { ...out, conj: got.conj, sep: out.sep || got.sep };
  }
  return out;
}

/** فقط برای تست */
export const wiktParsePage = parsePage;
