/**
 * skillDetail.ts — تبدیل دادهٔ هر مهارت (Lesen / Hören / Schreiben / Sprechen) به یک «عکس فوری» قابل ذخیره
 * تا در آزمون کامل ۴ مهارت، خود سؤال‌ها، پاسخ‌های تو و پاسخ درست هم همراه نتیجه ذخیره شوند.
 * هر تابع فقط دادهٔ موجود را می‌خواند و چیزی در تمرین‌ها تغییر نمی‌دهد.
 */
import type { SkillBlock, SkillDetail, SkillItem } from './trainerKit';

const letter = (i: number) => String.fromCharCode(65 + i);
const nonEmpty = (b: SkillBlock | null): b is SkillBlock => !!b && !!(b.text || b.items?.length);

/** Lesen: متن هر Teil + سؤال‌ها با گزینه‌ها، پاسخ تو و پاسخ درست */
export const lesenDetail = (exam: any, answers: Record<number, string>): SkillDetail => ({
  title: exam?.title,
  blocks: (exam?.parts || []).map((p: any): SkillBlock => ({
    h: `Teil ${p.partNumber} — ${p.partTitle}`,
    text: [p.instruction, p.text].filter(Boolean).join('\n\n'),
    items: (p.questions || []).map((q: any): SkillItem => ({
      q: `${q.id}. ${q.question}\n${(q.options || []).map((o: string, i: number) => `${letter(i)}) ${o}`).join('\n')}`,
      user: answers[q.id],
      correct: q.correct,
      ok: answers[q.id] === q.correct,
      note: q.explanation || undefined
    }))
  })).filter(nonEmpty)
});

/** Hören: Transkript + هر بخش سؤال‌ها (نتیجهٔ تصحیح از res.details) */
export const hoerenDetail = (ex: any, transcript: string, res: any): SkillDetail => {
  const item = (id: string, q: string): SkillItem => {
    const d = res?.details?.[id];
    return { q, user: d?.given, correct: d?.expected, ok: d ? d.points === 1 : undefined, note: d?.feedbackFa || d?.feedback || undefined };
  };
  const blocks: (SkillBlock | null)[] = [
    transcript ? { h: 'Transkript', text: transcript } : null,
    { h: 'Richtig / Falsch', items: (ex?.part1TF || []).map((q: any, i: number) => item(`tf-${i}`, q.statement)) },
    { h: 'Multiple Choice', items: (ex?.part2MC || []).map((q: any, i: number) => item(`mc-${i}`, `${q.question}\n${(q.options || []).map((o: string, k: number) => `${letter(k)}) ${o}`).join('\n')}`)) },
    { h: 'Lückentext', items: (ex?.part3Gap || []).map((q: any, i: number) => item(`gap-${i}`, q.sentence)) },
    { h: 'Offene Fragen', items: (ex?.part4Short || []).map((q: any, i: number) => item(`short-${i}`, q.question)) },
    { h: 'Wortschatz', items: (ex?.vocabulary || []).map((q: any, i: number) => item(`v-${i}`, q.word)) }
  ];
  return { title: ex?.title, blocks: blocks.filter(nonEmpty) };
};

/** Schreiben: Aufgabe (+ Ausgangstext) + متن تو + نسخهٔ اصلاح‌شده با اشکالات */
export const schreibenDetail = (label: string, task: string, sourceText: string, written: string, corrected: string, issues: any[]): SkillDetail => {
  const blocks: (SkillBlock | null)[] = [
    task ? { h: 'Aufgabe', text: [task, sourceText ? `— Ausgangstext —\n${sourceText}` : ''].filter(Boolean).join('\n\n') } : null,
    written ? { h: 'Dein Text', text: written } : null,
    {
      h: 'Korrigierte Fassung',
      text: corrected,
      items: (issues || []).map((i: any): SkillItem => ({ q: i.wrong, correct: i.correct, ok: false, note: [i.type, i.why_fa].filter(Boolean).join(': ') }))
    }
  ];
  return { title: label, blocks: blocks.filter(nonEmpty) };
};

/** Sprechen: هر Teil با تکلیف و گفتگو + اصلاحات + پاسخ نمونه */
export const sprechenDetail = (parts: any[], msgs: any[], rep: any): SkillDetail => {
  const blocks: (SkillBlock | null)[] = [
    ...(parts || []).map((p: any, i: number): SkillBlock => ({
      h: p.title_de,
      text: [p.task_de, p.sheet || '', '', ...(msgs || []).filter((m: any) => m.part === i).map((m: any) => `${m.who === 'ai' ? 'Prüfer/in' : 'Du'}: ${m.text}`)].join('\n')
    })),
    {
      h: 'Korrekturen',
      items: (rep?.corrections || []).map((c: any): SkillItem => ({ q: c.original, correct: c.corrected, ok: false, note: c.why_fa }))
    },
    rep?.model_answer_de ? { h: 'Musterantwort', text: rep.model_answer_de } : null
  ];
  return { title: 'Sprechen', blocks: blocks.filter(nonEmpty) };
};
