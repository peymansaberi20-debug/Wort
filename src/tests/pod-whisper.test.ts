import { test } from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => { disk.set(k, String(v)); } };
(globalThis as any).window = { dispatchEvent: () => true };
const { checkSpan, splitSpan, requestSpan, alignText, sentences } = await import('../utils/podWhisper');
const { saveTx, mergeSegs, isSynced } = await import('../utils/podTx');

const t = (min: string, sec: string) => ({ min, sec });
test('range validation', () => {
  assert.deepEqual(checkSpan(t('1', '30'), t('12', '05'), 900).span, { from: 90, to: 725 });
  assert.deepEqual(checkSpan(t('۰', ''), t('۲', '۰۰'), 900).span, { from: 0, to: 120 });
  for (const [s, e] of [[t('2', '0'), t('1', '0')], [t('1', '0'), t('1', '0')], [t('0', '0'), t('15', '1')], [t('0', '75'), t('2', '0')], [t('a', '0'), t('2', '0')]])
    assert.ok(checkSpan(s, e, 900).error);
});

test('long and short ranges fit the worker limits', () => {
  assert.deepEqual(splitSpan({ from: 0, to: 1500 }).map(p => p.to - p.from), [600, 600, 300]);
  assert.deepEqual(splitSpan({ from: 0, to: 610 }).map(p => p.to - p.from), [570, 40]);
  assert.deepEqual(requestSpan({ from: 100, to: 110 }, 900), { from: 100, to: 130 });
  assert.deepEqual(requestSpan({ from: 890, to: 900 }, 900), { from: 870, to: 900 });
});

const text = ['Hallo und willkommen zu unserem Podcast. Heute sprechen wir über das Wetter in Deutschland.', 'Im Winter ist es oft sehr kalt.'];
const heard = [
  { start: 3, end: 6, de: 'Hallo und willkommen zu unserem Podcast.' },
  { start: 6, end: 10, de: 'Heute sprechen wir über das Wetter in Deutschland' },
  { start: 10, end: 13, de: 'Im Winter ist es oft sehr kalt' },
];

test('existing text gets timings and is not replaced', () => {
  const times = alignText(sentences(text), heard);
  assert.deepEqual([...times.values()].map(v => v.start), [3, 6, 10]);
  assert.equal(alignText(sentences(text), [{ start: 0, end: 5, de: 'completely different words about nothing here' }]).size, 0);
  const ep = { id: 1, url: 'https://x/a.mp3' } as any;
  saveTx(1, { segs: [], lines: text, ai: [], offset: 0 });
  assert.equal(isSynced({ segs: [], lines: text, ai: [], offset: 0 }, 900), false);
  const tx = mergeSegs(ep, heard, { from: 0, to: 60 })!;
  assert.deepEqual(tx.lines, text);
  assert.deepEqual(tx.segs.map(s => s.de), sentences(text));
  assert.equal(isSynced(tx, 900), true);
});

test('published timed text counts as synced, partial Whisper does not', () => {
  const seg = [{ start: 0, end: 2, de: 'Hallo' }];
  assert.equal(isSynced({ segs: seg, lines: [], ai: [], offset: 0 }, 900), true);
  assert.equal(isSynced({ segs: seg, lines: [], ai: [{ from: 0, to: 5 }], offset: 0 }, 900), false);
  assert.equal(isSynced({ segs: seg, lines: [], ai: [{ from: 0, to: 10 }, { from: 10, to: 15 }], offset: 0 }, 900), true);
});
