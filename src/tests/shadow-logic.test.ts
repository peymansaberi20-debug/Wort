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

import { parseYouTubeId, splitSeg, fixedWindows, isHttpUrl, kindFromUrlOrType, fileNameFromUrl } from '../utils/shadowSource';
import { linesFromAiJson } from '../utils/shadowAI';
import { parseTranscript as parseT } from '../utils/shadowSubtitles';

test('parseYouTubeId: انواع لینک', () => {
  const id = 'dQw4w9WgXcQ';
  assert.equal(parseYouTubeId(`https://www.youtube.com/watch?v=${id}&t=30s`), id);
  assert.equal(parseYouTubeId(`https://youtu.be/${id}?si=abc`), id);
  assert.equal(parseYouTubeId(`https://m.youtube.com/shorts/${id}`), id);
  assert.equal(parseYouTubeId(`https://www.youtube.com/embed/${id}`), id);
  assert.equal(parseYouTubeId(`youtube.com/watch?v=${id}`), id);
  assert.equal(parseYouTubeId('https://example.com/a.mp3'), null);
  assert.equal(parseYouTubeId('https://www.youtube.com/watch?v=short'), null);
  assert.equal(parseYouTubeId(''), null);
});

test('لینک مستقیم: نوع و نام فایل', () => {
  assert.ok(isHttpUrl('https://x.org/a.mp3'));
  assert.ok(!isHttpUrl('ftp://x.org/a.mp3'));
  assert.equal(kindFromUrlOrType('https://x.org/a.mp4?x=1'), 'video');
  assert.equal(kindFromUrlOrType('https://x.org/a.mp3'), 'audio');
  assert.equal(kindFromUrlOrType('https://x.org/stream', 'video/mp4'), 'video');
  assert.equal(fileNameFromUrl('https://x.org/dir/Mein%20Auto.mp3'), 'Mein Auto.mp3');
});

test('splitSeg: زمان و متن نصف می‌شود و قابل تکرار است', () => {
  const [a, b] = splitSeg({ start: 10, end: 20, de: 'Ich habe aber mein Geldbeutel vergessen und möchte bitte zahlen' });
  assert.equal(a.end, 15); assert.equal(b.start, 15); assert.equal(b.end, 20);
  assert.equal(`${a.de} ${b.de}`, 'Ich habe aber mein Geldbeutel vergessen und möchte bitte zahlen');
  assert.ok(a.de.length > 10 && b.de.length > 10);
  const [c, d] = splitSeg(a);
  assert.equal(c.end, d.start);
  const [e, f] = splitSeg({ start: 0, end: 2, de: '' });
  assert.equal(e.de, ''); assert.equal(f.de, ''); assert.equal(f.start, 1);
  const [g, h] = splitSeg({ start: 0, end: 2, de: 'Hallo' });
  assert.equal(g.de, 'Hallo'); assert.equal(h.de, '');
});

test('fixedWindows', () => {
  const w = fixedWindows(20, 8);
  assert.deepEqual(w.map(s => [s.start, s.end]), [[0, 8], [8, 16], [16, 20]]);
  assert.deepEqual(fixedWindows(0), []);
});

test('linesFromAiJson: JSON مدل → خطوط زمان‌دار که پارسر می‌فهمد', () => {
  const raw = '```json\n[{"t":"0:04","text":"Entschuldigung, mein Auto steht drin."},{"t":"0:07","text":"Können Sie helfen?"},{"t":"0:05","text":"خارج از ترتیب"},{"t":"","text":"بی‌زمان"}]\n```';
  const out = linesFromAiJson(raw);
  assert.equal(out, '0:04 Entschuldigung, mein Auto steht drin.\n0:07 Können Sie helfen?');
  const p = parseT(out);
  assert.equal(p.kind, 'timed');
  assert.throws(() => linesFromAiJson('not json'));
  assert.throws(() => linesFromAiJson('[]'));
  assert.equal(linesFromAiJson('[{"t":65,"text":"Hallo"}]'), '1:05 Hallo');
});
