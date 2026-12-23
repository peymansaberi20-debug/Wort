import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  window: { dispatchEvent: () => true },
});
const C = await import('../utils/shadowCats');
const X = await import('../utils/extrasStore');
const id = (n: string) => C.listCats().find(c => c.name === n)!.id;

test('add, rename, duplicates', () => {
  assert.equal(C.addCat(' Reisen '), '');
  assert.notEqual(C.addCat('reisen'), '');
  assert.notEqual(C.addCat('انیمیشن'), '');
  assert.notEqual(C.addCat('  '), '');
  assert.equal(C.renameCat(id('Reisen'), 'Urlaub'), '');
  assert.notEqual(C.renameCat(id('Urlaub'), '🎙 پادکست'), '');
});

test('merge and delete never rewrite clips; restore works', () => {
  const clips = JSON.stringify([{ id: 'a', genre: 'hoeren', segs: [] }, { id: 'b', genre: id('Urlaub'), segs: [] }]);
  mem.set(X.SHADOW_CLIPS, clips);
  const u = id('Urlaub');
  assert.equal(C.mergeCat(u, 'news'), '');
  assert.equal(C.mergeCat('news', 'exam'), '');
  assert.equal(C.resolveCat(u), 'exam');
  assert.equal(C.resolveCat('hoeren'), 'exam');
  assert.notEqual(C.mergeCat('exam', 'exam'), '');
  assert.equal(C.deleteCat('exam'), '');
  assert.equal(C.resolveCat(u), '');
  C.restoreCat('exam'); C.restoreCat('news');
  assert.equal(C.resolveCat(u), 'news');
  C.restoreCat(u);
  assert.equal(C.resolveCat(u), u);
  assert.equal(mem.get(X.SHADOW_CLIPS), clips);
});

test('backup/sync: newer record wins, stale does not, cycles stay visible', () => {
  C.deleteCat('anim');
  const backup = X.collectExtras();
  mem.delete(X.SHADOW_CATS);
  X.restoreExtras(backup);
  assert.equal(C.resolveCat('anim'), '');
  C.restoreCat('anim');
  X.restoreExtras(backup);
  assert.equal(C.resolveCat('anim'), 'anim');
  const cyc = [{ id: 'film', into: 'daily', updatedAt: 1 }, { id: 'daily', into: 'film', updatedAt: 1 }];
  assert.equal(C.resolveCat('film', cyc), 'daily');
  assert.ok(C.listCats(cyc).some(c => c.id === 'daily'));
});
