/**
 * synAnt.ts — منطق خالص تمرین «مترادف و متضاد» (بدون React): ساخت سؤال از دو منبع
 * (فیلدهای syn/ant واژه‌های کاربر + بانک داخلی)، ساخت گزینه‌های هوشمند و داوری پاسخ تایپی.
 * گزینه‌ها: ۱ پاسخ درست + (در صورت وجود) ۱ «تله» از نوع مخالف (متضادِ واژه در سؤال مترادف و برعکس) + بقیه هم‌نوع و بی‌ربط.
 */
import { SYN_BANK, ANT_BANK, BANK_LEVELS } from '../data/synAntBank';
import { normAns, similarity } from './phrases';
import { norm } from './text';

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

/* سطح هر واژهٔ بانک (کلید = نرمال‌شدهٔ بدون آرتیکل). هر واژه‌ای که در فهرست‌ها نیست B2 است. */
const LEVEL_OF = new Map<string, string>();
(['A1', 'A2', 'B1', 'C1'] as const).forEach(l => BANK_LEVELS[l].split(';').forEach(w => { const k = nk(w); if (k && !LEVEL_OF.has(k)) LEVEL_OF.set(k, l); }));
const levelOfWord = (w: string): string => LEVEL_OF.get(nk(w)) || 'B2';
const bankLevel = (i: Item): string => (i.src !== 'bank' ? '' : levelOfWord(i.prompt));

/* ───────── بانک کاربر (واژه‌های ساخته‌شده با هوش مصنوعی از تب «لیست») ─────────
 * در همین دستگاه ذخیره می‌شود و مثل بانک داخلی هم در جدول لیست و هم در سؤال‌های تمرین می‌آید. */
export interface UserEntry { id: string; word: string; fa: string; syn: string[]; ant: string[]; lvl: string; pos: Pos; t: number; /** منبع ساخت: ویکی‌واژه یا هوش مصنوعی */ from?: 'wikt' | 'ai' }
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

/* ───────── گراف واژه‌ها: ادغام همهٔ مترادف‌ها در یک «خوشه» (یک سطر) ─────────
 * هر واژه فقط در یک خوشه است؛ اگر واژه‌ای در چند گروه مترادف آمده باشد (یا از منابع مختلف: بانک داخلی،
 * بانک کاربر، واژه‌های من)، همهٔ گروه‌ها یکی می‌شوند. اسم و فعل هم‌شکل (der Nutzen / nutzen) با هم قاطی نمی‌شوند.
 * «Wort» = پایین‌ترین سطح خوشه؛ بقیه به ترتیب سطح در ستون‌های A2 / B1 / B2 / C1 می‌روند.
 * متضادها رابطهٔ دوطرفه‌اند و برای کل خوشه جمع می‌شوند. */
export type ColLvl = 'A2' | 'B1' | 'B2' | 'C1';
export const COL_LEVELS: ColLvl[] = ['A2', 'B1', 'B2', 'C1'];
const LEVEL_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
export const levelRank = (l: string): number => LEVEL_RANK[l] ?? 4;
/** ستونِ مربوط به سطح: A1 هم در ستون A2 می‌آید (ستون A1 نداریم، چون Wort پایین‌ترین سطح است)؛ C2 در C1 */
export const colOf = (l: string): ColLvl => { const r = levelRank(l); return r <= 2 ? 'A2' : r === 3 ? 'B1' : r === 4 ? 'B2' : 'C1'; };

export interface GNode { key: string; word: string; pos: Pos; fas: string[]; gfas: string[]; lvl: string; explicit: boolean; order: number; userId?: string }
export interface Cluster { key: string; nodes: GNode[]; ants: GNode[]; fa: string; faMain: string; faAll: string; lvl: string; userIds: string[] }
interface GraphSrc { bank?: boolean; user?: boolean; words?: LibWord[] }

const hasArt = (s: string): boolean => /^(der|die|das)\s/i.test(s);
const isNounW = (pos: Pos, word: string): boolean => pos === 'n' || hasArt(word);
export const nodeKey = (word: string, pos: Pos): string => (isNounW(pos, word) ? 'N:' : '') + nk(word);
/** اصلی‌ترین و رایج‌ترین ترجمه: اولین معنی پیش از «/» «،» «؛» «,» «;» (جداکننده‌های داخل پرانتز نادیده گرفته می‌شوند) */
export const mainFa = (s: string): string => {
  const t = String(s || '').trim();
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '(' || c === '（') depth++;
    else if (c === ')' || c === '）') depth = Math.max(0, depth - 1);
    else if (depth === 0 && /[\/،؛,;|]/.test(c)) return t.slice(0, i).trim();
  }
  return t;
};
const uniqStr = (a: string[]): string[] => { const seen = new Set<string>(); return a.filter(x => { const k = x.trim(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };

export function buildClusters(src: GraphSrc): Cluster[] {
  const nodes = new Map<string, GNode>();
  const parent = new Map<string, string>();
  const ant = new Map<string, Set<string>>();
  let order = 0;
  const find = (k: string): string => { let r = k; while (parent.get(r) !== r) r = parent.get(r)!; let c = k; while (parent.get(c) !== r) { const n = parent.get(c)!; parent.set(c, r); c = n; } return r; };
  const add = (word: string, pos: Pos, fa = '', lvl = '', gfa = ''): GNode | null => {
    const w = String(word || '').trim();
    if (!w) return null;
    const key = nodeKey(w, pos);
    let n = nodes.get(key);
    if (!n) { n = { key, word: w, pos, fas: [], gfas: [], lvl: '', explicit: false, order: order++ }; nodes.set(key, n); parent.set(key, key); }
    else if (!hasArt(n.word) && hasArt(w)) n.word = w;
    if (fa && !n.fas.includes(fa)) n.fas.push(fa);
    if (gfa && !n.gfas.includes(gfa)) n.gfas.push(gfa);
    if (lvl && !n.explicit) { n.lvl = lvl; n.explicit = true; }
    return n;
  };
  const syn = (list: (GNode | null)[]) => {
    const ns = list.filter((x): x is GNode => !!x);
    ns.slice(1).forEach(x => { const a = find(ns[0].key), b = find(x.key); if (a !== b) parent.set(b, a); });
  };
  const opp = (a: GNode | null, b: GNode | null) => {
    if (!a || !b || a.key === b.key) return;
    (ant.get(a.key) || ant.set(a.key, new Set()).get(a.key)!).add(b.key);
    (ant.get(b.key) || ant.set(b.key, new Set()).get(b.key)!).add(a.key);
  };

  if (src.bank !== false) {
    SYN_BANK.forEach(line => {
      const [pos, members, fa] = line.split('|');
      syn(members.split('=').map(m => add(m, pos as Pos, '', '', (fa || '').trim())));
    });
    ANT_BANK.forEach(line => {
      const [pos, a, b, fa, fb] = line.split('|');
      opp(add(a, pos as Pos, (fa || '').trim()), add(b, pos as Pos, (fb || '').trim()));
    });
  }
  if (src.user !== false) {
    loadUserBank().forEach(e => {
      const head = add(e.word, e.pos || 'x', e.fa, e.lvl);
      if (!head) return;
      head.userId = e.id;
      syn([head, ...e.syn.map(x => add(x, e.pos || 'x'))]);
      e.ant.forEach(x => opp(head, add(x, e.pos || 'x')));
    });
  }
  (src.words || []).forEach(w => {
    const sl = splitList(w.syn), al = splitList(w.ant);
    if (!sl.length && !al.length) return;
    const pos = posOfWord(w);
    const head = add((w.art ? w.art + ' ' : '') + w.de, pos, w.fa || '', w.lvl || '');
    if (!head) return;
    syn([head, ...sl.map(x => add(x, pos))]);
    al.forEach(x => opp(head, add(x, pos)));
  });

  nodes.forEach(n => { if (!n.explicit) n.lvl = levelOfWord(n.word); });
  const by = (a: GNode, b: GNode) => levelRank(a.lvl) - levelRank(b.lvl) || a.order - b.order;
  const groups = new Map<string, GNode[]>();
  nodes.forEach(n => { const r = find(n.key); (groups.get(r) || groups.set(r, []).get(r)!).push(n); });
  const out: Cluster[] = [];
  groups.forEach(list => {
    const ns = [...list].sort(by);
    const inside = new Set(ns.map(n => n.key));
    const antKeys = new Set<string>();
    ns.forEach(n => ant.get(n.key)?.forEach(k => { if (!inside.has(k)) antKeys.add(k); }));
    const ants = [...antKeys].map(k => nodes.get(k)!).sort(by);
    if (ns.length < 2 && !ants.length) return;
    const w = ns[0];
    const allFa = uniqStr([...w.fas, ...w.gfas, ...ns.slice(1).flatMap(n => [...n.gfas, ...n.fas])]);
    const fa = allFa.slice(0, 3).join(' / ');
    const faMain = mainFa(allFa[0] || '');
    out.push({ key: w.key, nodes: ns, ants, fa, faMain, faAll: allFa.join(' / '), lvl: w.lvl, userIds: ns.map(n => n.userId).filter((x): x is string => !!x) });
  });
  return out;
}

const faOfNode = (n: GNode, c: Cluster): string => n.fas[0] || n.gfas[0] || c.fa;

/** بانک داخلی (+ بانک کاربر) → آیتم‌ها: از هر خوشه، «هر عضو» (Wort و همهٔ مترادف‌ها) یک بار به‌عنوان سؤال می‌آید؛
 *  مترادف‌ها = بقیهٔ خوشه، متضادها = متضادهای کل خوشه. پس سؤال فقط از ستون Wort نیست. */
export function bankItems(includeUser = true): Item[] {
  const out: Item[] = [];
  buildClusters({ bank: true, user: includeUser }).forEach(c => {
    const antFa = uniqStr(c.ants.map(a => a.fas[0] || a.gfas[0] || '')).join(' / ');
    if (c.nodes.length > 1) c.nodes.forEach(m => out.push({
      id: `bs:${m.key}`, kind: 'syn', prompt: m.word, promptFa: faOfNode(m, c),
      answers: c.nodes.filter(x => x !== m).map(x => x.word), answersFa: c.fa, pos: m.pos, src: 'bank', lvl: m.lvl,
    }));
    if (c.ants.length) c.nodes.forEach(m => out.push({
      id: `ba:${m.key}`, kind: 'ant', prompt: m.word, promptFa: faOfNode(m, c),
      answers: c.ants.map(x => x.word), answersFa: antFa, pos: m.pos, src: 'bank', lvl: m.lvl,
    }));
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

/** پاسخ‌های قابل‌قبول سؤال‌های «واژه‌های من» = فیلد خودِ واژه + همهٔ هم‌خوشه‌ها (از بانک و بقیهٔ واژه‌ها)، تا مترادفِ ادغام‌شده هم درست حساب شود */
export function mergeLibAnswers(items: Item[], words: LibWord[]): Item[] {
  if (!items.length) return items;
  const byKey = new Map<string, Cluster>();
  buildClusters({ bank: true, user: true, words }).forEach(c => { c.nodes.forEach(n => byKey.set(n.key, c)); });
  return items.map(i => {
    const c = byKey.get(nodeKey(i.prompt, i.pos));
    if (!c) return i;
    const self = nodeKey(i.prompt, i.pos);
    const extra = i.kind === 'syn' ? c.nodes.filter(n => n.key !== self).map(n => n.word) : c.ants.map(n => n.word);
    const seen = new Set(i.answers.map(nk));
    return { ...i, answers: [...i.answers, ...extra.filter(w => { const k = nk(w); if (!k || seen.has(k) || k === nk(i.prompt)) return false; seen.add(k); return true; })] };
  });
}

export interface BuildOpts { lib: boolean; bank: boolean; kinds: 'syn' | 'ant' | 'both'; cats?: Set<string> | null; ids?: Set<string> | null; level?: string }
export function buildPool(words: LibWord[], o: BuildOpts): Item[] {
  let items: Item[] = [];
  if (o.lib) {
    const ws = words.filter(w => (!o.ids || o.ids.has(w.id)) && (!o.cats || o.cats.has(w.cat || '')));
    items = items.concat(mergeLibAnswers(libItems(ws), words));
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

/* ───────── جدول لیست: یک سطر برای هر خوشه (واژه + همهٔ مترادف‌هایش)؛ مترادف و متضاد به‌تفکیک سطح ───────── */
export interface TableRow {
  key: string; word: string; fa: string; faAll: string;
  syn: string[]; ant: string[];                       // همهٔ مترادف‌ها/متضادها به ترتیب سطح (برای جستجو و ...)
  synBy: Record<ColLvl, string[]>; antBy: Record<ColLvl, string[]>;
  lvl: string; userId?: string; userIds: string[];
}
const emptyBy = (): Record<ColLvl, string[]> => ({ A2: [], B1: [], B2: [], C1: [] });
/** منبع‌های جدول لیست: bank = بانک داخلی (همراه واژه‌هایی که با هوش مصنوعی به بانک افزوده‌ای)، words = واژه‌های من */
export interface TableSrc { bank: boolean; words: boolean }
export function tableRows(words: LibWord[], src: TableSrc = { bank: true, words: true }, cats?: Set<string> | null): TableRow[] {
  // فیلتر دسته فقط روی «واژه‌های من» اثر دارد (مثل تب تمرین)
  const ws = src.words ? (cats && cats.size ? words.filter(w => cats.has(w.cat || '')) : words) : [];
  return buildClusters({ bank: src.bank, user: src.bank, words: ws }).map(c => {
    const synN = c.nodes.slice(1);
    const synBy = emptyBy(), antBy = emptyBy();
    synN.forEach(n => synBy[colOf(n.lvl)].push(n.word));
    c.ants.forEach(n => antBy[colOf(n.lvl)].push(n.word));
    return { key: c.key, word: c.nodes[0].word, fa: c.faMain, faAll: c.faAll, syn: synN.map(n => n.word), ant: c.ants.map(n => n.word), synBy, antBy, lvl: c.lvl, userId: c.userIds[0], userIds: c.userIds };
  }).sort((a, b) => stripArt(a.word).localeCompare(stripArt(b.word), 'de'));
}

export interface TableCols { syn: ColLvl[]; ant: ColLvl[] | null; hasSyn: boolean; hasAnt: boolean }
/** ستون‌هایی که باید در یک خروجی (صفحه یا چاپ) بیایند: ستونِ سطحِ کاملاً خالی اصلاً نمی‌آید.
 *  متضاد: اگر در همین خروجی سطری دو متضاد یا بیشتر دارد → ستون‌های سطح (A2…C1)؛ وگرنه یک ستونِ ساده (ant = null). */
export function tableColumns(rows: TableRow[], kinds: 'both' | 'syn' | 'ant'): TableCols {
  const syn = kinds === 'ant' ? [] : COL_LEVELS.filter(l => rows.some(r => r.synBy[l].length));
  const antOn = kinds !== 'syn' && rows.some(r => r.ant.length);
  const multi = rows.some(r => r.ant.length >= 2);
  const ant = antOn && multi ? COL_LEVELS.filter(l => rows.some(r => r.antBy[l].length)) : null;
  return { syn, ant, hasSyn: syn.length > 0, hasAnt: antOn };
}

/** تطبیق جستجو: بدون حساسیت به حروف بزرگ/کوچک، umlaut، ß و آرتیکل؛ فارسی با یکسان‌سازی ی/ک و نیم‌فاصله */
export const foldText = norm;
export function rowMatches(r: TableRow, q: string): boolean {
  const f = foldText(q);
  if (!f) return true;
  return [r.word, r.fa, r.faAll, ...r.syn, ...r.ant].some(c => foldText(c).includes(f));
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
