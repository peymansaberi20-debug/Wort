import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeStates } from '../utils/cloudSync';
import { trimHist } from '../utils/storage';

const mk = (hist: any[]): any => ({ v: 1, sv: 1, words: [], hist, set: {}, daily: { d: '', n: 0, r: 0 } });

test('mergeStates: several history entries of the same word are all kept, oldest → newest', () => {
  const local = mk([{ id: 'w1', t: 300, type: 'flash', exp: 'a', ok: 1 }, { id: 'w1', t: 100, type: 'flash', exp: 'a', ok: 0 }]);
  const cloud = mk([{ id: 'w1', t: 200, type: 'cloze', exp: 'a', ok: 1 }, { id: 'w1', t: 100, type: 'flash', exp: 'a', ok: 0 }]);
  const m = mergeStates(local, cloud);
  assert.deepEqual(m.hist.map((h: any) => h.t), [100, 200, 300]);
});

test('trimHist: never cuts entries of the last 8 days, even beyond 1500', () => {
  const now = Date.now();
  const h = Array.from({ length: 2000 }, (_, i) => ({ id: 'w', t: now - (2000 - i) * 1000, type: 'x', exp: '', ok: 1 }));
  assert.equal(trimHist(h as any).length, 2000);
  const old = Array.from({ length: 2000 }, (_, i) => ({ id: 'w', t: now - 30 * 86400000 + i, type: 'x', exp: '', ok: 1 }));
  assert.equal(trimHist(old as any).length, 1500);
});

import { WordDupIndex, findDuplicateWord } from '../utils/duplicates';

test('WordDupIndex gives the same answer as findDuplicateWord (incl. noun/verb pairs)', () => {
  const ws: any[] = [
    { id: '1', de: 'essen', art: '', pos: 'فعل' }, { id: '2', de: 'Essen', art: 'das', pos: 'اسم' },
    { id: '3', de: 'warten auf +A', art: '', pos: 'فعل' }, { id: '4', de: 'treiben', art: '', pos: 'فعل' },
  ];
  const idx = new WordDupIndex(); ws.forEach(w => idx.add(w));
  for (const [de, art] of [['essen', ''], ['das Essen', ''], ['Essen', 'das'], ['warten', ''], ['übertreiben', ''], ['treiben', '']]) {
    assert.equal(idx.find(de, art)?.id ?? null, findDuplicateWord(de, art, ws)?.id ?? null, de);
  }
});
