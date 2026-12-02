import test from 'node:test';
import assert from 'node:assert/strict';
import { baseKey, altKey, indexWords, isCovered, computeCoverage } from '../utils/vocabCoverage';
import { REF_B2, REF_B2_SECTIONS } from '../data/refB2';

test('baseKey strips article, sich, case marks, slash, umlauts', () => {
  assert.equal(baseKey('die Entscheidung'), 'entscheidung');
  assert.equal(baseKey('sich verlassen auf +A'), 'verlassen auf');
  assert.equal(baseKey('aus/führen'), 'ausfuehren');
  assert.equal(baseKey('Hochschulabschluss'), 'hochschulabschluss');
  assert.equal(baseKey('zusammenhängen mit +D'), 'zusammenhaengen mit');
  assert.equal(altKey('verlassen auf'), 'verlassen');
  assert.equal(altKey(baseKey('im Alleingang')), 'im alleingang');
});

test('isCovered: exact, verb+prep ↔ verb, article-insensitive', () => {
  const idx = indexWords([{ de: 'verlassen' }, { de: 'Krise', art: 'die' }, { de: 'ausführen' }]);
  assert.equal(isCovered({ de: 'sich verlassen auf +A', art: '', pos: 'فعل' }, idx), true);
  assert.equal(isCovered({ de: 'Krise', art: 'die', pos: 'اسم' }, idx), true);
  assert.equal(isCovered({ de: 'ausführen', art: '', pos: 'فعل' }, idx), true);
  assert.equal(isCovered({ de: 'Branche', art: 'die', pos: 'اسم' }, idx), false);
});

test('refB2: data integrity and computeCoverage', () => {
  assert.ok(REF_B2.length > 2000);
  assert.ok(REF_B2.every(r => r[0] && r[2] && r[6] >= 0 && r[6] < REF_B2_SECTIONS.length));
  const rows = REF_B2.map(r => ({ de: r[0], art: r[1], pos: r[4] }));
  const secOf = (i: number) => REF_B2[i][6];
  const none = computeCoverage([], rows, secOf, REF_B2_SECTIONS.length);
  assert.equal(none.covered, 0); assert.equal(none.pct, 0);
  assert.ok(none.sections.every(s => s.pct === 0 && s.missing.length === s.total));
  const half = computeCoverage(REF_B2.slice(0, 1000).map(r => ({ de: r[0], art: r[1] })), rows, secOf, REF_B2_SECTIONS.length);
  assert.ok(half.pct >= 48 && half.pct <= 52, 'pct=' + half.pct);
  const all = computeCoverage(REF_B2.map(r => ({ de: r[0], art: r[1] })), rows, secOf, REF_B2_SECTIONS.length);
  assert.equal(all.pct, 100);
});
