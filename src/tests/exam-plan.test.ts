import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlan, daysUntil, phaseFor, MAX_NEW_PER_DAY } from '../utils/examPlan';

const NOW = new Date(2026, 10, 30, 15, 0).getTime(); // 2026-11-30 15:00 local
const base = { level: 'B2' as const, now: NOW, seenWords: 1000, unseenWords: 5000, curNew: 10, curRev: 20 };

test('daysUntil: calendar days, invalid → null', () => {
  assert.equal(daysUntil('2026-11-30', NOW), 0);
  assert.equal(daysUntil('2026-12-30', NOW), 30);
  assert.equal(daysUntil('2026-11-29', NOW), -1);
  assert.equal(daysUntil('abc', NOW), null);
  assert.equal(daysUntil(undefined, NOW), null);
});

test('phaseFor thresholds', () => {
  assert.deepEqual([60, 56, 29, 28, 8, 7, 1, 0, -1].map(phaseFor),
    ['foundation', 'intensive', 'intensive', 'mocks', 'mocks', 'final', 'final', 'today', 'past']);
});

test('buildPlan: no/invalid date → null', () => {
  assert.equal(buildPlan({ ...base, examDate: undefined }), null);
});

test('buildPlan: 100 days left, 3000 words to go → ~35/day, not unrealistic', () => {
  const p = buildPlan({ ...base, examDate: '2027-03-10', wordTarget: 4000 })!; // 100 days
  assert.equal(p.daysLeft, 100);
  assert.equal(p.phase, 'foundation');
  assert.equal(p.learningDays, 86);
  assert.equal(p.suggestedNew, Math.ceil(3000 / 86));
  assert.equal(p.unrealistic, false);
  assert.ok(p.suggestedRev >= 20 && p.suggestedRev <= 150);
});

test('buildPlan: too little time is flagged unrealistic and capped', () => {
  const p = buildPlan({ ...base, examDate: '2026-12-30', wordTarget: 4000 })!; // 30 days
  assert.equal(p.suggestedNew, MAX_NEW_PER_DAY);
  assert.equal(p.unrealistic, true);
});

test('buildPlan: final week → no new words; library gap computed', () => {
  assert.equal(buildPlan({ ...base, examDate: '2026-12-04' })!.suggestedNew, 0);
  const g = buildPlan({ ...base, examDate: '2027-03-10', unseenWords: 100 })!;
  assert.ok(g.libraryGap > 0);
});

test('buildPlan: mock cadence + focus skill', () => {
  const never = buildPlan({ ...base, examDate: '2026-12-15' })!; // mocks phase
  assert.equal(never.mockDue, true);
  const recent = buildPlan({ ...base, examDate: '2026-12-15', lastMockAt: NOW - 2 * 86400000, lastSkillPct: { lesen: 70, schreiben: 42, hoeren: 66 } })!;
  assert.equal(recent.mockDue, false);
  assert.equal(recent.daysToNextMock, 5);
  assert.equal(recent.focusSkill, 'schreiben');
});
