import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeStates } from '../utils/cloudSync';

const st = (set: any): any => ({ v: 1, sv: 1, words: [], hist: [], daily: { d: '', n: 0, r: 0 }, set });

test('newer settings win on every device, device-only values stay', () => {
  const a = st({ rv: 30, nw: 15, setAt: 200, fontScale: 100 });
  const b = st({ rv: 40, nw: 20, setAt: 100, fontScale: 120 });
  assert.equal(mergeStates(b, a).set.rv, 30);
  assert.equal(mergeStates(b, a).set.nw, 15);
  assert.equal(mergeStates(b, a).set.fontScale, 120);
  assert.equal(mergeStates(a, b).set.rv, 30);
});
