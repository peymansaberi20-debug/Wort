/**
 * فعل‌های جداشدنی (Trennbare Verben): «Ich rufe dich nicht an.» → لمس rufe یا an باید anrufen را بدهد.
 * اینجا فقط «آیا ممکن است؟» محلی تشخیص داده می‌شود؛ تصمیم نهایی با هوش مصنوعی است (با دیدن کل جمله)
 * و نتیجه کش می‌شود. اگر پیشوندی در انتهای هیچ بندی نباشد، هیچ پرسشی فرستاده نمی‌شود.
 */
import { generateWithGemini, parseAI } from './ai';
import { getExplain, saveExplain } from './aiCache';

const PREFIXES = new Set(('ab an auf aus bei da dabei dahin daran davon dar durch ein empor entgegen entlang fern fest fort frei ' +
  'gegenüber gleich her herab heran herauf heraus herbei herein herum herunter hervor hin hinab hinauf hinaus hinein ' +
  'hinter hinunter hinweg hinzu hoch kennen los mit nach nieder offen spazieren statt teil um unter über voll voran ' +
  'voraus vorbei vorüber vor weg weiter wider wieder zu zurecht zurück zusammen ran rauf raus rein rüber runter rum drauf dran').split(' '));

/** واژه‌هایی که خودشان هرگز فعل نیستند (مگر همان پیشوندِ آخرِ بند باشند) */
const NOT_VERB = new Set(('ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen der die das den dem des ' +
  'ein eine einen einem einer eines kein keine nicht und oder aber mein dein sein').split(' '));

/** بعد از پیشوند، این‌ها هم پایان بند حساب می‌شوند: «Er ruft an und fragt» ، «Er sieht besser aus als ich» */
const CLAUSE_WORDS = new Set(['und', 'oder', 'aber', 'sondern', 'denn', 'doch', 'als', 'wie']);

const lc = (s: string) => s.toLocaleLowerCase('de');

/** پیشوندهایی که در انتهای یک بند (یا خط زیرنویس) آمده‌اند */
export function particlesIn(sentence: string): string[] {
  const toks = String(sentence || '').match(/\p{L}+|[.,;:!?…\n()"„“”«»–—]/gu) || [];
  const out = new Set<string>();
  toks.forEach((t, i) => {
    const w = lc(t);
    if (!PREFIXES.has(w)) return;
    const next = toks[i + 1];
    if (next === undefined || !/^\p{L}/u.test(next) || CLAUSE_WORDS.has(lc(next))) out.add(w);
  });
  return [...out];
}

/** آیا ارزش دارد از هوش مصنوعی دربارهٔ فعل جداشدنی پرسیده شود؟ */
export function mayBeSeparable(word: string, sentence?: string): boolean {
  const w = String(word || '').trim();
  const s = String(sentence || '').trim();
  if (w.length < 2 || !/\s/.test(s)) return false;
  const parts = particlesIn(s);
  if (!parts.length) return false;
  if (parts.includes(lc(w))) return true;
  if (NOT_VERB.has(lc(w))) return false;
  // حرف بزرگ وسط جمله = اسم
  if (/^\p{Lu}/u.test(w)) {
    const at = s.search(new RegExp(`(?<!\\p{L})${w.replace(/[^\p{L}-]/gu, '')}(?!\\p{L})`, 'u'));
    const before = s.slice(0, Math.max(0, at)).trimEnd();
    if (before && !/[.!?…:\n"„“«»–—]$/.test(before)) return false;
  }
  return true;
}

/** جملهٔ دربرگیرندهٔ نویسهٔ idx (نقطهٔ «z. B.» و «3. Mai» جمله را نمی‌بُرد) */
export function sentenceAt(text: string, idx: number): string {
  const ends: number[] = [];
  const re = /[!?…\n]|(?<!\d)(?<!(?<!\p{L})\p{L})\./gu;
  for (let m = re.exec(text); m; m = re.exec(text)) ends.push(m.index);
  const start = ends.filter(e => e < idx).pop();
  const end = ends.find(e => e >= idx);
  return text.slice(start === undefined ? 0 : start + 1, end === undefined ? text.length : end + 1).replace(/\s+/g, ' ').trim();
}

/** زیرنویس: جمله‌ای که بین دو سه خط شکسته شده، دوباره کنار هم (با \n تا پایان خط هم مرز بماند) */
export function cueContext(lines: string[], i: number): string {
  const ended = (s: string) => /[.!?…]["“”»)]?\s*$/.test(s || '');
  let a = i, b = i;
  while (a > 0 && i - a < 2 && !ended(lines[a - 1])) a--;
  while (b < lines.length - 1 && b - i < 2 && !ended(lines[b])) b++;
  return lines.slice(a, b + 1).join('\n');
}

/* ── جملهٔ آخرین واژهٔ لمس‌شده (برای مسیرهایی که فقط خود واژه را می‌فرستند) ── */
let last = { word: '', sentence: '', at: 0 };
export const rememberSentence = (word: string, sentence: string): void => { last = { word, sentence, at: Date.now() }; };
export const recallSentence = (word: string): string =>
  (last.word === word && Date.now() - last.at < 3000 ? last.sentence : '');

export interface Separable { lemma: string; fa: string }

const MEM = new Map<string, Separable | null>();
const RUN = new Map<string, Promise<Separable | null>>();
const keyOf = (word: string, sentence: string) => `${word}|${sentence.replace(/[^\S\n]+/g, ' ').trim()}`;

/** undefined = هنوز پرسیده نشده، null = جداشدنی نیست */
export const cachedSeparable = (word: string, sentence: string): Separable | null | undefined => MEM.get(keyOf(word, sentence));

/** پاسخ مدل فقط وقتی پذیرفته می‌شود که مصدر واقعاً با یکی از پیشوندهای همین جمله شروع شود */
export function acceptLemma(lemma: string, sentence: string): string {
  const l = String(lemma || '').trim().replace(/\|/g, '').replace(/^sich\s+/i, '');
  return /^\p{Ll}+$/u.test(l) && particlesIn(sentence).some(p => l.startsWith(p) && l.length > p.length + 2) ? l : '';
}

export function resolveSeparable(word: string, sentence: string): Promise<Separable | null> {
  if (!mayBeSeparable(word, sentence)) return Promise.resolve(null);
  const key = keyOf(word, sentence);
  if (MEM.has(key)) return Promise.resolve(MEM.get(key)!);
  let p = RUN.get(key);
  if (!p) {
    p = (async () => {
      const saved = await getExplain<Separable>('sep1', [key]);
      if (saved) return saved.lemma ? saved : null;
      const text = await generateWithGemini(
        `German sentence (may be split over subtitle lines): ${JSON.stringify(sentence)}
The learner tapped the word "${word}". Is this word, in this sentence, the finite verb or the detached prefix of a separable verb (trennbares Verb) whose two parts stand apart? A preposition belonging to a noun or pronoun is NOT a prefix.
Reply ONLY a JSON array with one object: [{"lemma":"full infinitive such as anrufen, or empty if not","fa":"short Persian meaning of that verb in this sentence, or empty"}]`,
        { timeoutMs: 12000, retries: 1, lean: true });
      const r: any = parseAI(text)[0];
      if (!r) throw new Error('پاسخ خالی');
      const lemma = acceptLemma(r.lemma, sentence);
      const res = { lemma, fa: lemma ? String(r.fa || '').trim() : '' };
      saveExplain('sep1', [key], res);
      return lemma ? res : null;
    })()
      .then(r => { MEM.set(key, r); return r; })
      .finally(() => RUN.delete(key));
    RUN.set(key, p);
  }
  return p;
}
