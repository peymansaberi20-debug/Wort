import test from 'node:test';
import assert from 'node:assert/strict';
import { bankPrintGroups, bankItems, buildPool, pickSession, makeChoices, judgeTyped, libItems, stripArt, splitList, Item, LibWord } from '../utils/synAnt';

let s = 1; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

test('bank: items exist for syn and ant with non-empty answers', () => {
  const b = bankItems();
  assert.ok(b.length > 400);
  assert.ok(b.every(i => i.prompt && i.answers.length > 0 && i.answers.every(Boolean)));
  assert.ok(b.some(i => i.kind === 'syn') && b.some(i => i.kind === 'ant'));
  // no item lists itself as its own answer
  assert.ok(b.every(i => !i.answers.map(a => a.toLowerCase()).includes(i.prompt.toLowerCase())));
});

test('libItems uses syn/ant fields; empty fields are skipped', () => {
  const ws: LibWord[] = [
    { id: '1', de: 'Auto', art: 'das', fa: 'ماشین', syn: 'Wagen, PKW', ant: '' },
    { id: '2', de: 'groß', fa: 'بزرگ', ant: 'klein', pos: 'صفت' },
    { id: '3', de: 'Tisch', art: 'der', fa: 'میز' }
  ];
  const it = libItems(ws);
  assert.equal(it.length, 2);
  assert.deepEqual(it[0].answers, ['Wagen', 'PKW']);
  assert.equal(it[0].wordId, '1'); assert.equal(it[0].pos, 'n'); assert.equal(it[1].kind, 'ant');
  assert.deepEqual(splitList('a, b; c،d'), ['a', 'b', 'c', 'd']);
  assert.equal(stripArt('der Tisch'), 'Tisch');
});

test('buildPool filters by source, kind, category and ids', () => {
  const ws: LibWord[] = [{ id: '1', de: 'Auto', art: 'das', syn: 'Wagen', cat: 'A' }, { id: '2', de: 'groß', ant: 'klein', cat: 'B' }];
  assert.equal(buildPool(ws, { lib: true, bank: false, kinds: 'both' }).length, 2);
  assert.equal(buildPool(ws, { lib: true, bank: false, kinds: 'syn' }).length, 1);
  assert.equal(buildPool(ws, { lib: true, bank: false, kinds: 'both', cats: new Set(['B']) }).length, 1);
  assert.equal(buildPool(ws, { lib: true, bank: true, kinds: 'both', ids: new Set(['1']) }).length, 1); // ids → bank off
  assert.ok(buildPool([], { lib: true, bank: true, kinds: 'both' }).length > 400);
});

test('pickSession: size cap and no duplicate (word, kind)', () => {
  const pool = bankItems();
  const sess = pickSession(pool, 30, rnd);
  assert.equal(sess.length, 30);
  assert.equal(new Set(sess.map(i => i.kind + '|' + i.prompt.toLowerCase())).size, 30);
});

test('makeChoices: 4 unique options, exactly one acceptable answer, article not leaked', () => {
  const pool = bankItems();
  for (let k = 0; k < 300; k++) {
    const it = pool[Math.floor(rnd() * pool.length)];
    const { options, correct } = makeChoices(it, pool, rnd);
    assert.equal(options.length, 4, it.prompt);
    assert.equal(new Set(options.map(o => o.toLowerCase())).size, 4, it.prompt);
    assert.ok(options.includes(correct));
    const accept = new Set(it.answers.map(a => stripArt(a).toLowerCase()));
    assert.equal(options.filter(o => accept.has(o.toLowerCase())).length, 1, `${it.prompt}: ${options}`);
    assert.ok(options.every(o => !/^(der|die|das)\s/i.test(o)));
    assert.ok(!options.some(o => o.toLowerCase() === stripArt(it.prompt).toLowerCase()));
  }
});

test('makeChoices: opposite-kind trap is offered (synonym question includes the antonym)', () => {
  const pool = bankItems();
  const it = pool.find(i => i.kind === 'syn' && i.prompt === 'wichtig') as Item; // has antonym «unwichtig» in the bank
  let hit = 0;
  for (let k = 0; k < 40; k++) if (makeChoices(it, pool, rnd).options.includes('unwichtig')) hit++;
  assert.equal(hit, 40);
});

test('judgeTyped: case/umlaut/article tolerant; typo → close; wrong → bad', () => {
  const it: Item = { id: 'x', kind: 'syn', prompt: 'das Auto', promptFa: '', answers: ['der Wagen', 'der PKW'], answersFa: '', pos: 'n', src: 'bank' };
  assert.equal(judgeTyped('wagen', it).verdict, 'ok');
  assert.equal(judgeTyped('der Wagen', it).verdict, 'ok');
  assert.equal(judgeTyped('das Wagen', it).verdict, 'close');
  assert.equal(judgeTyped('Wagem', it).verdict, 'bad'); // too short for typo tolerance (<5 letters)
  const v: Item = { id: 'y', kind: 'syn', prompt: 'verbieten', promptFa: '', answers: ['untersagen'], answersFa: '', pos: 'v', src: 'bank' };
  assert.equal(judgeTyped('untersagn', v).verdict, 'close');
  assert.equal(judgeTyped('erlauben', v).verdict, 'bad');
  assert.equal(judgeTyped('  ', v).verdict, 'bad');
});

test('bank levels: every level A1..C1 has enough questions', () => {
  for (const level of ['A1', 'A2', 'B1', 'B2', 'C1']) {
    assert.ok(buildPool([], { lib: false, bank: true, kinds: 'both', level }).length >= 30, level);
  }
});

test('bankPrintGroups: one group per selected level, all levels when empty', () => {
  assert.deepEqual(bankPrintGroups('', 'both').map(g => g.level), ['A1', 'A2', 'B1', 'B2', 'C1']);
  assert.deepEqual(bankPrintGroups('B1', 'both').map(g => g.level), ['B1']);
  assert.equal(bankPrintGroups('C2', 'both').length, 0);
  assert.ok(bankPrintGroups('A1', 'syn')[0].rows.every(r => r.ant.length === 0));
});
