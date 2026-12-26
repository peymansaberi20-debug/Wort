/** اسم‌هایی که با عوض‌شدن آرتیکل معنی‌شان عوض می‌شود (die Steuer مالیات، das Steuer فرمان).
 *  تشخیص از روی حرف تعریفِ پیش از واژه، محلی و بدون اینترنت. ai = معنیِ کم‌کاربردی که
 *  ترجمهٔ ماشینی معمولاً اشتباه می‌کند، پس جملهٔ آن با هوش مصنوعی ترجمه می‌شود. */
export interface Sense { art: 'der' | 'die' | 'das'; fa: string; en: string; ai?: boolean }

interface Entry { senses: Sense[]; /** جمع = مفرد، پس «die» مبهم است */ samePlural?: boolean }

const s = (art: Sense['art'], fa: string, en: string, ai?: boolean): Sense => ({ art, fa, en, ai });

const LIST: Record<string, Entry> = {
  Steuer: { senses: [s('die', 'مالیات', 'tax'), s('das', 'فرمان (خودرو)، سکان', 'steering wheel / helm', true)] },
  Leiter: { samePlural: true, senses: [s('der', 'مدیر، سرپرست', 'head / manager'), s('die', 'نردبان', 'ladder', true)] },
  See: { senses: [s('der', 'دریاچه', 'lake'), s('die', 'دریا', 'sea', true)] },
  Band: { senses: [s('das', 'نوار، تسمه', 'ribbon / tape / belt'), s('der', 'جلد (کتاب)', 'volume of a book', true)] },
  Schild: { senses: [s('das', 'تابلو، برچسب', 'sign / label'), s('der', 'سپر', 'shield', true)] },
  Kiefer: { samePlural: true, senses: [s('der', 'فک', 'jaw'), s('die', 'درخت کاج', 'pine tree', true)] },
  Tor: { senses: [s('das', 'دروازه، گل (فوتبال)', 'gate / goal'), s('der', 'آدم ساده‌لوح', 'fool', true)] },
  Gehalt: { senses: [s('das', 'حقوق، دستمزد', 'salary'), s('der', 'محتوا، عیار', 'content / concentration', true)] },
  Verdienst: { senses: [s('der', 'درآمد', 'earnings'), s('das', 'خدمت ارزشمند، دستاورد', 'merit / achievement', true)] },
  Erbe: { senses: [s('das', 'ارث، میراث', 'inheritance / heritage'), s('der', 'وارث', 'heir')] },
};

const DET: Record<string, string> = {};
const det = (arts: string, words: string) => words.split(' ').forEach(w => { DET[w] = arts; });
det('das', 'das ans ins aufs übers ums fürs durchs');
det('der das', 'dem des am im vom beim zum hinterm ein kein mein dein sein unser');
det('der', 'den einen keinen meinen deinen seinen');
det('der die', 'der einer keiner meiner deiner seiner');
det('die', 'die eine keine meine deine seine zur');

/** آرتیکل‌های ممکن از روی متنِ پیش از واژه؛ صفت‌ها رد می‌شوند، نشانه‌گذاری مرز است */
function artsBefore(before: string): string {
  const toks = before.trimEnd().split(/\s+/).slice(-3).reverse();
  for (const t of toks) {
    if (/[.,;:!?…)"“”»«–—]$/.test(t)) break;
    const hit = DET[t.toLocaleLowerCase('de')];
    if (hit) return hit;
    if (!/^\p{Ll}+(e|en|er|es|em)$/u.test(t)) break;
  }
  return '';
}

/** معنی‌های ممکنِ این واژه در این جای متن؛ null = واژه در فهرست نیست */
export function sensesAt(word: string, before: string): Sense[] | null {
  const entry = Object.prototype.hasOwnProperty.call(LIST, word) ? LIST[word] : null;
  if (!entry) return null;
  const arts = artsBefore(before);
  if (!arts || (entry.samePlural && arts === 'die')) return entry.senses;
  const fit = entry.senses.filter(x => arts.includes(x.art));
  return fit.length ? fit : entry.senses;
}

/** راهنمای ترجمه برای جمله‌ای که معنیِ کم‌کاربرد دارد؛ خالی = ترجمهٔ عادی کافی است */
export function trapHint(line: string): string {
  const hints: string[] = [];
  for (const m of line.matchAll(/\p{L}+/gu)) {
    const senses = sensesAt(m[0], line.slice(0, m.index));
    if (senses?.length === 1 && senses[0].ai) hints.push(`"${senses[0].art} ${m[0]}" means ${senses[0].en}`);
  }
  return hints.join('; ');
}

/** کلید حافظهٔ ترجمه: ترجمهٔ غلطِ قبلیِ این جمله‌ها دیگر استفاده نمی‌شود */
export const faKey = (de: string) => (trapHint(de) ? `t1:${de}` : de);
