/**
 * synAnt.ts — منطق خالص تمرین «مترادف و متضاد» (بدون React): ساخت سؤال از دو منبع
 * (فیلدهای syn/ant واژه‌های کاربر + بانک داخلی)، ساخت گزینه‌های هوشمند و داوری پاسخ تایپی.
 * گزینه‌ها: ۱ پاسخ درست + (در صورت وجود) ۱ «تله» از نوع مخالف (متضادِ واژه در سؤال مترادف و برعکس) + بقیه هم‌نوع و بی‌ربط.
 */
import { SYN_BANK, ANT_BANK, BANK_LEVELS } from '../data/synAntBank';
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

/* سطح سؤالِ بانک = سطح خودِ واژهٔ سؤال */
const LEVEL_OF = new Map<string, string>();
(['A1', 'A2', 'B1', 'C1'] as const).forEach(l => BANK_LEVELS[l].split(';').forEach(w => { if (!LEVEL_OF.has(w)) LEVEL_OF.set(w, l); }));
const bankLevel = (i: Item): string => (i.src !== 'bank' ? '' : LEVEL_OF.get(stripArt(i.prompt)) || 'B2');

/* ───────── بانک کاربر (واژه‌های ساخته‌شده با هوش مصنوعی از تب «لیست») ─────────
 * در همین دستگاه ذخیره می‌شود و مثل بانک داخلی هم در جدول لیست و هم در سؤال‌های تمرین می‌آید. */
export interface UserEntry { id: string; word: string; fa: string; syn: string[]; ant: string[]; lvl: string; pos: Pos; t: number }
export const USER_BANK_KEY = 'wb_synant_user_v1';
export const USER_BANK_EVENT = 'wb-synant-user';
export function loadUserBank(): UserEntry[] {
  try {
    const a = JSON.parse(localStorage.getItem(USER_BANK_KEY) || '[]');
    return Array.isArray(a) ? a.filter((e: any) => e && typeof e.word === 'string' && e.word.trim() && Array.isArray(e.syn) && Array.isArray(e.ant)) : [];
  } catch { return []; }
}
const saveUserBank = (list: UserEntry[]): void => {
  try { localStorage.setItem(USER_BANK_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  try { window.dispatchEvent(new Event(USER_BANK_EVENT)); } catch { /* ignore */ }
};
/** افزودن به بانک کاربر؛ اگر همان واژه قبلاً بوده، مترادف/متضادها ادغام می‌شوند */
export function addUserEntry(e: Omit<UserEntry, 'id' | 't'>): UserEntry {
  const list = loadUserBank();
  const key = normAns(stripArt(e.word));
  const uniq = (a: string[]) => { const seen = new Set<string>(); return a.filter(x => { const k = normAns(stripArt(x)); if (!k || k === key || seen.has(k)) return false; seen.add(k); return true; }); };
  const old = list.find(x => normAns(stripArt(x.word)) === key);
  if (old) {
    old.syn = uniq([...old.syn, ...e.syn]); old.ant = uniq([...old.ant, ...e.ant]);
    old.fa = old.fa || e.fa; old.lvl = old.lvl || e.lvl; old.t = Date.now();
    saveUserBank(list);
    return old;
  }
  const n: UserEntry = { ...e, syn: uniq(e.syn), ant: uniq(e.ant), id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: Date.now() };
  saveUserBank([...list, n]);
  return n;
}
export function removeUserEntry(id: string): void { saveUserBank(loadUserBank().filter(e => e.id !== id)); }

/** بانک داخلی (+ بانک کاربر) → آیتم‌ها (هر عضوِ گروه مترادف یک بار سؤال می‌شود؛ هر جفت متضاد در دو جهت) */
export function bankItems(includeUser = true): Item[] {
  const out: Item[] = [];
  if (includeUser) {
    loadUserBank().forEach(e => {
      if (e.syn.length) out.push({ id: `us${e.id}`, kind: 'syn', prompt: e.word, promptFa: e.fa, answers: e.syn, answersFa: '', pos: e.pos || 'x', src: 'bank', lvl: e.lvl || undefined });
      if (e.ant.length) out.push({ id: `ua${e.id}`, kind: 'ant', prompt: e.word, promptFa: e.fa, answers: e.ant, answersFa: '', pos: e.pos || 'x', src: 'bank', lvl: e.lvl || undefined });
    });
  }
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

export interface PrintRow { word: string; fa: string; syn: string[]; ant: string[] }
/** بانک داخلی برای چاپ: به تفکیک سطح (A1→C1)، هر واژه یک سطر با مترادف‌ها و متضادهایش. level خالی = همهٔ سطوح */
export function bankPrintGroups(level: string, kinds: 'syn' | 'ant' | 'both'): { level: string; rows: PrintRow[] }[] {
  return ['A1', 'A2', 'B1', 'B2', 'C1'].filter(l => !level || l === level).map(l => {
    const rows = new Map<string, PrintRow>();
    buildPool([], { lib: false, bank: true, kinds, level: l }).forEach(i => {
      const r = rows.get(i.prompt) || { word: i.prompt, fa: i.promptFa, syn: [], ant: [] };
      i.answers.forEach(a => { if (!r[i.kind].includes(a)) r[i.kind].push(a); });
      rows.set(i.prompt, r);
    });
    return { level: l, rows: [...rows.values()].sort((a, b) => stripArt(a.word).localeCompare(stripArt(b.word), 'de')) };
  }).filter(g => g.rows.length > 0);
}

/* ───────── جدول لیست: بانک داخلی + واژه‌های من + بانک کاربر، یک سطر برای هر واژه ───────── */
export interface TableRow { key: string; word: string; fa: string; syn: string[]; ant: string[]; lvl: string; userId?: string }
export function tableRows(words: LibWord[]): TableRow[] {
  const map = new Map<string, TableRow>();
  const get = (word: string, fa: string, lvl: string): TableRow => {
    const key = nk(word);
    let r = map.get(key);
    if (!r) { r = { key, word, fa: fa || '', syn: [], ant: [], lvl: lvl || '' }; map.set(key, r); }
    else { if (!r.fa && fa) r.fa = fa; if (!r.lvl && lvl) r.lvl = lvl; if (!/^(der|die|das)\s/i.test(r.word) && /^(der|die|das)\s/i.test(word)) r.word = word; }
    return r;
  };
  const put = (r: TableRow, kind: Kind, list: string[]) => list.forEach(a => { const k = nk(a); if (k && k !== r.key && !r[kind].some(x => nk(x) === k)) r[kind].push(a); });
  loadUserBank().forEach(e => { const r = get(e.word, e.fa, e.lvl); r.userId = e.id; put(r, 'syn', e.syn); put(r, 'ant', e.ant); });
  libItems(words).forEach(i => { const r = get(i.prompt, i.promptFa, i.lvl || ''); put(r, i.kind, i.answers); });
  bankItems(false).forEach(i => { const r = get(i.prompt, i.promptFa, bankLevel(i)); put(r, i.kind, i.answers); });
  return [...map.values()].sort((a, b) => stripArt(a.word).localeCompare(stripArt(b.word), 'de'));
}

/** تطبیق جستجو: بدون حساسیت به حروف بزرگ/کوچک، umlaut، ß و آرتیکل؛ فارسی با یکسان‌سازی ی/ک و نیم‌فاصله */
export const foldText = (s: string): string =>
  String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/[äÄ]/g, 'a').replace(/[öÖ]/g, 'o').replace(/[üÜ]/g, 'u')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\u200f\u200e]/g, ' ').replace(/[\u064b-\u065f]/g, '').replace(/\s+/g, ' ').trim();
export function rowMatches(r: TableRow, q: string): boolean {
  const f = foldText(q);
  if (!f) return true;
  return [r.word, r.fa, ...r.syn, ...r.ant].some(c => foldText(c).includes(f));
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
