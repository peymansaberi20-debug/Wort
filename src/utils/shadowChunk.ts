/**
 * shadowChunk.ts — تکه‌کردن متن آلمانی به جمله‌های کوتاهِ مناسب شدوئینگ (منطق خالص، بدون DOM)
 *
 * قانون:
 *  ۱) هر . ! ? … (و مکث بلند زیرنویس) جملهٔ جدید است؛ «z. B.»، «Dr.»، «am 3. Mai» پایان جمله نیست.
 *  ۲) جملهٔ تا SHORT واژه دست نمی‌خورد (از und می‌گذرد تا نقطه).
 *  ۳) جملهٔ بلندتر پیش از und / oder / aber / sondern / denn، حروف ربط وابسته، قیدهای پیوندی
 *     و بعد از , ; : – شکسته می‌شود.
 *  ۴) تکهٔ هنوز بلندتر از MAX واژه (مثلاً زیرنویس خودکارِ بی‌نقطه) پیش از حرف اضافهٔ نزدیک وسط، وگرنه از وسط.
 */
import type { Seg } from './shadowSubtitles';

export const SHORT = 8;
export const MAX = 10;
const MAX_GAP = 1.5;

/** با حداقل ۲ واژه در هر طرف */
const COORD = new Set(['und', 'oder', 'aber', 'sondern', 'denn']);
/** حتی بدون ویرگول (حداقل ۳ واژه در هر طرف). als/da/wie/damit/während… دوپهلو‌اند و فقط با ویرگول جدا می‌شوند */
const LINK = new Set(['weil', 'dass', 'obwohl', 'wenn', 'falls', 'sodass', 'deshalb', 'deswegen', 'trotzdem', 'außerdem', 'danach', 'sonst']);
const PREP = new Set(['mit', 'für', 'von', 'bei', 'nach', 'in', 'im', 'an', 'am', 'auf', 'aus', 'über', 'unter', 'vor', 'zu', 'zum', 'zur', 'ohne', 'gegen', 'um', 'durch', 'seit', 'bis']);
const ABBR = /^(z|b|d|h|u|a|s|o|bzw|ca|dr|prof|nr|usw|etc|vgl|evtl|ggf|inkl|st|str|hr|fr|z\.b|d\.h|u\.a)\.$/i;
const MONTH = /^(januar|februar|märz|april|mai|juni|juli|august|september|oktober|november|dezember)/i;

interface Tok { w: string; start: number; end: number; gap: boolean }

const bare = (w: string) => w.toLowerCase().replace(/[^a-zäöüß]/g, '');

export function endsHere(w: string, next?: string): boolean {
  if (!/[.!?…]["“”„»«)\]]*$/.test(w)) return false;
  if (ABBR.test(w)) return false;
  if (/^\d+\.$/.test(w) && next && (MONTH.test(next) || /^[a-zäöü]/.test(next))) return false;
  return true;
}

/** طول هر تکه (تعداد واژه) را برمی‌گرداند */
function cutSentence(words: string[]): number[] {
  const n = words.length;
  if (n <= SHORT) return [n];
  const cuts: number[] = [0];
  for (let i = 1; i < n; i++) {
    const last = cuts[cuts.length - 1];
    const w = bare(words[i]);
    const min = COORD.has(w) ? 2 : LINK.has(w) || /[,;:–—]$/.test(words[i - 1]) ? 3 : 0;
    if (min && i - last >= min && n - i >= min) cuts.push(i);
  }
  cuts.push(n);
  const out: number[] = [];
  const halve = (a: number, b: number) => {
    const len = b - a;
    if (len <= MAX) { out.push(len); return; }
    const mid = a + len / 2;
    let best = Math.round(mid), dist = Infinity;
    for (let i = a + 3; i <= b - 3; i++) {
      const d = Math.abs(i - mid);
      if (PREP.has(bare(words[i])) && d < dist && d <= len / 4) { best = i; dist = d; }
    }
    halve(a, best); halve(best, b);
  };
  for (let k = 0; k < cuts.length - 1; k++) halve(cuts[k], cuts[k + 1]);
  return out;
}

/** برای متن بدون زمان: هر خط → چند خط کوتاه */
export function chunkText(text: string): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let from = 0;
  words.forEach((w, i) => {
    if (i < words.length - 1 && !endsHere(w, words[i + 1])) return;
    const sentence = words.slice(from, i + 1);
    from = i + 1;
    let at = 0;
    for (const len of cutSentence(sentence)) { out.push(sentence.slice(at, at + len).join(' ')); at += len; }
  });
  return out;
}

/** برای زیرنویس زمان‌دار: زمان هر واژه به نسبت تعداد حروف داخل cue خودش حساب می‌شود */
export function chunkSegs(segs: Seg[]): Seg[] {
  const toks: Tok[] = [];
  const out: Seg[] = [];
  let prevEnd = -Infinity;

  const flush = () => {
    if (!toks.length) return;
    let at = 0;
    for (const len of cutSentence(toks.map(t => t.w))) {
      const part = toks.slice(at, at + len);
      at += len;
      out.push({
        start: Math.round(part[0].start * 1000) / 1000,
        end: Math.round(part[part.length - 1].end * 1000) / 1000,
        de: part.map(t => t.w).join(' '),
      });
    }
    toks.length = 0;
  };
  const push = (t: Tok) => {
    const last = toks[toks.length - 1];
    if (last && (t.gap || endsHere(last.w, t.w))) flush();
    toks.push(t);
  };

  for (const s of segs) {
    const words = s.de.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { flush(); out.push({ ...s }); prevEnd = s.end; continue; }
    const total = words.reduce((a, w) => a + w.length + 1, 0);
    let t = s.start;
    words.forEach((w, i) => {
      const end = i === words.length - 1 ? s.end : t + ((s.end - s.start) * (w.length + 1)) / total;
      push({ w, start: t, end, gap: i === 0 && s.start - prevEnd > MAX_GAP });
      t = end;
    });
    prevEnd = s.end;
  }
  flush();

  // ترجمه فقط برای جمله‌ای می‌ماند که متنش تغییر نکرده
  return out.map(o => {
    const same = segs.find(s => s.de.trim() === o.de && s.fa);
    return same ? { ...o, fa: same.fa } : o;
  });
}
