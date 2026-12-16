/**
 * synAnt.ts — منطق خالص تمرین «مترادف و متضاد» (بدون React): ساخت سؤال از دو منبع
 * (فیلدهای syn/ant واژه‌های کاربر + بانک داخلی)، ساخت گزینه‌های هوشمند و داوری پاسخ تایپی.
 * گزینه‌ها: ۱ پاسخ درست + (در صورت وجود) ۱ «تله» از نوع مخالف (متضادِ واژه در سؤال مترادف و برعکس) + بقیه هم‌نوع و بی‌ربط.
 */
import { SYN_BANK, ANT_BANK } from '../data/synAntBank';
import { normAns, similarity } from './phrases';

export type Kind = 'syn' | 'ant';
export type Pos = 'n' | 'v' | 'a' | 'x';
export interface Item {
  id: string;
  kind: Kind;
  prompt: string;         // واژهٔ سؤال (اسم با آرتیکل)
  promptFa: string;
  answers: string[];      // پاسخ‌های قابل‌قبول
  answersFa: string;
  pos: Pos;
  src: 'lib' | 'bank';
  wordId?: string;        // فقط برای منبع کتابخانه (ثبت در مرور فاصله‌دار)
  cat?: string;
  lvl?: string;
}
export interface LibWord { id: string; de: string; art?: string; fa?: string; pos?: string; cat?: string; syn?: string; synFa?: string; ant?: string; antFa?: string; lvl?: string }

export const stripArt = (s: string): string => String(s || '').replace(/^(der|die|das)\s+/i, '').trim();
export const splitList = (s?: string): string[] => String(s || '').split(/[,;،|]/).map(x => x.trim()).filter(Boolean);
const nk = (s: string): string => normAns(stripArt(s));

const posOfWord = (w: LibWord): Pos => {
  const p = String(w.pos || '');
  if (w.art || /اسم/.test(p)) return 'n';
  if (/فعل/.test(p)) return 'v';
  if (/صفت|قید/.test(p)) return 'a';
  return 'x';
};

/* سطح تقریبی بانک داخلی (برآورد، نه فهرست رسمی): هر چه در این دو فهرست نیست B2 است */
const BANK_B1 = new Set(('anfangen bekommen glauben erklären helfen kaufen verbessern erlauben verbieten verwenden reparieren sammeln ändern ankommen abfahren vorschlagen verstecken Auto Geschäft Arbeit Problem Meinung Fehler Aufgabe Möglichkeit Gefahr Streit Hilfe Gespräch Anfang Ende Angst Unterschied Ergebnis Vorteil wichtig schön klug schnell schwierig einfach ungefähr sofort manchmal oft genau wirklich gefährlich sauber traurig glücklich müde wütend arm reich freundlich teuer preiswert normal trotzdem deshalb aber außerdem plötzlich endlich stark schwach ehrlich sicher kurz groß dick früh hell voll froh interessant nützlich gewinnen wachsen fragen einschlafen anziehen verbinden Wahrheit Frage Leben Lob').split(' '));
const BANK_C1 = new Set(('besorgen bemängeln untersagen unterbinden vergeuden preisgeben mutmaßlich zuweilen gleichwohl nichtsdestotrotz Beistand').split(' '));
const bankLevel = (i: Item): string => {
  if (i.src !== 'bank') return '';
  const words = [i.prompt, ...(i.kind === 'syn' ? i.answers : [])].map(stripArt);
  return BANK_C1.has(words[0]) ? 'C1' : words.some(w => BANK_B1.has(w)) ? 'B1' : 'B2';
};

/** بانک داخلی → آیتم‌ها (هر عضوِ گروه مترادف یک بار سؤال می‌شود؛ هر جفت متضاد در دو جهت) */
export function bankItems(): Item[] {
  const out: Item[] = [];
  SYN_BANK.forEach((line, gi) => {
    const [pos, members, fa] = line.split('|');
    const ms = members.split('=').map(x => x.trim());
    ms.forEach((m, mi) => out.push({ id: `bs${gi}.${mi}`, kind: 'syn', prompt: m, promptFa: fa, answers: ms.filter((_, j) => j !== mi), answersFa: fa, pos: pos as Pos, src: 'bank' }));
  });
  ANT_BANK.forEach((line, gi) => {
    const [pos, a, b, fa, fb] = line.split('|');
    out.push({ id: `ba${gi}.0`, kind: 'ant', prompt: a, promptFa: fa, answers: [b], answersFa: fb, pos: pos as Pos, src: 'bank' });
    out.push({ id: `ba${gi}.1`, kind: 'ant', prompt: b, promptFa: fb, answers: [a], answersFa: fa, pos: pos as Pos, src: 'bank' });
  });
  return out;
}

/** واژه‌های کتابخانه → آیتم‌ها (فقط واژه‌هایی که فیلد syn/ant پر دارند) */
export function libItems(words: LibWord[]): Item[] {
  const out: Item[] = [];
  words.forEach(w => {
    const prompt = (w.art ? w.art + ' ' : '') + w.de;
    const pos = posOfWord(w);
    const syn = splitList(w.syn), ant = splitList(w.ant);
    if (syn.length) out.push({ id: `ls${w.id}`, kind: 'syn', prompt, promptFa: w.fa || '', answers: syn, answersFa: w.synFa || '', pos, src: 'lib', wordId: w.id, cat: w.cat, lvl: w.lvl });
    if (ant.length) out.push({ id: `la${w.id}`, kind: 'ant', prompt, promptFa: w.fa || '', answers: ant, answersFa: w.antFa || '', pos, src: 'lib', wordId: w.id, cat: w.cat, lvl: w.lvl });
  });
  return out;
}

export interface BuildOpts { lib: boolean; bank: boolean; kinds: 'syn' | 'ant' | 'both'; cats?: Set<string> | null; ids?: Set<string> | null; level?: string }
export function buildPool(words: LibWord[], o: BuildOpts): Item[] {
  let items: Item[] = [];
  if (o.lib) {
    const ws = words.filter(w => (!o.ids || o.ids.has(w.id)) && (!o.cats || o.cats.has(w.cat || '')));
    items = items.concat(libItems(ws));
  }
  if (o.bank && !o.ids) items = items.concat(bankItems());
  if (o.level) items = items.filter(i => (i.lvl || bankLevel(i)) === o.level);
  if (o.kinds !== 'both') items = items.filter(i => i.kind === o.kinds);
  return items;
}

const shuffle = <T,>(a: T[], rnd: () => number): T[] => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
};

/** جلسه: ترکیب تصادفی، بدون تکرار یک (واژه، نوع) */
export function pickSession(pool: Item[], n: number, rnd: () => number = Math.random): Item[] {
  const seen = new Set<string>();
  const out: Item[] = [];
  for (const it of shuffle(pool, rnd)) {
    const k = it.kind + '|' + nk(it.prompt);
    if (seen.has(k)) continue;
    seen.add(k); out.push(it);
    if (out.length >= n) break;
  }
  return out;
}

export interface Choices { options: string[]; correct: string }
/** گزینه‌های چهارگانه؛ نمایش بدون آرتیکل تا آرتیکل سرنخ نشود */
export function makeChoices(item: Item, all: Item[], rnd: () => number = Math.random): Choices {
  const answerKeys = new Set(item.answers.map(nk));
  const promptKey = nk(item.prompt);
  // همهٔ واژه‌های مرتبط (مترادف/متضاد) با واژهٔ سؤال، از همهٔ منابع، که نباید گزینهٔ «بی‌ربط» شوند
  const related = new Set<string>([promptKey, ...answerKeys]);
  const trapCandidates: string[] = [];
  all.forEach(o => {
    if (nk(o.prompt) !== promptKey) return;
    o.answers.forEach(a => {
      related.add(nk(a));
      if (o.kind !== item.kind) trapCandidates.push(a);
    });
  });
  const correct = stripArt(item.answers[Math.floor(rnd() * item.answers.length)]);
  const taken = new Set<string>([nk(correct)]);
  const options: string[] = [correct];
  const trap = shuffle(trapCandidates, rnd).find(t => !answerKeys.has(nk(t)));
  if (trap) { options.push(stripArt(trap)); taken.add(nk(trap)); }
  // مخزن واژه‌های بی‌ربط: هم‌نوع اول، بعد هر نوع
  const words = new Map<string, { w: string; pos: Pos }>();
  all.forEach(o => {
    [o.prompt, ...o.answers].forEach(w => { const k = nk(w); if (k && !words.has(k)) words.set(k, { w: stripArt(w), pos: o.pos }); });
  });
  const cand = [...words.entries()].filter(([k]) => !related.has(k) && !taken.has(k));
  const same = shuffle(cand.filter(([, v]) => v.pos === item.pos), rnd);
  const other = shuffle(cand.filter(([, v]) => v.pos !== item.pos), rnd);
  for (const [k, v] of [...same, ...other]) {
    if (options.length >= 4) break;
    if (taken.has(k)) continue;
    taken.add(k); options.push(v.w);
  }
  return { options: shuffle(options, rnd), correct };
}

export type Verdict = 'ok' | 'close' | 'bad';
export interface Judged { verdict: Verdict; note?: string }
/** داوری پاسخ تایپی: بدون حساسیت به حروف/umlaut/آرتیکل؛ غلط املایی جزئی → close؛ آرتیکل غلط → close با یادداشت */
export function judgeTyped(input: string, item: Item): Judged {
  const raw = String(input || '').trim();
  if (!raw) return { verdict: 'bad' };
  const k = nk(raw);
  const m = /^(der|die|das)\s+/i.exec(raw);
  for (const a of item.answers) {
    if (nk(a) === k) {
      const am = /^(der|die|das)\s+/i.exec(a);
      if (m && am && m[1].toLowerCase() !== am[1].toLowerCase()) return { verdict: 'close', note: `آرتیکل درست: ${am[1]}` };
      return { verdict: 'ok' };
    }
  }
  const best = Math.max(...item.answers.map(a => (nk(a).length >= 5 ? similarity(k, nk(a)) : 0)));
  return best >= 0.85 ? { verdict: 'close', note: 'غلط املایی جزئی' } : { verdict: 'bad' };
}

/** سرنخ: حرف اول و تعداد حروف نخستین پاسخ */
export const hintFor = (item: Item): string => {
  const a = stripArt(item.answers[0] || '');
  return a ? `${a[0]}${'·'.repeat(Math.max(0, a.length - 1))} (${a.length})` : '';
};
