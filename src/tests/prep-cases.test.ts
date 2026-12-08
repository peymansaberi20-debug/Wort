import test from 'node:test';
import assert from 'node:assert/strict';
import { PREP_CASES, prepEntryOf, prepVPFor, isPrepPos } from '../data/prepCases';

test('جدول حروف اضافه: حالت‌های پایه درست‌اند', () => {
  const k = (p: string) => prepEntryOf(p)?.kase;
  assert.equal(k('mit'), 'D');
  assert.equal(k('für'), 'A');
  assert.equal(k('während'), 'G');
  assert.equal(k('bezüglich'), 'G');
  for (const p of ['an', 'auf', 'hinter', 'in', 'neben', 'über', 'unter', 'vor', 'zwischen']) assert.equal(k(p), 'A/D', p);
  for (const p of ['durch', 'gegen', 'ohne', 'um', 'bis', 'entlang']) assert.equal(k(p), 'A', p);
  for (const p of ['aus', 'außer', 'bei', 'nach', 'seit', 'von', 'zu']) assert.equal(k(p), 'D', p);
});

test('جدول: تکراری ندارد و دوحالته‌ها دو مثال دارند', () => {
  const names = PREP_CASES.map(e => e.prep);
  assert.equal(new Set(names).size, names.length);
  for (const e of PREP_CASES) {
    assert.ok(e.fa && e.ex && e.exFa, e.prep);
    if (e.kase === 'A/D') assert.ok(e.ex2 && e.ex2Fa, e.prep);
  }
});

test('prepVPFor: نقش حرف اضافه یا خالی؛ نقش دیگر دست‌نخورده', () => {
  assert.equal(prepVPFor({ de: 'mit', pos: 'Präposition (حرف اضافه)' })?.kase, 'D');
  assert.equal(prepVPFor({ de: 'für', pos: 'حرف اضافه' })?.kase, 'A');
  assert.equal(prepVPFor({ de: 'Während', pos: '' })?.kase, 'G');
  assert.equal(prepVPFor({ de: 'waehrend', pos: undefined })?.kase, 'G');
  assert.equal(prepVPFor({ de: 'mit +D', pos: 'Präposition' })?.verb, 'mit');
  assert.equal(prepVPFor({ de: 'seit', pos: 'Konjunktion (حرف ربط)' }), null);
  assert.equal(prepVPFor({ de: 'gehen', pos: 'فعل' }), null);
  assert.equal(prepVPFor({ de: 'in der Nähe von', pos: 'Präposition' }), null);
  assert.equal(prepVPFor({ de: 'Haus', pos: 'اسم' }), null);
});

test('isPrepPos', () => {
  assert.equal(isPrepPos('Präposition (حرف اضافه)'), true);
  assert.equal(isPrepPos('Preposition'), true);
  assert.equal(isPrepPos('فعل'), false);
});
