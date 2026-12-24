import test from 'node:test';
import assert from 'node:assert/strict';
import { findVocabWord } from '../utils/vocabFind';

test('subtitle token resolves to the library entry', () => {
  const words = [
    { id: 'a', de: 'ankommen', conj: 'er kommt an', perf: 'ist angekommen' },
    { id: 'w', de: 'warten auf + A', perf: 'hat gewartet' },
    { id: 'e', de: 'essen' },
    { id: 'E', de: 'Essen', art: 'das' },
    { id: 'h', de: 'Haus', art: 'das', pl: 'die Häuser' },
  ] as any[];
  const id = (t: string) => findVocabWord(t, words)?.id ?? null;
  assert.equal(id('kommt'), 'a');
  assert.equal(id('angekommen'), 'a');
  assert.equal(id('gewartet'), 'w');
  assert.equal(id('warten'), 'w');
  assert.equal(id('Essen'), 'E');
  assert.equal(id('essen'), 'e');
  assert.equal(id('Häuser'), 'h');
  assert.equal(id('auf'), null);
  assert.equal(id('an'), null);
  assert.equal(id('teuer'), null);
});
