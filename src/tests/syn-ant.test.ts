import test from 'node:test';
import assert from 'node:assert/strict';
import { tableRows, tableColumns, buildClusters, mergeLibAnswers, bankPrintGroups, bankItems, buildPool, pickSession, makeChoices, judgeTyped, libItems, stripArt, splitList, Item, LibWord } from '../utils/synAnt';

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

test('tableRows: every word appears once — never as Wort and as Synonym, never in two rows', () => {
  const rows = tableRows([]);
  const wort = new Set(rows.map(r => r.key));
  const seen = new Set<string>();
  rows.forEach(r => r.syn.forEach(x => { assert.ok(!seen.has(x.toLowerCase()), x); seen.add(x.toLowerCase()); }));
  assert.ok(rows.every(r => !r.syn.some(x => rows.some(o => o !== r && o.word.toLowerCase() === x.toLowerCase()))));
  assert.ok(wort.size === rows.length);
});

test('tableRows: Wort is the lowest level; synonyms sit in their level column', () => {
  const r = tableRows([]).find(x => x.word === 'wichtig')!;
  assert.equal(r.lvl, 'A1');
  assert.ok(r.synBy.B2.includes('bedeutend') && r.synBy.C1.includes('bedeutsam'));
  assert.deepEqual(r.ant, ['unwichtig']);
  // verwenden / benutzen / nutzen / einsetzen are one row; noun «der Nutzen» is a different word
  const v = tableRows([]).find(x => x.syn.includes('benutzen') || x.word === 'benutzen')!;
  assert.ok([v.word, ...v.syn].includes('nutzen') && [v.word, ...v.syn].includes('einsetzen'));
});

test('tableColumns: empty level columns are dropped; single antonym column unless a row has several', () => {
  const one = tableRows([]).filter(r => r.word === 'wichtig' || r.word === 'unwichtig');
  const c1 = tableColumns(one, 'both');
  assert.deepEqual(c1.syn, ['B2', 'C1']);
  assert.equal(c1.ant, null);
  const multi = tableRows([]).filter(r => r.word === 'alt');
  assert.ok(tableColumns(multi, 'both').ant !== null);
  assert.deepEqual(tableColumns(one, 'ant').syn, []);
});

test('practice: every member of a merged row is asked, not only Wort', () => {
  const items = bankItems();
  const prompts = items.filter(i => i.kind === 'syn').map(i => i.prompt);
  assert.ok(prompts.includes('wichtig') && prompts.includes('bedeutend') && prompts.includes('bedeutsam'));
  const bd = items.find(i => i.kind === 'syn' && i.prompt === 'bedeutend')!;
  assert.ok(bd.answers.includes('wichtig') && bd.answers.includes('bedeutsam'));
  const an = items.find(i => i.kind === 'ant' && i.prompt === 'bedeutend')!;
  assert.deepEqual(an.answers, ['unwichtig']);
});

test('lib answers are extended with the merged row', () => {
  const ws: LibWord[] = [{ id: '1', de: 'wichtig', fa: 'مهم', syn: 'relevant', pos: 'صفت' }];
  const it = mergeLibAnswers(libItems(ws), ws)[0];
  assert.ok(it.answers.includes('relevant') && it.answers.includes('bedeutend'));
  assert.equal(buildClusters({ bank: false, user: false, words: ws }).length, 1);
});

test('tableRows: source selection (bank / my words) and a single main translation', () => {
  const w: LibWord[] = [{ id: 'x1', de: 'Zorn', fa: 'خشم، غضب', syn: 'Wut', ant: 'Ruhe' }];
  const onlyBank = tableRows(w, { bank: true, words: false });
  const onlyWords = tableRows(w, { bank: false, words: true });
  const both = tableRows(w, { bank: true, words: true });
  assert.ok(!onlyBank.some(r => r.word === 'Zorn' || r.syn.includes('Wut')));
  assert.ok(onlyWords.length >= 1 && onlyWords.every(r => r.word === 'Zorn' || r.syn.includes('Zorn') || r.syn.includes('Wut') || r.ant.length > 0));
  assert.ok(both.length >= onlyBank.length);
  assert.equal(tableRows(w, { bank: false, words: false }).length, 0);
  [...onlyBank, ...both].forEach(r => assert.ok(!/[\/،؛]/.test(r.fa.replace(/\([^)]*\)/g, '')), 'single translation: ' + r.fa));
  const zr = onlyWords.find(r => r.word === 'Zorn' || r.syn.includes('Zorn'))!;
  assert.ok(zr, 'row for Zorn exists');
  assert.ok(!/[\/،؛]/.test(zr.fa), 'single main translation: ' + zr.fa);
  assert.ok(zr.faAll.includes('خشم'));
});

test('tableRows: category filter only affects «my words», not the bank', () => {
  const ws: LibWord[] = [
    { id: '1', de: 'Auto', art: 'das', fa: 'ماشین', syn: 'Wagen', cat: 'A' },
    { id: '2', de: 'Haus', art: 'das', fa: 'خانه', syn: 'Gebäude', cat: 'B' },
  ];
  const all = tableRows(ws, { bank: false, words: true });
  assert.equal(all.length, 2);
  const onlyA = tableRows(ws, { bank: false, words: true }, new Set(['A']));
  assert.equal(onlyA.length, 1);
  assert.ok(/Auto|Wagen/.test(onlyA[0].word));
  // خالی = همهٔ دسته‌ها
  assert.equal(tableRows(ws, { bank: false, words: true }, new Set()).length, 2);
  // بانک داخلی با فیلتر دسته دست‌نخورده می‌ماند
  assert.equal(tableRows([], { bank: true, words: false }).length, tableRows(ws, { bank: true, words: false }, new Set(['A'])).length);
});
