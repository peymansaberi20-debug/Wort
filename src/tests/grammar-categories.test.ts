import test from 'node:test';
import assert from 'node:assert/strict';
import { ADJ_MODES } from '../data/adjektivData';
import { PRAEP_MODES } from '../data/praepData';
import { KONN_MODES } from '../data/konnData';
import { SATZ_MODES } from '../data/satzData';
import { WW_TOPICS } from '../utils/wordwallStore';
import { ALL_LEAVES, GRAM_CATEGORIES, MAPPED_WW_TOPICS, findLeafByMode, isEmptyLeaf, normQ, searchGrammar, wwTitleMatches } from '../data/grammarCategories';

const ids = (q: string) => searchGrammar(q).map(h => h.leaf.id);

test('دسته‌بندی گرامر: شناسه‌ها یکتا و هر تب نام فارسی و آلمانی دارد', () => {
  const all = ALL_LEAVES.map(h => h.leaf.id);
  assert.equal(new Set(all).size, all.length);
  for (const { leaf } of ALL_LEAVES) {
    assert.ok(leaf.fa.trim(), `fa خالی: ${leaf.id}`);
    assert.ok(/[A-Za-zÄÖÜäöüß]/.test(leaf.de), `de آلمانی نیست: ${leaf.id}`);
    assert.ok(/[\u0600-\u06FF]/.test(leaf.fa), `fa فارسی نیست: ${leaf.id}`);
  }
  assert.ok(GRAM_CATEGORIES.every(c => c.groups.length > 0));
});

test('همهٔ تمرین‌های موجود دقیقاً یک‌بار در دسته‌بندی هستند', () => {
  const modes = ALL_LEAVES.map(h => h.leaf.mode).filter(Boolean) as string[];
  for (const m of [...ADJ_MODES, ...PRAEP_MODES.filter(x => x !== 'prep_verb' && x !== 'prep_kase'), ...KONN_MODES, ...SATZ_MODES]) {
    assert.equal(modes.filter(x => x === m).length, 1, `mode ${m}`);
  }
  for (const m of ['conj', 'tense', 'irrverb', 'tstory', 'trennbar', 'adjdecl', 'case', 'konnektoren', 'kpro', 'puzzle', 'konjunktiv', 'passiv']) {
    assert.equal(modes.filter(x => x === m).length, 1, `mode ${m}`);
  }
  assert.equal(modes.filter(x => x === 'vprep').length, 1);
  assert.equal(findLeafByMode('vprep', 'learn')?.leaf.id, 'vprepl');
  assert.equal(findLeafByMode('vprep', 'practice')?.leaf.id, 'vprepl');
});

test('هر موضوع «بازی و گرامر» دقیقاً به یک تب وصل است', () => {
  for (const [name] of WW_TOPICS) assert.equal(MAPPED_WW_TOPICS.filter(x => x === name).length, 1, name);
  assert.equal(ALL_LEAVES.filter(h => h.leaf.rest).length, 1);
});

test('تمرین آرتیکل و جمع زیر «آرتیکل و اسم» هستند و اسم + فعل به تمرین Redemittel لینک است', () => {
  const byId = (id: string) => ALL_LEAVES.find(h => h.leaf.id === id)!;
  assert.equal(byId('artikel').leaf.mode, 'art');
  assert.equal(byId('plural').leaf.mode, 'plural');
  assert.equal(byId('artikel').group.id, 'artikel');
  assert.equal(byId('plural').group.id, 'artikel');
  assert.equal(byId('nvv').leaf.mode, 'nvv');
  assert.ok(!isEmptyLeaf(byId('nvv').leaf));
});

test('تب‌های بدون تمرین وجود دارند و خالی شناخته می‌شوند', () => {
  const empty = ALL_LEAVES.filter(h => isEmptyLeaf(h.leaf)).map(h => h.leaf.id);
  for (const id of ['pronomen', 'kasus_nom', 'kasus_akk', 'kasus_dat', 'kasus_gen', 'modal', 'reflexiv', 'imperativ', 'konj1', 'nominalisierung', 'misc']) {
    assert.ok(empty.includes(id), id);
  }
});

test('نرمال‌سازی: ی/ك، نیم‌فاصله، ارقام، umlaut', () => {
  assert.equal(normQ('كتاب'), normQ('کتاب'));
  assert.equal(normQ('اسم‌فاعل'), normQ('اسم فاعل'));
  assert.equal(normQ('وجه التزامی ۲'), 'وجه التزامی 2');
  assert.equal(normQ('Präpositionen'), normQ('Praepositionen'));
  assert.equal(normQ('Außerdem'), normQ('ausserdem'));
});

test('جستجو: فارسی، آلمانی، غلط املایی و تب‌های نزدیک', () => {
  assert.equal(ids('passiv')[0], 'passiv');
  assert.equal(ids('مجهول')[0], 'passiv');
  assert.equal(ids('Passive')[0], 'passiv'); // غلط املایی
  assert.equal(ids('Dativ')[0], 'kasus_dat');
  assert.equal(ids('weil')[0], 'konn_subord');
  assert.equal(ids('trennbare verben')[0], 'trennbar');
  assert.equal(ids('فعل بی قاعده')[0], 'irrverb');
  assert.equal(ids('Konjunktiv')[0], 'konjunktiv');
  assert.ok(ids('Konjunktiv').includes('konj1'));
  assert.ok(ids('praeposition').includes('adj_praep')); // ae → ä
  assert.ok(ids('حروف ربط').length >= 7); // نزدیک‌ها: همهٔ تب‌های دسته
  assert.ok(ids('modalverben').includes('modal'));
  assert.deepEqual(searchGrammar('   '), []);
  assert.deepEqual(searchGrammar('qqqqzzzz'), []);
});

test('جستجوی عنوان بازی‌ها', () => {
  assert.ok(wwTitleMatches('passiv', 'Passiv Quiz B2'));
  assert.ok(!wwTitleMatches('dativ', 'Passiv Quiz B2'));
});
