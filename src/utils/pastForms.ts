/**
 * Präteritum و Perfekt برای هر ۶ شخص (ich, du, er/sie/es, wir, ihr, sie/Sie).
 * هر دو از شکل سوم‌شخص ذخیره‌شده (prat / perf) به‌طور قطعی ساخته می‌شوند — قاعده ثابت است، حدس نیست:
 *  • Präteritum: ich = er؛ پایانه‌ها du -st/-est، wir -n/-en، ihr -t/-et، sie -n/-en (ضعیف: بر پایهٔ «…te»، قوی: بر پایهٔ ریشه).
 *  • Perfekt: Hilfsverb صرف می‌شود (habe/hast/hat/haben/habt/haben — bin/bist/ist/sind/seid/sind) + Partizip II ثابت.
 * فعل جداشدنی: ذره آخر می‌ماند («riefst an»)؛ بازتابی: ضمیر هر شخص (mich/dich/sich/uns/euch/sich).
 * ورودی نامعتبر/مبهم → null (چیزی حدس زده نمی‌شود).
 */

export const REFLEXIVE_PRONOUNS = ['mich', 'dich', 'sich', 'uns', 'euch', 'sich'];

const PRON = new Set(['ich', 'er', 'sie', 'es', 'er/sie/es', 'sie/er/es']);
const WORD = /^[A-Za-zÄÖÜäöüß]+$/;

/** نخستین شکل از «a/b» یا «a, b» */
const first = (s: string): string => String(s || '').split(/\s*[,;/]\s*/)[0].trim();

export interface PratPerson {
  /** هستهٔ شکل (بدون پایانهٔ شخصی) — همان که قرمزِ تغییر ریشه رویش می‌افتد */
  core: string;
  /** پایانهٔ شخصی منظم (آبی): '', 'st', 'est', 'n', 'en', 't', 'et' */
  ending: string;
  /** بعد از فعل: « an» (ذره) یا « mich» (بازتابی) یا ترکیب؛ با فاصلهٔ ابتدایی یا '' */
  rest: string;
}

export function pratSix(prat: string): PratPerson[] | null {
  const raw = first(prat);
  if (!raw) return null;
  const toks = raw.split(/\s+/);
  while (toks.length > 1 && PRON.has(toks[0].toLowerCase())) toks.shift();
  const core = toks[0];
  if (!WORD.test(core) || core.length < 2) return null;
  const tail = toks.slice(1);
  if (tail.some(t => !WORD.test(t))) return null;

  const lower = core.toLowerCase();
  const weak = /e$/.test(lower); // machte, arbeitete, wurde
  const dt = /[dt]$/.test(lower);
  const sx = /[sßxz]$/.test(lower);
  let ends: string[];
  if (weak) ends = ['', 'st', '', 'n', 't', 'n'];
  else if (lower === 'war') ends = ['', 'st', '', 'en', 't', 'en']; // war – warst – waren – wart
  else ends = ['', dt || sx ? 'est' : 'st', '', 'en', dt ? 'et' : 't', 'en'];

  return ends.map((ending, i) => ({
    core,
    ending,
    rest: tail.length ? ' ' + tail.map(t => (t.toLowerCase() === 'sich' ? REFLEXIVE_PRONOUNS[i] : t)).join(' ') : ''
  }));
}

const HABEN = ['habe', 'hast', 'hat', 'haben', 'habt', 'haben'];
const SEIN = ['bin', 'bist', 'ist', 'sind', 'seid', 'sind'];

export interface PerfektPerson {
  /** Hilfsverب(ها) صرف‌شده: [{word:'habe', aux:'haben'}] یا دو مورد برای «habe/bin» */
  aux: { word: string; aux: 'haben' | 'sein' }[];
  /** ضمیر بازتابی بین Hilfsverb و Partizip ('' اگر بازتابی نیست) */
  refl: string;
  /** Partizip II (و هر چیز پس از آن) */
  pp: string;
}

export function perfektSix(perf: string): PerfektPerson[] | null {
  const toks = String(perf || '').trim().split(/\s+/).filter(Boolean);
  if (toks.length < 2) return null;
  const auxSet = toks[0].toLowerCase().split('/');
  const aux = auxSet.map(a => (a === 'hat' || a === 'habe' ? 'haben' : a === 'ist' || a === 'bin' ? 'sein' : '')) as ('haben' | 'sein' | '')[];
  if (aux.some(a => !a) || new Set(aux).size !== aux.length) return null;
  const rest = toks.slice(1);
  const reflexive = rest[0]?.toLowerCase() === 'sich';
  const pp = (reflexive ? rest.slice(1) : rest).join(' ');
  if (!pp || !/^[A-Za-zÄÖÜäöüß ]+$/.test(pp)) return null;
  return [0, 1, 2, 3, 4, 5].map(i => ({
    aux: (aux as ('haben' | 'sein')[]).map(a => ({ word: (a === 'haben' ? HABEN : SEIN)[i], aux: a })),
    refl: reflexive ? REFLEXIVE_PRONOUNS[i] : '',
    pp
  }));
}
