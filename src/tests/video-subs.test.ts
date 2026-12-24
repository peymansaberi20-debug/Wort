import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCues, crossedEnd, cuesInRange, findSameClip, LINE_CHARS, toLines, toSentences } from '../utils/videoSubs';
import { chunkSegs } from '../utils/shadowChunk';

const raw = cleanCues([
  { start: 4, end: 6, text: 'Mir geht es gut.' },
  { start: 0, end: 1, text: '[Musik]' },
  { start: 1, end: 2.5, text: 'Guten Tag,' },
  { start: 2.5, end: 4.3, text: 'wie geht es Ihnen?' },
  { start: 10, end: 12, text: 'Bis morgen.' },
]);
const s = toSentences(raw);

test('cues are merged into sentences without invented text or overlap', () => {
  assert.deepEqual(s.map(x => x.de), ['Guten Tag, wie geht es Ihnen?', 'Mir geht es gut.', 'Bis morgen.']);
  assert.equal(s[0].start, 1);
  assert.equal(s[0].end, 4);
  assert.deepEqual(toSentences([]), []);
});

test('auto-pause fires once at a sentence end and ignores seeks', () => {
  assert.equal(crossedEnd(s, 3.9, 3.95), 0);
  assert.equal(crossedEnd(s, 3.95, 3.99), -1);
  assert.equal(crossedEnd(s, 1, 8), -1);
  assert.equal(crossedEnd(s, 8, 1), -1);
  // پخش‌کننده کمی قبل از شروع جملهٔ دوم نشسته: پایان جملهٔ اول توقف نمی‌دهد
  assert.equal(crossedEnd(s, 3.9, 3.96, 1), -1);
  assert.equal(crossedEnd(s, 5.9, 5.96, 1), 1);
});

test('a range takes only the cues of the chosen sentences', () => {
  assert.equal(cuesInRange(raw, s, 1, 1).length, 1);
  assert.equal(cuesInRange(raw, s, 0, 1).length, 3);
  assert.equal(cuesInRange(raw, s, 1, 2)[0].start, 4);
  assert.equal(cuesInRange(raw, s, 0, 2).length, raw.length);
});

test('the same range reopens its clip, another range does not', () => {
  const source = { type: 'youtube' as const, id: 'abc', url: 'x' };
  const segs = chunkSegs(cuesInRange(raw, s, 0, 1));
  const clips: any[] = [{ id: '1', title: 'T · 1–2', source, segs }];
  assert.equal(findSameClip(clips, source, 'renamed', segs)?.id, '1');
  assert.equal(findSameClip(clips, source, 'T', chunkSegs(raw)), undefined);
  assert.equal(findSameClip(clips, { ...source, id: 'zzz' }, 'T · 1–2', segs), undefined);
});

test('lines are short, split per sentence and keep cue timing', () => {
  const lines = toLines(cleanCues([
    { start: 0, end: 8, text: 'Heute sprechen wir über das Wohnen in der Stadt, weil viele Menschen keine bezahlbare Wohnung finden. Und ihr?' },
  ]));
  assert.ok(lines.every(l => l.de.length <= LINE_CHARS));
  assert.equal(lines.map(l => l.de).join(' ').split(' ').length, 18);
  assert.equal(lines[lines.length - 1].de, 'Und ihr?');
  assert.deepEqual(lines.filter(l => l.eos).map(l => l.de.slice(-1)), ['.', '?']);
  assert.equal(lines[0].start, 0);
  assert.equal(lines[lines.length - 1].end, 8);
  assert.ok(lines.every((l, i) => !i || l.start >= lines[i - 1].end - 1e-9));
  assert.deepEqual(toLines([]), []);
});
