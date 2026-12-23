import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getHoerenFormat, questionCount } from '../data/hoerenFormats';
import { buildOfficialExam, orderedQuestions, partCheck } from '../utils/hoerenExam';

/** پاسخ ساختگی AI با تعداد درست برای هر بخش */
const fake = (prompt: string) => {
  const n = Number(prompt.match(/exactly (\d+) element/)![1]);
  const tf = Number(prompt.match(/"tf": exactly (\d+)/)?.[1] || 0);
  const mc = Number(prompt.match(/"mc": exactly (\d+)/)?.[1] || 0);
  return { texts: Array.from({ length: n }, () => ({
    transcript: Array(900).fill('Wort').join(' '),
    tf: Array.from({ length: tf }, () => ({ statement: 's', answer: true })),
    mc: Array.from({ length: mc }, () => ({ question: 'q', options: ['a', 'b', 'c'], answerIndex: 1 }))
  })) };
};
const ask = async <T,>(p: string, check: (d: any) => T) => check(fake(p));

test('official item counts', () => {
  const count = (e: string, l: string) => questionCount(getHoerenFormat(e, l)!);
  assert.equal(count('Telc', 'B2'), 20);
  assert.equal(count('Telc', 'B1'), 20);
  assert.equal(count('Goethe', 'B1'), 30);
  assert.equal(count('Goethe', 'B2'), 30);
  assert.equal(getHoerenFormat('Telc', 'C1'), null);
});

test('telc B2 build: 5 + 10 + 5 richtig/falsch, 75 points, one play', async () => {
  const r = await buildOfficialExam('Telc', 'B2', ['a', 'b', 'c'], ask);
  assert.equal(r.tf.length, 20);
  assert.equal(r.mc.length, 0);
  assert.deepEqual(r.parts.map(p => p.plays), [1, 1, 1]);
  const order = orderedQuestions({ parts: r.parts, part1TF: r.tf, part2MC: r.mc });
  assert.equal(order.length, 20);
  assert.equal(order.reduce((s, q) => s + r.parts[q.part].points, 0), 75);
});

test('Goethe B2: short texts keep R/F before multiple choice', async () => {
  const r = await buildOfficialExam('Goethe', 'B2', ['a', 'b', 'c', 'd'], ask);
  const order = orderedQuestions({ parts: r.parts, part1TF: r.tf, part2MC: r.mc });
  assert.deepEqual(order.slice(0, 4).map(q => q.kind), ['tf', 'mc', 'tf', 'mc']);
  assert.equal(order.length, 30);
});

test('wrong question count is rejected', () => {
  const p = getHoerenFormat('Telc', 'B2')!.parts[1];
  assert.throws(() => partCheck(p, 1)({ texts: [{ transcript: Array(900).fill('x').join(' '), tf: [{ statement: 's', answer: true }] }] }));
});
