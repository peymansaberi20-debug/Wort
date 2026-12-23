import test from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES, CATS } from '../data/phrasebank';
import { makeCloze, judgeCloze, judgeFull, grade, buildQueue, expectedFull, PhraseRec } from '../utils/phrases';

test('phrasebank: all kinds present, ids unique, every item has de+fa and a valid category', () => {
  const kinds = new Set(PHRASES.map(p => p.kind));
  assert.deepEqual([...kinds].sort(), ['idiom', 'kolloc', 'nvv', 'redemittel']);
  assert.equal(new Set(PHRASES.map(p => p.id)).size, PHRASES.length);
  PHRASES.forEach(p => {
    assert.ok(p.de && p.fa, p.id);
    assert.ok(CATS[p.kind].some(c => c.id === p.cat), p.id);
  });
  console.log('phrases:', PHRASES.length);
});

test('makeCloze uses *marker*, falls back to longest word', () => {
  const c = makeCloze('in *Betracht* ziehen');
  assert.deepEqual([c.before, c.answer, c.after], ['in ', 'Betracht', ' ziehen']);
  const a = makeCloze('Kommen wir nun zu ...');
  assert.equal(a.answer, 'Kommen');
  // every item yields a non-empty answer that appears in its text
  PHRASES.forEach(p => { const k = makeCloze(p.de); assert.ok(k.answer.length > 0, p.id); assert.ok(p.de.replace(/\*/g, '').includes(k.answer), p.id); });
});

test('judgeCloze: case/umlaut-insensitive, typo → close, wrong → bad', () => {
  const c = makeCloze('zur *Verfügung* stellen');
  assert.equal(judgeCloze('verfuegung', c, 'zur *Verfügung* stellen'), 'ok');
  assert.equal(judgeCloze('Verfügung', c, 'zur *Verfügung* stellen'), 'ok');
  assert.equal(judgeCloze('Verfugung', c, 'zur *Verfügung* stellen'), 'close');
  assert.equal(judgeCloze('Hilfe', c, 'zur *Verfügung* stellen'), 'bad');
  assert.equal(judgeCloze('', c, 'x'), 'bad');
});

test('judgeFull ignores ... and (+A)', () => {
  assert.equal(expectedFull('*Rücksicht* nehmen auf (+A)'), 'Rücksicht nehmen auf');
  assert.equal(judgeFull('rücksicht nehmen auf', '*Rücksicht* nehmen auf (+A)'), 'ok');
  assert.equal(judgeFull('Rucksicht nehmen auf', '*Rücksicht* nehmen auf (+A)'), 'close');
  assert.equal(judgeFull('etwas ganz anderes', '*Rücksicht* nehmen auf (+A)'), 'bad');
});

test('leitner: correct moves up and schedules; wrong resets and is due immediately', () => {
  const t0 = 1_000_000;
  let r = grade(undefined, 'a', true, t0);
  assert.equal(r.box, 1); assert.equal(r.due, t0 + 86400000);
  r = grade(r, 'a', true, t0); assert.equal(r.box, 2);
  r = grade(r, 'a', false, t0); assert.equal(r.box, 0); assert.equal(r.due, t0); assert.equal(r.bad, 1);
});

test('buildQueue: due first, then unseen; learned-and-not-due excluded', () => {
  const items = ['a', 'b', 'c', 'd'].map(id => ({ id }));
  const now = 10_000_000;
  const recs: Record<string, PhraseRec> = {
    a: { id: 'a', box: 2, due: now + 5 * 86400000, ok: 2, bad: 0, last: now },
    b: { id: 'b', box: 0, due: now - 1000, ok: 0, bad: 1, last: now - 5000 }
  };
  assert.deepEqual(buildQueue(items, recs, 10, now).map(i => i.id), ['b', 'c', 'd']);
  assert.equal(buildQueue(items, recs, 2, now).length, 2);
});
