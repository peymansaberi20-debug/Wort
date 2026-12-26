import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { faKey, sensesAt, trapHint } from '../utils/genderHomonyms';
import { googleLines, setTrEngine } from '../utils/faTranslate';

const arts = (w: string, before: string) => sensesAt(w, before)?.map(x => x.art);
after(() => { setTimeout(() => process.exit(), 100); });

test('article before the noun picks the meaning', () => {
  assert.deepEqual(arts('Steuer', 'Wollen Sie das '), ['das']);
  assert.deepEqual(arts('Steuer', 'Er sitzt am '), ['das']);
  assert.deepEqual(arts('Steuer', 'das große '), ['das']);
  assert.deepEqual(arts('Steuer', 'Wir zahlen die '), ['die']);
  assert.deepEqual(arts('Steuer', 'Ich zahle '), ['die', 'das']);
  assert.equal(arts('Haus', 'das '), undefined);
  assert.match(trapHint('Wollen Sie das Steuer übernehmen?'), /steering wheel/);
  assert.equal(trapHint('Die Steuer ist hoch.'), '');
  assert.equal(faKey('Die Steuer ist hoch.'), 'Die Steuer ist hoch.');
});

test('without an AI key Google is still used', async () => {
  setTrEngine('auto');
  globalThis.fetch = (async () => ({ ok: true, json: async () => [[['سلام']]] })) as any;
  assert.equal((await googleLines(['Nimm das Steuer!'])).get('Nimm das Steuer!'), 'سلام');
});
