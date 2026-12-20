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

/** «sich» را بعد از فعل می‌گذارد: «ginge» → «ginge sich»؛ «riefe an» → «riefe sich an» */
export const withReflexive = (form: string): string => {
  const t = String(form || '').trim().split(/\s+/);
  return t.length ? [t[0], 'sich', ...t.slice(1)].join(' ') : '';
};

const restFor = (tail: string[], i: number): string =>
  tail.length ? ' ' + tail.map(t => (t.toLowerCase() === 'sich' ? REFLEXIVE_PRONOUNS[i] : t)).join(' ') : '';

/** Konjunktiv II از شکل ich ویکی‌واژه («ginge»): همان قاعدهٔ Präteritum ضعیف (…e → -st, -n, -t, -n) */
export const konj2Six = (ich: string, reflexive = false): PratPerson[] | null => pratSix(reflexive ? withReflexive(ich) : ich);

/**
 * Konjunktiv I: ich/er = پایهٔ «…e» (gehe، sammle)، du -st، wir/sie = مصدر، ihr -t. sein → sei, seiest, sei, seien, seiet, seien.
 * ichCore/wirCore: شکل‌های Präsens (بدون ضمیر و ذره)؛ tail: ذره/«sich».
 */
export function konj1Six(ichCore: string, wirCore: string, tail: string[] = []): PratPerson[] | null {
  const ich = String(ichCore || '').toLowerCase(), wir = String(wirCore || '').toLowerCase();
  if (!WORD.test(wir) || !/n$/.test(wir)) return null;
  const mk = (core: string, ending: string, i: number): PratPerson => ({ core, ending, rest: restFor(tail, i) });
  if (wir === 'sein') return [mk('sei', '', 0), mk('sei', 'est', 1), mk('sei', '', 2), mk('sei', 'en', 3), mk('sei', 'et', 4), mk('sei', 'en', 5)];
  const base = /e$/.test(ich) && WORD.test(ich) ? ich : /en$/.test(wir) ? wir.slice(0, -1) : '';
  if (!base) return null;
  const m = /^(.*?)(en|n)$/.exec(wir);
  if (!m) return null;
  return [mk(base, '', 0), mk(base, 'st', 1), mk(base, '', 2), mk(m[1], m[2], 3), mk(base, 't', 4), mk(m[1], m[2], 5)];
}

/** Partizip I: gehen → gehend، sein → seiend، tun → tuend */
export const partizip1 = (inf: string): string => {
  const b = String(inf || '').trim().toLowerCase().replace(/^sich\s+/, '');
  if (!/^[a-zäöüß]+$/.test(b) || !/n$/.test(b)) return '';
  if (/sein$/.test(b)) return b.replace(/sein$/, 'seiend');
  if (/tun$/.test(b)) return b.replace(/tun$/, 'tuend');
  return b + 'd';
};

/** zu-Infinitiv: gehen → zu gehen؛ anrufen (sep=an) → anzurufen؛ sich freuen → sich zu freuen */
export const zuInfinitiv = (inf: string, sep = ''): string => {
  const refl = /^sich\s/i.test(String(inf || '').trim());
  const b = String(inf || '').trim().toLowerCase().replace(/^sich\s+/, '');
  if (!/^[a-zäöüß]+$/.test(b)) return '';
  const s = String(sep || '').trim().toLowerCase();
  const out = s && b.startsWith(s) && b.length > s.length + 2 ? `${s}zu${b.slice(s.length)}` : `zu ${b}`;
  return refl ? `sich ${out}` : out;
};

/** Plusquamperfekt / Futur I / Futur II (سوم‌شخص مفرد) از perf و مصدر — ساختارهای ثابت */
export function compoundTenses(perf: string, inf: string): { plusq: string; fut1: string; fut2: string } | null {
  const six = perfektSix(perf);
  if (!six) return null;
  const p = six[2];
  const refl = p.refl ? ' ' + p.refl : '';
  const plusq = p.aux.map(a => (a.aux === 'haben' ? 'hatte' : 'war')).join('/') + refl + ' ' + p.pp;
  const b = String(inf || '').trim().toLowerCase().replace(/^sich\s+/, '');
  if (!/^[a-zäöüß]+$/.test(b)) return null;
  const fut1 = `wird${refl} ${b}`; // Futur I: wird + Infinitiv (auch trennbar: wird anrufen)
  const fut2 = `wird${refl} ${p.pp} ${p.aux.map(a => (a.aux === 'haben' ? 'haben' : 'sein')).join('/')}`;
  return { plusq, fut1, fut2 };
}
