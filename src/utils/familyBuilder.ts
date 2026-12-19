/**
 * familyBuilder.ts — «ساخت خانواده» برای واژه‌ای که در خانواده‌ها پیدا نشد
 *
 * ورودی: یک واژهٔ آلمانی (اسم / فعل / صفت). خروجی: نزدیک‌ترین و اصلی‌ترین شکل از دو نوع دیگر.
 * ترتیب منبع برای هر نوع:
 *   ۱) de.wiktionary  (نوع واژهٔ ورودی + فهرست «Abgeleitete Begriffe / Wortbildungen» برای کاندیدها)
 *   ۲) هوش مصنوعی     (فقط برای نوع‌هایی که ویکی‌واژه نداد)
 *   ۳) اگر ویکی‌واژه در دسترس نبود (خطا/تایم‌اوت)، همهٔ کار با هوش مصنوعی
 * هر عضو برچسب منبع دارد (wiktionary | ai | input) تا بعداً بشود موارد هوش مصنوعی را بازبینی کرد.
 */
import { Word } from '../types';
import { generateWithGemini } from './ai';
import { uid } from './storage';

export type FamKind = 'noun' | 'verb' | 'adj';
export type FamSource = 'input' | 'wiktionary' | 'ai';

export interface FamMemberDraft {
  kind: FamKind;
  de: string;        // بدون آرتیکل (اسم با حرف بزرگ)
  art: string;       // der/die/das فقط برای اسم
  pl?: string;
  fa?: string;       // ویکی‌واژهٔ آلمانی فارسی ندارد؛ فقط از هوش مصنوعی می‌آید
  source: FamSource;
}

export interface FamilyDraft {
  input: string;
  inputKind: FamKind | null;
  members: Partial<Record<FamKind, FamMemberDraft>>;
  wiktAvailable: boolean;      // false = ویکی‌واژه خطا/تایم‌اوت داد
  notFoundAnywhere: boolean;   // هیچ منبعی چیزی نداد
}

const WIKT = 'https://de.wiktionary.org/w/api.php';
const TIMEOUT = 6000;

/* ───────────── ابزارهای کوچک ───────────── */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.toLocaleLowerCase('de');
const ARTS: Record<string, string> = { m: 'der', f: 'die', n: 'das' };

/** نرمال‌سازی ورودی: حذف آرتیکل/sich/فاصله */
export const cleanInput = (raw: string): string =>
  (raw || '').trim().replace(/^(der|die|das|sich)\s+/i, '').replace(/\s+/g, ' ').trim();

/* ───────────── de.wiktionary ───────────── */
interface WiktPage {
  title: string;
  kinds: FamKind[];       // Wortart(en) آلمانی همین صفحه
  genus?: string;         // m/f/n
  plural?: string;
  related: string[];      // عنوان‌های لینک‌شده در Abgeleitete Begriffe / Wortbildungen
}

const wiktCache = new Map<string, WiktPage | null>();

export class WiktOffline extends Error {}

/** wikitext یک یا چند صفحه را می‌گیرد؛ صفحهٔ نبوده = null. خطای شبکه → WiktOffline */
async function wiktFetch(titles: string[]): Promise<Map<string, WiktPage | null>> {
  const out = new Map<string, WiktPage | null>();
  const need = titles.filter(t => {
    const hit = wiktCache.get(lower(t));
    if (hit !== undefined) { out.set(lower(t), hit); return false; }
    return true;
  });
  if (!need.length) return out;

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const url =
      `${WIKT}?action=query&titles=${encodeURIComponent(need.join('|'))}&redirects=1` +
      `&prop=revisions&rvprop=content&rvslots=main&format=json&origin=*`;
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new WiktOffline();
    const j: any = await res.json();
    const pages: any[] = j?.query?.pages ? Object.values(j.query.pages) : [];
    const seen = new Set<string>();
    for (const pg of pages) {
      if (!pg || pg.missing !== undefined) continue;
      const txt: string = pg?.revisions?.[0]?.slots?.main?.['*'] ?? pg?.revisions?.[0]?.['*'] ?? '';
      const parsed = parseWikitext(pg.title, txt);
      wiktCache.set(lower(pg.title), parsed);
      out.set(lower(pg.title), parsed);
      seen.add(lower(pg.title));
    }
    // ورودی‌هایی که صفحه نداشتند (یا ریدایرکت شدند) = «نیست»
    for (const t of need) {
      const k = lower(t);
      if (!out.has(k)) {
        const redirected = (j?.query?.redirects || []).find((r: any) => lower(r.from) === k);
        const target = redirected ? out.get(lower(redirected.to)) : undefined;
        out.set(k, target ?? null);
        if (!redirected) wiktCache.set(k, null);
      }
    }
    return out;
  } catch (e) {
    throw new WiktOffline();
  } finally {
    clearTimeout(timer);
  }
}

/** استخراج بخش آلمانی، نوع کلمه، جنس، جمع و لینک‌های مشتق از wikitext ویکی‌واژهٔ آلمانی */
export function parseWikitext(title: string, wt: string): WiktPage | null {
  // فقط بخش آلمانی: از «{{Sprache|Deutsch}}» تا «== ... ({{Sprache|...}}) ==» بعدی
  const start = wt.search(/\{\{Sprache\|Deutsch\}\}/);
  if (start < 0) return null;
  const rest = wt.slice(start);
  const nextLang = rest.slice(5).search(/\n==[^=\n][^\n]*\{\{Sprache\|(?!Deutsch)/);
  const de = nextLang < 0 ? rest : rest.slice(0, nextLang + 5);

  const kinds: FamKind[] = [];
  if (/\{\{Wortart\|Substantiv\|Deutsch\}\}/.test(de)) kinds.push('noun');
  if (/\{\{Wortart\|Verb\|Deutsch\}\}/.test(de)) kinds.push('verb');
  if (/\{\{Wortart\|Adjektiv\|Deutsch\}\}/.test(de)) kinds.push('adj');
  if (!kinds.length) return null;

  const g = de.match(/\|Genus(?: 1)?\s*=\s*([mfn])/);
  const pl = de.match(/\|Nominativ Plural(?: 1)?\s*=\s*([^\n|}]+)/);

  // لینک‌های بخش‌های مشتق‌ها (سرتیترهای {{Abgeleitete Begriffe}} و {{Wortbildungen}})
  const related: string[] = [];
  const secRe = /\{\{(?:Abgeleitete Begriffe|Wortbildungen)\}\}([\s\S]*?)(?=\n\{\{[A-ZÄÖÜ][^}]*\}\}\s*\n|\n==|$)/g;
  let m: RegExpExecArray | null;
  while ((m = secRe.exec(de))) {
    const linkRe = /\[\[([^\]|#:]+)(?:[|#][^\]]*)?\]\]/g;
    let l: RegExpExecArray | null;
    while ((l = linkRe.exec(m[1]))) {
      const t = l[1].trim();
      if (t && !related.includes(t)) related.push(t);
    }
  }
  return {
    title,
    kinds,
    genus: g?.[1],
    plural: pl ? pl[1].replace(/\[\[|\]\]/g, '').trim() : undefined,
    related
  };
}

/* ───────────── انتخاب نزدیک‌ترین کاندید از ویکی‌واژه ───────────── */
/** ریشهٔ ساده برای مقایسه: حروف کوچک، بدون پسوندهای رایج مصدر/اسمی */
const stemOf = (w: string): string =>
  lower(w).replace(/(ungen|ung|keit|heit|lich|isch|bar|ig|er|en|n|e)$/g, '').replace(/ß/g, 'ss');

const shareStem = (a: string, b: string): boolean => {
  const sa = stemOf(a), sb = stemOf(b);
  if (sa.length < 3 || sb.length < 3) return false;
  const n = Math.min(sa.length, sb.length, 5);
  return sa.slice(0, n) === sb.slice(0, n);
};

/** «اصلی‌ترین»: کوتاه‌تر و بدون ترکیب‌های چندجزئی بهتر است */
const score = (cand: string, input: string): number =>
  Math.abs(cand.length - input.length) + (/[-\s]/.test(cand) ? 20 : 0);

function pickCandidate(input: string, kind: FamKind, pages: Map<string, WiktPage | null>, cands: string[]): FamMemberDraft | null {
  const good = cands
    .map(c => ({ c, pg: pages.get(lower(c)) }))
    .filter(x => x.pg && x.pg.kinds.includes(kind) && shareStem(x.c, input))
    .sort((a, b) => score(a.c, input) - score(b.c, input));
  const best = good[0];
  if (!best || !best.pg) return null;
  const pg = best.pg;
  if (kind === 'noun') {
    return { kind, de: cap(pg.title), art: pg.genus ? ARTS[pg.genus] : '', pl: pg.plural, source: 'wiktionary' };
  }
  return { kind, de: lower(pg.title), art: '', source: 'wiktionary' };
}

/* ───────────── هوش مصنوعی ───────────── */
const KIND_LABEL: Record<FamKind, string> = { noun: 'noun (Substantiv)', verb: 'verb (Verb, infinitive)', adj: 'adjective (Adjektiv)' };

const buildAiPrompt = (word: string, inputKind: FamKind | null, need: FamKind[]): string => `You are a careful German lexicographer helping a Persian-speaking learner.
The German word is "${word}"${inputKind ? ` (${KIND_LABEL[inputKind]})` : ' (part of speech unknown: decide it yourself first)'}.
Give the CLOSEST, MOST COMMON and MOST BASIC word-family member for each requested part of speech: ${need.map(k => KIND_LABEL[k]).join(', ')}.
Rules:
- Only real, standard German words (as found in Duden). Never invent words. If a part of speech has no real common form, use null.
- Verb: plain infinitive without "sich" (e.g. "lernen").
- Noun: nominative singular WITHOUT article in "de", article in "art" (der/die/das), plural in "pl". Prefer the most basic noun (e.g. "Lerner"/"Lernen" for lernen; "Schnelligkeit" for schnell).
- Adjective: base form.
- "fa": 1 to 3 Persian equivalents separated by " / ", no explanation.
Return ONLY JSON, no markdown:
{"inputKind":"noun"|"verb"|"adj"|null,
 "noun":{"de":"","art":"","pl":"","fa":""}|null,
 "verb":{"de":"","fa":""}|null,
 "adj":{"de":"","fa":""}|null}
Only include keys for the requested parts of speech, plus "inputKind".`;

function parseAiJson(raw: string): any {
  const t = String(raw || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('پاسخ هوش مصنوعی قابل‌خواندن نبود.');
  return JSON.parse(t.slice(a, b + 1));
}

async function fromAi(word: string, inputKind: FamKind | null, need: FamKind[]): Promise<{ inputKind: FamKind | null; members: Partial<Record<FamKind, FamMemberDraft>> }> {
  const j = parseAiJson(await generateWithGemini(buildAiPrompt(word, inputKind, need), { timeoutMs: 60000, retries: 1 }));
  const members: Partial<Record<FamKind, FamMemberDraft>> = {};
  const ik = (['noun', 'verb', 'adj'] as FamKind[]).includes(j?.inputKind) ? (j.inputKind as FamKind) : inputKind;
  for (const k of need) {
    const x = j?.[k];
    const de = typeof x?.de === 'string' ? x.de.trim() : '';
    if (!de) continue;
    members[k] = k === 'noun'
      ? { kind: k, de: cap(de), art: /^(der|die|das)$/i.test(x.art || '') ? lower(x.art) : '', pl: x.pl || '', fa: x.fa || '', source: 'ai' }
      : { kind: k, de: lower(de), art: '', fa: x.fa || '', source: 'ai' };
  }
  return { inputKind: ik, members };
}

/* ───────────── جریان اصلی ───────────── */
export async function draftFamily(rawQuery: string): Promise<FamilyDraft> {
  const input = cleanInput(rawQuery);
  const draft: FamilyDraft = { input, inputKind: null, members: {}, wiktAvailable: true, notFoundAnywhere: false };
  if (!input) { draft.notFoundAnywhere = true; return draft; }

  const ALL: FamKind[] = ['noun', 'verb', 'adj'];
  let page: WiktPage | null = null;

  /* ۱) ویکی‌واژه: صفحهٔ خود واژه (برای اسم اول با حرف بزرگ، برای بقیه حرف کوچک هم امتحان می‌شود) */
  try {
    const titles = Array.from(new Set([cap(input), lower(input)]));
    const got = await wiktFetch(titles);
    page = titles.map(t => got.get(lower(t))).find(p => !!p) || null;
    if (page) {
      // اگر چند نوع دارد، نوعِ هم‌خوان با شکل ورودی را اول بگیر (-en → فعل، حرف بزرگ → اسم)
      const looksVerb = /(?:en|ern|eln)$/.test(lower(input)) && input === lower(input);
      draft.inputKind = (looksVerb && page.kinds.includes('verb')) ? 'verb'
        : (input[0] === input[0].toUpperCase() && page.kinds.includes('noun')) ? 'noun'
        : page.kinds[0];
      const k = draft.inputKind;
      draft.members[k] = k === 'noun'
        ? { kind: k, de: cap(page.title), art: page.genus ? ARTS[page.genus] : '', pl: page.plural, source: 'input' }
        : { kind: k, de: lower(page.title), art: '', source: 'input' };

      // کاندیدهای دو نوع دیگر از لینک‌های مشتق‌ها
      const cands = page.related.filter(c => shareStem(c, input)).slice(0, 40);
      if (cands.length) {
        const pages = await wiktFetch(cands.flatMap(c => Array.from(new Set([cap(c), lower(c)]))).slice(0, 50));
        for (const kind of ALL) {
          if (kind === draft.inputKind) continue;
          const pick = pickCandidate(input, kind, pages, cands);
          if (pick) draft.members[kind] = pick;
        }
      }
    }
  } catch (e) {
    if (e instanceof WiktOffline) draft.wiktAvailable = false; else throw e;
  }

  /* ۲) هوش مصنوعی برای هرچه هنوز نیست (یا برای همه اگر ویکی‌واژه در دسترس نبود) */
  const missing = ALL.filter(k => !draft.members[k]);
  if (missing.length) {
    try {
      const ai = await fromAi(input, draft.inputKind, missing);
      if (!draft.inputKind) draft.inputKind = ai.inputKind;
      for (const k of missing) if (ai.members[k]) draft.members[k] = ai.members[k];
      // خودِ واژهٔ ورودی اگر هنوز در فهرست نیست و ویکی‌واژه نداشت، به‌عنوان «ورودی» اضافه شود
      if (draft.inputKind && !draft.members[draft.inputKind]) {
        const k = draft.inputKind;
        draft.members[k] = k === 'noun'
          ? { kind: k, de: cap(input), art: '', source: 'ai' }
          : { kind: k, de: lower(input), art: '', source: 'ai' };
      }
    } catch (e) {
      // هوش مصنوعی هم نشد: اگر ویکی‌واژه چیزی داده بود همان را نگه می‌داریم، وگرنه خطا را به UI می‌دهیم
      if (!Object.keys(draft.members).length) throw e;
    }
  }

  draft.notFoundAnywhere = !Object.keys(draft.members).length;
  return draft;
}

/* ───────────── تبدیل پیش‌نویس به واژه‌های برنامه ───────────── */
const NOUN_POS = 'اسم', VERB_POS = 'فعل', ADJ_POS = 'صفت';

/** خط «خانواده واژگانی:» به همان فرمتی که parseFamily برنامه می‌خواند */
export function familyNotesLine(d: FamilyDraft): string {
  const g = (m?: FamMemberDraft) => (m ? `${m.art ? m.art + ' ' : ''}${m.de}${m.fa ? ` (${m.fa})` : ''}` : '');
  const parts: string[] = [];
  if (d.members.noun) parts.push(`اسم: ${g(d.members.noun)}`);
  if (d.members.verb) parts.push(`فعل مرتبط: ${g(d.members.verb)}`);
  if (d.members.adj) parts.push(`صفت مرتبط: ${g(d.members.adj)}`);
  return parts.length ? `خانواده واژگانی: ${parts.join(' | ')}` : '';
}

/** Word کامل با مقدار پیش‌فرض؛ واژه‌های بدون ترجمهٔ فارسی needsFull می‌گیرند تا بعداً با «تکمیل» پر شوند */
export function draftToWords(d: FamilyDraft, existing: Word[], cat = ''): Word[] {
  const line = familyNotesLine(d);
  const have = new Set(existing.map(w => `${lower(w.de)}|${w.art || ''}`));
  const out: Word[] = [];
  const now = Date.now();
  (['verb', 'noun', 'adj'] as FamKind[]).forEach(k => {
    const m = d.members[k];
    if (!m) return;
    if (have.has(`${lower(m.de)}|${m.art || ''}`) || have.has(`${lower(m.de)}|`)) return; // از قبل در واژگان هست
    out.push({
      id: uid(), de: m.de, art: m.art || '', fa: m.fa || '', syn: '', synFa: '', ant: '', antFa: '',
      pl: m.pl || '', pos: k === 'noun' ? NOUN_POS : k === 'verb' ? VERB_POS : ADJ_POS,
      lvl: '', ex: '', exFa: '', ex2: '', ex2Fa: '', conj: '', prat: '', perf: '', sep: '',
      cat, cloze: '', ans: '', acc: [], tags: '',
      notes: line,
      needsFull: true,
      img: '', added: now, last: 0, due: 0, ivl: 0, ease: 2.5, stage: 0, ok: 0, bad: 0, res: ''
    } as Word);
  });
  return out;
}
