/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * exampleBank.ts — «مثال‌های بیشتر» برای یک واژه
 *
 * ترتیب منبع (طبق درخواست):
 *   ۱) بانک آفلاین: بستهٔ جمله‌های Tatoeba (سریع، بدون اینترنت و بدون هوش مصنوعی)
 *   ۲) ویکی‌واژهٔ آلمانی (de.wiktionary) — اگر در بانک نبود یا کاربر بیشتر خواست
 *   ۳) هوش مصنوعی — فقط وقتی کاربر خودش بخواهد
 *
 * ترجمهٔ فارسی: اول از حافظهٔ مشترک (aiCache → Firestore ai_bank)؛ اگر نبود، یک‌بار با هوش مصنوعی
 * ساخته و برای همیشه ذخیره می‌شود تا برای همهٔ کاربران (بدون تماس دوباره) نمایش داده شود.
 * کلید ترجمه همان ('tr', [جمله]) است که TatoebaMeta هم استفاده می‌کند، پس ترجمه‌های قبلی هم مشترک‌اند.
 */
import { getTrEngine, translateLines, type AiLines } from './faTranslate';
import type { Word } from '../types';
import { loadTatoebaPack, tokensOf, wordForms, type TatPack, type TatLevel } from './tatoebaPack';
import { splitConj, stripHeadAnnotation } from './conjugation';
import { wiktEntry, wiktKindOf } from './wiktionary';
import { getExplain, saveExplain } from './aiCache';
import { generateText, hasApiKey } from './aiProvider';

export type ExampleSource = 'tatoeba' | 'wiktionary' | 'ai';

export interface ExampleItem {
  /** شناسهٔ یکتا برای کلید React */
  key: string;
  de: string;
  /** ترجمهٔ فارسی اگر از قبل می‌دانیم (مثلاً مثال‌های هوش مصنوعی) */
  fa?: string;
  source: ExampleSource;
  /** شناسهٔ جمله در Tatoeba */
  tid?: number;
  /** لینک منبع برای ذکر مجوز */
  url?: string;
}

const PRON = new Set(['ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'sich', 'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine']);
const LEVELS: TatLevel[] = ['A1', 'A2', 'B1', 'B2'];

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const norm = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const key = (s: string) => norm(s).toLowerCase().replace(/[.!?…]+$/g, '');

/** واژهٔ پایه بدون آرتیکل/توضیح */
export const baseOf = (w: Word): string => {
  let de = '';
  try { de = stripHeadAnnotation(String(w.de || '')) || String(w.de || ''); } catch { de = String(w.de || ''); }
  return de.replace(/\s*[（(][^)）]*[)）]\s*/g, ' ').replace(/^(der|die|das|sich)\s+/i, '').trim();
};

/** شکل‌های صرفی دقیق‌تر از wordForms: از فیلدهای خود واژه (conj/prat/perf/pl/komparativ/superlativ) هم می‌خواند */
export const exampleForms = (w: Word): string[] => {
  const forms = new Set<string>(wordForms(w));
  const add = (t: string) => { if (t.length >= 3 && !PRON.has(t)) forms.add(t); };
  const tok = (s: unknown) => tokensOf(String(s || ''));
  const isVerb = /فعل|verb/i.test(String(w.pos || '')) || (!w.art && /(en|ern|eln)$/.test(baseOf(w).toLowerCase()));

  if (isVerb) {
    // حال: ich|du|er|wir|ihr|sie
    let parts: string[] = [];
    try { parts = splitConj(String(w.conj || '')); } catch { parts = []; }
    const sep = String(w.sep || '').trim().toLowerCase();
    const prefix = sep && sep !== '-' && /^[a-zäöüß]+$/.test(sep) ? sep : '';
    parts.forEach(p => tok(p).forEach(t => { if (t !== prefix) add(t); }));
    // گذشته (Präteritum): ging → ging, gingst, gingen, gingt
    tok(w.prat).forEach(t => {
      if (t === prefix || PRON.has(t)) return;
      add(t);
      if (t.endsWith('e')) { add(t + 'n'); add(t + 'st'); add(t + 't'); }
      else { add(t + 'en'); add(t + 'st'); add(t + 't'); }
    });
    // Partizip II: آخرین کلمهٔ Perfekt («ist gegangen» → gegangen)
    const pt = tok(w.perf);
    if (pt.length) add(pt[pt.length - 1]);
  } else {
    // جمع و درجات صفت
    tok(w.pl).forEach(t => add(t));
    tok(w.komparativ).forEach(t => add(t));
    tok(w.superlativ).forEach(t => add(t));
  }
  return Array.from(forms);
};

/** پیشوند جداشدنی (اگر واژه جداشدنی است) برای سخت‌گیری روی تطبیق */
const sepPrefixOf = (w: Word): string => {
  const sep = String(w.sep || '').trim().toLowerCase();
  return sep && sep !== '-' && /^[a-zäöüß]+$/.test(sep) ? sep : '';
};

/** جمله‌های بستهٔ آفلاین که واژه را دارند؛ نزدیک به سطح واژه و کوتاه‌تر اول */
export const findInPack = (pack: TatPack, w: Word, skip: Set<string>): ExampleItem[] => {
  const forms = exampleForms(w);
  if (!forms.length) return [];
  const isNoun = !!w.art || /اسم|noun/i.test(String(w.pos || ''));
  const prefix = sepPrefixOf(w);
  const hit = new Set<number>();
  forms.forEach(f => (pack.byToken.get(f) || []).forEach(i => hit.add(i)));
  const base = LEVELS.includes(w.lvl as TatLevel) ? LEVELS.indexOf(w.lvl as TatLevel) : w.lvl === 'C1' || w.lvl === 'C2' ? 3 : 1;
  const capForms = new Set(forms.map(cap));
  const out: { i: number; score: number }[] = [];
  hit.forEach(i => {
    const s = pack.sentences[i];
    if (skip.has(key(s.text))) return;
    // اسم‌ها باید با حرف بزرگ بیایند (Essen ≠ essen)
    if (isNoun) {
      const raw = s.text.match(/[A-Za-zÄÖÜäöüß]+/g) || [];
      if (!raw.some(t => capForms.has(t))) return;
    }
    // فعل جداشدنی: پیشوند هم باید در جمله باشد
    if (prefix && !tokensOf(s.text).includes(prefix) && !tokensOf(s.text).some(t => t.startsWith(prefix) && t.length > prefix.length + 2)) return;
    const n = s.text.split(/\s+/).length;
    out.push({ i, score: Math.abs(LEVELS.indexOf(s.level) - base) * 100 + n });
  });
  out.sort((a, b) => a.score - b.score || a.i - b.i);
  return out.map(o => {
    const s = pack.sentences[o.i];
    return { key: `t${s.id}`, de: s.text, source: 'tatoeba' as const, tid: s.id, url: `https://tatoeba.org/sentences/show/${s.id}` };
  });
};

/** مثال‌های آفلاین (Tatoeba). null = بسته هنوز ساخته/لود نشده */
export async function tatoebaExamples(w: Word, skip: Set<string>): Promise<ExampleItem[] | null> {
  const pack = await loadTatoebaPack();
  if (!pack) return null;
  return findInPack(pack, w, skip);
}

/** مثال‌های de.wiktionary؛ کوتاه‌ترها اول و بدون تکراری */
export async function wiktionaryExamples(w: Word, skip: Set<string>): Promise<ExampleItem[]> {
  const base = baseOf(w);
  if (!base) return [];
  const e = await wiktEntry(base, { art: w.art || undefined, kind: wiktKindOf(w.pos) }).catch(() => null);
  if (!e || !e.examples?.length) return [];
  const seen = new Set(skip);
  const out: ExampleItem[] = [];
  for (const ex of e.examples) {
    const t = norm(String(ex || ''));
    if (t.length < 8 || t.length > 170 || seen.has(key(t))) continue;
    seen.add(key(t));
    out.push({ key: `w${out.length}_${key(t).slice(0, 24)}`, de: t, source: 'wiktionary', url: `https://de.wiktionary.org/wiki/${encodeURIComponent(e.title || base)}` });
  }
  return out.sort((a, b) => a.de.length - b.de.length);
}

const parseJsonArray = (raw: string): any[] => {
  const t = String(raw || '').replace(/```json|```/gi, '').trim();
  const a = t.indexOf('['); const b = t.lastIndexOf(']');
  if (a < 0 || b <= a) return [];
  try { const j = JSON.parse(t.slice(a, b + 1)); return Array.isArray(j) ? j : []; } catch { return []; }
};

/**
 * سه مثال تازه از هوش مصنوعی (با ترجمهٔ فارسی). هر «دسته» (batch) یک‌بار ساخته و در حافظهٔ مشترک
 * ذخیره می‌شود؛ کاربر بعدی همان دسته را بدون تماس با هوش مصنوعی می‌گیرد.
 */
export async function aiExamples(w: Word, batch: number, avoid: string[]): Promise<ExampleItem[]> {
  const base = baseOf(w);
  const lvl = LEVELS.includes(w.lvl as TatLevel) ? w.lvl : 'B1';
  const cached = await getExplain<{ de: string; fa: string }[]>('exmore', [w.art || '', base, lvl, batch]);
  let rows = Array.isArray(cached) ? cached : null;
  if (!rows) {
    if (!hasApiKey()) throw new Error('برای مثال با هوش مصنوعی، کلید را در تنظیمات وارد کن.');
    const avoidTxt = avoid.slice(0, 8).map(s => `- ${s}`).join('\n');
    const prompt = `Write 3 NEW natural German example sentences that use the word "${w.art ? w.art + ' ' : ''}${base}" (Persian meaning: ${w.fa || '—'}). CEFR level ${lvl}, 5–14 words each, three different everyday contexts, correct grammar. Use the word in the sentence in an inflected form if natural.${avoidTxt ? `\nDo NOT repeat or paraphrase these sentences:\n${avoidTxt}` : ''}\nReturn ONLY a JSON array: [{"de":"German sentence","fa":"natural Persian translation"}]`;
    const raw = await generateText(prompt, { json: true, timeoutMs: 30000, retries: 1 });
    rows = parseJsonArray(raw)
      .map((r: any) => ({ de: norm(String(r?.de || '')), fa: norm(String(r?.fa || '')) }))
      .filter(r => r.de.length >= 8);
    if (!rows.length) throw new Error('مثالی برنگشت؛ دوباره امتحان کن.');
    saveExplain('exmore', [w.art || '', base, lvl, batch], rows);
    rows.forEach(r => { if (r.fa) saveExplain('tr', [r.de], r.fa); });
  }
  return rows.map((r, i) => ({ key: `a${batch}_${i}`, de: r.de, fa: r.fa || undefined, source: 'ai' as const }));
}

/** ترجمه از حافظهٔ مشترک؛ بدون هوش مصنوعی. null اگر نبود. */
export async function cachedTranslation(de: string): Promise<string | null> {
  const v = await getExplain<string>('tr', [de]);
  return typeof v === 'string' && v ? v : null;
}

/** ترجمه: اول حافظهٔ مشترک، وگرنه یک‌بار هوش مصنوعی و ذخیره برای همیشه (برای همهٔ کاربران) */
export async function translateOnce(de: string): Promise<string> {
  const hit = await cachedTranslation(de);
  if (hit) return hit;
  if (!hasApiKey()) throw new Error('برای ترجمه، کلید هوش مصنوعی را در تنظیمات وارد کن.');
  const raw = await generateText(
    `Translate this German sentence into natural Persian (Farsi). Return ONLY the Persian translation, nothing else.\n\n${de}`,
    { timeoutMs: 30000, retries: 1 }
  );
  const out = String(raw || '').trim().replace(/^["«“]+|["»”]+$/g, '');
  if (!out) throw new Error('ترجمه‌ای برنگشت.');
  saveExplain('tr', [de], out);
  return out;
}

const aiSingle: AiLines = async ([de]) => new Map([[de, await translateOnce(de)]]);
const engineMemo = new Map<string, string>();

/** ترجمهٔ یک جمله طبق «موتور ترجمه»ی تنظیمات؛ ترجمهٔ ذخیره‌شدهٔ قبلی همیشه اول استفاده می‌شود. */
export async function translateByEngine(de: string): Promise<string> {
  const saved = await cachedTranslation(de);
  if (saved) return saved;
  // نتیجهٔ گوگل وارد حافظهٔ مشترک نمی‌شود (آن حافظه مخصوص ترجمهٔ هوش مصنوعی است)
  const key = `${getTrEngine()}|${de}`;
  const out = engineMemo.get(key) || (await translateLines([de], aiSingle)).get(de);
  if (!out) throw new Error('ترجمه‌ای برنگشت.');
  engineMemo.set(key, out);
  return out;
}

/** ترجمهٔ یک واژه/عبارت به‌صورت فرهنگ‌لغتی (مترجم جمله‌ای برای sofern اشتباه می‌دهد) */
export async function translateTerm(de: string): Promise<string> {
  const saved = await getExplain<string>('trterm', [de]);
  if (typeof saved === 'string' && saved) return saved;
  if (!hasApiKey() || de.split(/\s+/).length > 5) return translateByEngine(de);
  const raw = await generateText(
    `You are a German-Persian dictionary. Give the 1-3 most important Persian equivalents of the German word or expression "${de}" (function words such as conjunctions must keep their grammatical meaning), ordered by importance, separated by " / ". Return ONLY the Persian text.`,
    { timeoutMs: 30000, retries: 1 }
  );
  const out = String(raw || '').trim().replace(/^["«“]+|["»”]+$/g, '');
  if (!out) return translateByEngine(de);
  saveExplain('trterm', [de], out);
  return out;
}

/** جمله‌هایی که از قبل در خود واژه هست (برای تکراری‌نبودن) */
export const existingKeys = (w: Word): Set<string> =>
  new Set([w.ex, w.ex2].filter(Boolean).map(s => key(String(s))));
