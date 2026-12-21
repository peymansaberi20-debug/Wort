import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, parseTranscript, mergeCues, fixSegs, endsSentence } from '../utils/shadowSubtitles';
import { segmentBySilence, alignLines, segIndexAt } from '../utils/shadowSegmenter';
import { markTokens } from '../utils/shadowScore';

test('parseTime: فرمت‌های SRT / VTT / یوتیوب', () => {
  assert.equal(parseTime('00:00:01,500'), 1.5);
  assert.equal(parseTime('01:02.250'), 62.25);
  assert.equal(parseTime('0:04'), 4);
  assert.equal(parseTime('1:02:03'), 3723);
  assert.equal(parseTime('abc'), null);
  assert.equal(parseTime('0:75'), null);
});

test('SRT با شمارهٔ cue و برچسب HTML', () => {
  const srt = `1\n00:00:01,000 --> 00:00:03,500\n<i>Entschuldigung,</i>\nmein Auto steht drin.\n\n2\n00:00:04,000 --> 00:00:06,000\nKönnten Sie kurz helfen?\n`;
  const r = parseTranscript(srt);
  assert.equal(r.kind, 'timed');
  if (r.kind !== 'timed') return;
  assert.equal(r.segs.length, 2);
  assert.equal(r.segs[0].de, 'Entschuldigung, mein Auto steht drin.');
  assert.equal(r.segs[0].start, 1);
  assert.equal(r.segs[1].end, 6);
});

test('VTT با هدر و تنظیمات cue', () => {
  const vtt = `WEBVTT\n\n00:01.000 --> 00:02.000 align:start\nHallo!\n\n00:02.500 --> 00:04.000\nWie geht es dir?\n`;
  const r = parseTranscript(vtt);
  assert.equal(r.kind, 'timed');
  if (r.kind === 'timed') assert.deepEqual(r.segs.map(s => s.de), ['Hallo!', 'Wie geht es dir?']);
});

test('متن کپی‌شده از transcript یوتیوب: زمان در خط جدا و هم‌خط', () => {
  const a = parseTranscript('0:00\nHallo und willkommen.\n0:03\nHeute geht es um Autos.\n0:07\nLos geht\'s!');
  assert.equal(a.kind, 'timed');
  if (a.kind === 'timed') {
    assert.equal(a.segs.length, 3);
    assert.equal(a.segs[0].end, 3);
    assert.equal(a.segs[1].end, 7);
  }
  const b = parseTranscript('0:00 Hallo und willkommen.\n0:03 Heute geht es um Autos.');
  assert.equal(b.kind, 'timed');
});

test('متن ساده بدون زمان → plain؛ یک خطِ شبیه ساعت زمان‌دار حساب نمی‌شود', () => {
  const r = parseTranscript('Ich komme um\n10:30 Uhr an.\nBis bald.');
  assert.equal(r.kind, 'plain');
  assert.equal(parseTranscript('   ').kind, 'empty');
});

test('mergeCues: تکه‌ها تا پایان جمله ادغام می‌شوند', () => {
  const m = mergeCues([
    { start: 0, end: 1.5, de: 'Entschuldigung,' },
    { start: 1.5, end: 3, de: 'mein Auto steht drin.' },
    { start: 3.2, end: 5, de: 'Können Sie helfen?' },
  ]);
  assert.equal(m.length, 2);
  assert.equal(m[0].de, 'Entschuldigung, mein Auto steht drin.');
  assert.equal(m[0].end, 3);
  assert.ok(endsSentence('Wirklich?!"'));
  assert.ok(!endsSentence('und dann'));
});

test('fixSegs: بیرون از مدت فایل حذف و پایان کوتاه می‌شود', () => {
  const f = fixSegs([{ start: 0, end: 5, de: 'a' }, { start: 9.9, end: 12, de: 'b' }, { start: 20, end: 22, de: 'c' }], 10);
  assert.equal(f.length, 1);
  assert.equal(f[0].de, 'a');
});

const frames = (spec: [number, number][], frameSec = 0.05) => {
  const out: number[] = [];
  for (const [sec, v] of spec) for (let i = 0; i < Math.round(sec / frameSec); i++) out.push(v);
  return out;
};

test('segmentBySilence: سه جمله با مکث', () => {
  const f = frames([[0.3, 0.001], [2, 0.3], [0.8, 0.001], [3, 0.25], [0.9, 0.001], [1.5, 0.3], [0.3, 0.001]]);
  const dur = f.length * 0.05;
  const segs = segmentBySilence(f, 0.05, dur);
  assert.equal(segs.length, 3);
  assert.ok(segs[0].start < 0.4 && segs[0].end > 2.2);
  assert.ok(segs[1].start > segs[0].end);
});

test('segmentBySilence: مکث کوتاه جمله را نمی‌شکند؛ بازهٔ بلند شکسته می‌شود', () => {
  const short = frames([[1, 0.3], [0.2, 0.001], [1, 0.3]]);
  assert.equal(segmentBySilence(short, 0.05, short.length * 0.05).length, 1);
  const long = frames([[10, 0.3], [0.05, 0.0005], [10, 0.3]]);
  assert.ok(segmentBySilence(long, 0.05, long.length * 0.05).length >= 2);
});

test('alignLines: برابر، بازه‌های بیشتر و خطوط بیشتر', () => {
  const segs = [{ start: 0, end: 2, de: '' }, { start: 2.2, end: 4, de: '' }, { start: 4.1, end: 6, de: '' }];
  const eq = alignLines(segs, ['a', 'b', 'c']);
  assert.ok(eq.exact);
  assert.deepEqual(eq.segs.map(s => s.de), ['a', 'b', 'c']);
  const less = alignLines(segs, ['a', 'b']);
  assert.equal(less.segs.length, 2);
  assert.equal(less.segs[1].start, 2.2);
  assert.equal(less.segs[1].end, 6); // نزدیک‌ترین (4 → 4.1) ادغام شد
  const more = alignLines(segs.slice(0, 2), ['aaaa', 'bbbb', 'cccc', 'dddd']);
  assert.equal(more.segs.length, 4);
  assert.ok(more.segs.every(s => s.end > s.start));
  assert.deepEqual(more.segs.map(s => s.de), ['aaaa', 'bbbb', 'cccc', 'dddd']);
});

test('segIndexAt', () => {
  const s = [{ start: 0, end: 2 }, { start: 3, end: 5 }];
  assert.equal(segIndexAt(s, 0.5), 0);
  assert.equal(segIndexAt(s, 2.5), 0);
  assert.equal(segIndexAt(s, 3.1), 1);
});

test('markTokens: رنگ واژه‌ها و امتیاز', () => {
  const t = 'Entschuldigung, mein Auto steht drin.';
  const full = markTokens(t, 'entschuldigung mein auto steht drin');
  assert.equal(full.score, 100);
  assert.ok(full.tokens.every(x => x.mark === 'ok'));
  const part = markTokens(t, 'entschuldigung mein auto');
  assert.deepEqual(part.tokens.map(x => x.mark), ['ok', 'ok', 'ok', 'miss', 'miss']);
  assert.equal(part.score, 60);
  const near = markTokens(t, 'entschuldigung mein auto steht dran');
  assert.equal(near.tokens[4].mark, 'near'); // drin ↔ dran: یک حرف اختلاف
  const near2 = markTokens('Wir wohnen hier', 'wir wohnten hier');
  assert.equal(near2.tokens[1].mark, 'near');
  assert.equal(markTokens(t, '').score, 0);
  assert.ok(markTokens(t, 'entschuldigung mein auto steht drin und noch mehr wörter').score < 100);
});

import { packPeaks, unpackPeaks } from '../utils/shadowStore';
test('packPeaks/unpackPeaks: رفت‌وبرگشت با خطای کمتر از ۳٪', () => {
  const src = [0, 0.1, 0.5, 0.99, 1];
  const back = unpackPeaks(packPeaks(src));
  assert.equal(back.length, src.length);
  back.forEach((v, i) => assert.ok(Math.abs(v - src[i]) < 0.03, `${i}`));
  assert.deepEqual(unpackPeaks(undefined), []);
});
