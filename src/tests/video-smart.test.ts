import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSubs, gapQuiz, sentencesWords } from '../utils/videoSmart';

test('word extraction: umlauts, hyphen, digits and punctuation', () => {
  assert.deepEqual(sentencesWords('„Über 20 E-Autos“, sagt Jürgen!'), ['Über', 'E-Autos', 'sagt', 'Jürgen']);
});

test('score counts running words; new words have frequency and first example', () => {
  const a = analyzeSubs(['Die Wohnung ist teuer.', 'Teuer, sehr teuer!'], new Set(['wohnung']));
  assert.equal(a.total, 7);
  assert.equal(a.known, 4); // die, Wohnung, ist, sehr
  assert.equal(a.unique, 5);
  assert.equal(a.pct, 80); // (5 − 1) / 5
  assert.deepEqual(a.fresh.map(f => [f.key, f.count, f.example]), [['teuer', 3, 'Die Wohnung ist teuer.']]);
});

test('inflected forms of known words count as known; empty input is 0%', () => {
  assert.equal(analyzeSubs(['Wohnungen'], new Set(['wohnung'])).pct, 100);
  assert.equal(analyzeSubs([], new Set()).pct, 0);
});

test('gap quiz blanks the answer and offers 4 options', () => {
  const a = analyzeSubs(['Heute steigen die Mieten.', 'Viele Familien suchen dringend Hilfe.'], new Set());
  const q = gapQuiz(a, 5, () => 0.3);
  assert.equal(q.length, 2);
  for (const x of q) {
    assert.ok(x.q.includes('_____') && !x.q.includes(x.answer));
    assert.equal(new Set(x.options).size, 4);
    assert.ok(x.options.includes(x.answer));
  }
});
