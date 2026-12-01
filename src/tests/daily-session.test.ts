/**
 * جلسهٔ روزانه / فلش‌کارت — تست «تمام می‌شود؟» و شمارندهٔ لغت جدید.
 * Run:  npx tsx --test src/tests/daily-session.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Word } from '../types';
import { norm, sched, doneToday } from '../utils/storage';

let seq = 0;
const mk = (p: Partial<Word> = {}): Word =>
  norm({ id: 'd' + (++seq), de: 'Testwort' + seq, fa: 'آزمون', cat: 'تست', ...p }) as Word;

test('doneToday: false for unseen, true after an OK answer today, false after a fail', () => {
  const w = mk();
  assert.equal(doneToday(w), false);
  sched(w, 2);
  assert.equal(doneToday(w), true);
  sched(w, 0);
  assert.equal(doneToday(w), false);
});

test('doneToday: an OK answer from a previous day does not count', () => {
  const w = mk();
  sched(w, 3);
  w.last = Date.now() - 2 * 86400000;
  assert.equal(doneToday(w), false);
});

test('learning-step card (due in ~10 min) answered OK is not "due" again today', () => {
  const w = mk();
  sched(w, 2); // first time, grade 2 → due in 10 minutes
  const later = Date.now() + 11 * 60000;
  const dueAgain = !!w.last && w.due <= later && !doneToday(w);
  assert.equal(dueAgain, false);
});

test('session simulation: quotas are "remaining today", so re-entry ends with an empty queue', () => {
  const words = Array.from({ length: 30 }, () => mk());
  const set = { nw: 10, rv: 20 };
  const daily = { sn: 0, sr: 0 };
  const build = () => {
    const n = Date.now();
    const due = words.filter(w => w.last && w.due <= n && !doneToday(w));
    const nw = words.filter(w => !w.last);
    return [
      ...due.slice(0, Math.max(0, set.rv - daily.sr)),
      ...nw.slice(0, Math.max(0, set.nw - daily.sn))
    ];
  };
  const counted = new Set<string>();
  const q = build();
  assert.equal(q.length, 10);
  for (let i = 0; i < q.length; i++) {
    const w = q[i];
    const g = i === 0 ? 0 : 2;
    const retry = counted.has(w.id);
    counted.add(w.id);
    const first = sched(w, g);
    if (!retry) { if (first) daily.sn++; else daily.sr++; }
    if (g === 0) q.push(w); // failed card returns to the end once
  }
  assert.equal(daily.sn, 10);   // new-word ring reaches 10/10
  assert.equal(daily.sr, 0);    // the re-shown failed card is not a second "review"
  assert.equal(build().length, 0); // finished: nothing left today
});
