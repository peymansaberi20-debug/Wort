/** ساخت آزمون Hören با قالب رسمی: برای هر بخش یک درخواست جدا، با بررسی دقیق تعداد سؤال‌ها. */
import { getHoerenFormat, type HoerenFormat, type HoerenPartSpec } from '../data/hoerenFormats';

export type OfficialPart = { name: string; instruction: string; plays: number; points: number; texts: string[] };
export type OfficialTF = { statement: string; answer: boolean; explanation: string; translation?: string; part: number; item: number };
export type OfficialMC = { question: string; options: string[]; answerIndex: number; explanation: string; translation?: string; part: number; item: number };
type PartResult = { texts: string[]; tf: OfficialTF[]; mc: OfficialMC[] };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const need = (v: unknown, what: string) => { const s = str(v); if (!s) throw new Error('missing ' + what); return s; };

export function buildPartPrompt(f: HoerenFormat, level: string, i: number, topic: string): string {
  const p = f.parts[i];
  const who = p.tasks.some(t => t.kind === 'who');
  const perText = p.tasks.map(t => t.kind === 'tf' ? `"tf": exactly ${t.count} Richtig/Falsch statement(s)`
    : t.kind === 'mc' ? `"mc": exactly ${t.count} multiple-choice question(s) with exactly 3 options`
      : `"mc": exactly ${t.count} items of the task "Wer sagt das?": "question" is a statement, "options" are exactly the 3 speaker names (moderator first, identical order in every item)`);
  return `You write original practice material for the listening module of "${f.label}", Teil ${i + 1} (${p.name}).
CEFR level ${level}: vocabulary, grammar, speed of ideas and distractors must match this level exactly.
Text type: ${p.genre}. Main topic area: "${topic}".${p.texts > 1 ? ` Write ${p.texts} INDEPENDENT texts on different situations.` : ''}
Each text has ${p.words} words of natural spoken German. Write ONLY the spoken words: no speaker labels, stage directions or markdown.
The audio is read by ONE voice, so in dialogues every change of speaker must be clear from the words themselves${who ? '; the moderator introduces the guests and addresses each one by name right before they speak' : ''}.
For every text: ${perText.join(' and ')}.
Questions follow the order of the information in the text, paraphrase it instead of copying it, and have plausible distractors. Every answer must follow clearly from the text. Mix true and false answers and vary the correct option.
Return ONLY JSON:
{"texts":[{"transcript":"...","tf":[{"statement":"...","answer":true,"explanation":"short reason in German","translation":"ترجمه فارسی"}],"mc":[{"question":"...","options":["...","...","..."],"answerIndex":0,"explanation":"short reason in German","translation":"ترجمه فارسی"}]}]}
Use an empty array for a question type that is not requested. "texts" has exactly ${p.texts} element(s).`;
}

export const partCheck = (p: HoerenPartSpec, part: number) => (data: any): PartResult => {
  const texts = data?.texts;
  if (!Array.isArray(texts) || texts.length < p.texts) throw new Error('text count');
  const out: PartResult = { texts: [], tf: [], mc: [] };
  const [minW] = p.words.split('-').map(Number);
  texts.slice(0, p.texts).forEach((t: any, item: number) => {
    const tr = need(t?.transcript, 'transcript');
    if (tr.split(/\s+/).length < minW * 0.6) throw new Error('text too short');
    out.texts.push(tr);
    for (const task of p.tasks) {
      const list = task.kind === 'tf' ? t?.tf : t?.mc;
      if (!Array.isArray(list) || list.length < task.count) throw new Error('question count');
      list.slice(0, task.count).forEach((q: any) => {
        const base = { explanation: str(q?.explanation), translation: str(q?.translation), part, item };
        if (task.kind === 'tf') {
          const a = String(q?.answer).toLowerCase();
          if (a !== 'true' && a !== 'false') throw new Error('bad answer');
          out.tf.push({ ...base, statement: need(q?.statement, 'statement'), answer: a === 'true' });
        } else {
          const options = Array.isArray(q?.options) ? q.options.map(str).filter(Boolean) : [];
          const answerIndex = Number(q?.answerIndex);
          if (options.length !== 3 || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 2) throw new Error('bad options');
          out.mc.push({ ...base, question: need(q?.question, 'question'), options, answerIndex });
        }
      });
    }
  });
  return out;
};

type Ask = <T>(prompt: string, check: (d: any) => T, o: { timeoutMs: number }) => Promise<T>;

export async function buildOfficialExam(examType: string, level: string, topics: string[], ask: Ask, onProg?: (s: string) => void) {
  const f = getHoerenFormat(examType, level);
  if (!f) throw new Error('قالب رسمی این آزمون ثبت نشده است.');
  const pool = [...topics].sort(() => Math.random() - 0.5);
  const parts: OfficialPart[] = [], tf: OfficialTF[] = [], mc: OfficialMC[] = [];
  for (let i = 0; i < f.parts.length; i++) {
    const p = f.parts[i];
    onProg?.(`Teil ${i + 1} از ${f.parts.length}`);
    const r = await ask(buildPartPrompt(f, level, i, pool[i % pool.length]), partCheck(p, i), { timeoutMs: 120000 });
    parts.push({ name: p.name, instruction: p.instruction, plays: p.plays, points: p.points, texts: r.texts });
    tf.push(...r.tf); mc.push(...r.mc);
  }
  return { format: f, parts, tf, mc, transcript: parts.flatMap(p => p.texts).join('\n') };
}

/** شماره‌گذاری سؤال‌ها به ترتیب آزمون: بخش → متن → (R/F سپس a/b/c) */
export function orderedQuestions(ex: { parts?: OfficialPart[]; part1TF: any[]; part2MC: any[] }) {
  const out: { kind: 'tf' | 'mc'; idx: number; part: number; item: number; no: number }[] = [];
  (ex.parts || []).forEach((p, part) => p.texts.forEach((_, item) => {
    (['tf', 'mc'] as const).forEach(kind => (kind === 'tf' ? ex.part1TF : ex.part2MC).forEach((q, idx) => {
      if (q.part === part && q.item === item) out.push({ kind, idx, part, item, no: out.length + 1 });
    }));
  }));
  return out;
}
