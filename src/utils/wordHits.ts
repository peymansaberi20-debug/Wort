/** پیدا کردن جمله‌های دارای یک واژه؛ هر نتیجه = [خط شروع جمله، خط پایان جمله] */
import { normToken } from './shadowScore';
import type { Line } from './videoSubs';
import { IRR_VERBS } from '../data/irregularVerbs';

export interface WordPlay { key: string; at: number; total: number }

export const digitsEn = (s: string) => s.replace(/[۰-۹٠-٩]/g, d => String((d.charCodeAt(0) - (d >= '۰' ? 1776 : 1632))));

const SEP = 'zurück zusammen vorbei hinaus hinein heraus herein weiter wieder statt fest fern teil kennen nach nieder los mit vor weg ab an auf aus bei ein her hin zu um durch über unter'.split(' ');
const INSEP = /^(be|ge|er|ver|zer|ent|emp|miss)(?=.{3,})/;
/** صرف دوم/سوم شخص و امر در فعل‌هایی که ریشه‌شان عوض می‌شود */
const PRESENT: Record<string, string> = { sein: 'bin bist ist sind seid sei', haben: 'habe hast hat', werden: 'wirst wird worden', messen: 'misst miss', wachsen: 'wächst', schlagen: 'schlägt schlägst', raten: 'rätst rät', braten: 'brätst brät', backen: 'bäckst bäckt', blasen: 'bläst', geschehen: 'geschieht', befehlen: 'befiehlst befiehlt befiehl', verderben: 'verdirbst verdirbt', schmelzen: 'schmilzt', erschrecken: 'erschrickst erschrickt', schwellen: 'schwillt', gebären: 'gebiert', erlöschen: 'erlischt', fechten: 'fichtst ficht', 'stoßen': 'stößt', wissen: 'weiss weisst', können: 'kann kannst', müssen: 'muss musst', dürfen: 'darf darfst', mögen: 'mag magst', wollen: 'will willst', sollen: 'soll', fahren: 'fährst fährt', geben: 'gibst gibt gib', nehmen: 'nimmst nimmt nimm', sehen: 'siehst sieht sieh', lesen: 'liest lies', essen: 'isst iss', sprechen: 'sprichst spricht sprich', treffen: 'triffst trifft triff', helfen: 'hilfst hilft hilf', laufen: 'läufst läuft', schlafen: 'schläfst schläft', tragen: 'trägst trägt', halten: 'hältst hält', lassen: 'lässt', fallen: 'fällst fällt', fangen: 'fängst fängt', waschen: 'wäschst wäscht', laden: 'lädst lädt', werfen: 'wirfst wirft wirf', sterben: 'stirbst stirbt', treten: 'trittst tritt', vergessen: 'vergisst', empfehlen: 'empfiehlst empfiehlt', stehlen: 'stiehlt', gelten: 'gilt', brechen: 'brichst bricht' };
const umlaut = (s: string) => s.replace(/(a|o|u)(?!.*[aou])/, c => ({ a: 'ä', o: 'ö', u: 'ü' } as Record<string, string>)[c]);

/** همهٔ شکل‌های یک فعلِ غیرجداشدنی؛ pp جدا برمی‌گردد */
function verbForms(inf: string): { fin: string[]; pp: string[] } {
  const pre = inf.match(INSEP)?.[0] || '';
  const irr = IRR_VERBS.find(v => v.inf === inf);
  const root = irr ? undefined : pre ? IRR_VERBS.find(v => v.inf === inf.slice(pre.length)) : undefined;
  const stem = inf.replace(/(?<=e[lr])n$|en$|n$/, '');
  const fin = [inf, ...['', 'e', 'st', 'est', 't', 'et', 'en'].map(e => stem + e)];
  if (stem.endsWith('el')) fin.push(stem.slice(0, -2) + 'le');
  fin.push(...(PRESENT[inf]?.split(' ') || []));
  if (pre) fin.push(...(PRESENT[inf.slice(pre.length)]?.split(' ') || []).map(f => pre + f));
  const v = irr || root, add = irr ? '' : pre;
  if (!v) {
    const t = /[td]$|[^aeiouäöülrh][mn]$/.test(stem) ? 'et' : 't';
    fin.push(...['e', 'est', 'en', 'et'].map(e => stem + t + e));
    return { fin, pp: [(pre || inf.endsWith('ieren') ? '' : 'ge') + stem + t] };
  }
  for (const p of [v.prt, ...(v.altPrt || [])].map(x => add + x.split(' ')[0])) {
    for (const b of [p, umlaut(p)]) fin.push(...['', 'e', 'st', 'est', 't', 'et', 'n', 'en'].map(e => b + e));
  }
  return { fin, pp: [v.pp, ...(v.altPp || [])].map(x => add ? add + x.replace(/^ge/, '') : x) };
}

const CLAUSE = new Set(['und', 'oder', 'aber', 'sondern', 'denn', 'als', 'wie']);
interface Tok { w: string; end: boolean }
const tokens = (s: string): Tok[] => {
  const all = s.match(/\p{L}+(?:-\p{L}+)*|[.,;:!?…]/gu) || [];
  const out = all.flatMap((t, i) => /\p{L}/u.test(t) ? [{ w: normToken(t), end: !all[i + 1] || !/\p{L}/u.test(all[i + 1]) || CLAUSE.has(all[i + 1].toLowerCase()) }] : []);
  return out;
};
const NOT_VERB = new Set('wenn dann denn schon sondern zwischen einen keinen meinen seinen ihren diesen allen eben gegen neben'.split(' '));
const isVerb = (w: string) => w.length > 3 && /^\p{Ll}+(en|ln|rn)$/u.test(w) && !NOT_VERB.has(w) || w === 'sein' || w === 'tun';

/** برای یک واژهٔ جستجو: اگر در جایگاه i پیدا شود، شمارهٔ توکن‌های منطبق */
function matcher(word: string, loose: boolean) {
  const q = normToken(word);
  const set = (a: string[]) => new Set(a.map(normToken));
  // «Gehen» هم فعل است، ولی فقط اگر در بانک بی‌قاعده باشد (تا اسم‌ها صرف نشوند)
  const low = word.toLowerCase();
  if (low !== word && IRR_VERBS.some(v => v.inf === low)) word = low;
  const verb = isVerb(word);
  const own = verb ? verbForms(word) : null;
  // فعل جداشدنیِ بانک: «fing» بدون «an» فعل anfangen نیست
  const split = IRR_VERBS.some(v => v.inf === word && v.prt.includes(' '));
  const full = own && !split ? set([...own.fin, ...own.pp]) : null;
  const pre = verb ? SEP.find(p => word.startsWith(p) && word.length - p.length > 2) : undefined;
  const base = pre ? verbForms(word.slice(pre.length)) : null;
  const fin = base ? set(base.fin) : null;
  const joined = base ? set([...base.fin.map(f => pre + f), ...base.pp.map(f => pre + f), pre + 'zu' + word.slice(pre!.length)]) : null;
  const part = pre ? normToken(pre) : '';
  return (t: Tok[], i: number): number[] | null => {
    const w = t[i].w;
    if (w === q || (loose && w.startsWith(q)) || full?.has(w) || joined?.has(w)) return [i];
    if (!fin?.has(w)) return null;
    for (let k = i + 1; k < t.length; k++) {
      if (t[k].w === part && t[k].end) return [i, k];
      if (t[k].end && !t[k + 1]) break;
    }
    return null;
  };
}

/** عبارت: واژه‌ها می‌توانند از هم جدا باشند (sowohl … als auch)؛ با فعل، ترتیب هم آزاد است */
export function queryMatcher(query: string) {
  const list = (query.match(/\p{L}+(?:-\p{L}+)*/gu) || []).filter((w, _, a) => a.length === 1 || !/^(sich|etwas|jemanden|jemandem|jdn|jdm|etw)$/i.test(w));
  const ms = list.map(w => matcher(w, list.length === 1 || w.length >= 5));
  const free = list.length > 1 && list.some(isVerb);
  return (sentence: string): Set<number> | null => {
    if (!ms.length) return null;
    const t = tokens(sentence), used = new Set<number>();
    // همهٔ تکرارها در همان متن، نه فقط اولی (ging … gehe … gegangen)
    for (let found = false; ; found = true) {
      let at = 0;
      const now: number[] = [];
      for (const m of ms) {
        let got: number[] | null = null;
        for (let i = free ? 0 : at; i < t.length && !got; i++) if (!used.has(i) && !now.includes(i)) got = m(t, i);
        if (!got) return found ? used : null;
        now.push(...got);
        at = got[0] + 1;
      }
      now.forEach(i => used.add(i));
    }
  };
}

/** exact = همان واژه؛ وگرنه صرف، فعل جداشدنی و عبارت‌های جدا از هم */
export function wordHits(lines: Line[], query: string, exact = false, all = false): [number, number][] {
  const match = exact ? null : queryMatcher(query);
  const out: [number, number][] = [];
  let from = 0;
  lines.forEach((l, i) => {
    if (!l.eos && i < lines.length - 1) return;
    const s = lines.slice(from, i + 1).map(x => x.de).join(' ');
    if (all || (match ? match(s) : tokens(s).some(t => t.w === query))) out.push([from, i]);
    from = i + 1;
  });
  return out;
}
