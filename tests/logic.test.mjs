// Unit tests for deterministic scoring rules (run: npm test)
import assert from 'node:assert/strict';
import { computeScore, completionBonus, compareEntries, formatTime, SCORING } from '../src/core/scoring.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('PASS', name); };

t('perfect run: 10 levels, no hints, 10 presents, 12 minutes', () => {
  const s = computeScore({ levelsCompleted: 10, levelsWithoutHints: 10, presents: 10, hints: 0, seconds: 720, completed: true });
  assert.equal(s.total, 10000 + 2500 + 1000 + 2000);
});
t('completion bonus decays linearly between 30:00 and 90:00', () => {
  assert.equal(completionBonus(1800, true), 2000);
  assert.equal(completionBonus(3600, true), 1000);
  assert.equal(completionBonus(5400, true), 0);
  assert.equal(completionBonus(9000, true), 0);
  assert.equal(completionBonus(600, false), 0);
});
t('hint penalty applies and removes no-hint bonus for that level', () => {
  const s = computeScore({ levelsCompleted: 10, levelsWithoutHints: 9, presents: 10, hints: 1, seconds: 720, completed: true });
  assert.equal(s.total, 15150); // matches the end-to-end run
});
t('score is never negative', () => {
  const s = computeScore({ levelsCompleted: 0, levelsWithoutHints: 0, presents: 0, hints: 50, seconds: 10, completed: false });
  assert.equal(s.total, 0);
});
t('inputs are clamped (cannot claim more presents/levels than exist)', () => {
  const s = computeScore({ levelsCompleted: 99, levelsWithoutHints: 99, presents: 99, hints: -5, seconds: -1, completed: true });
  assert.equal(s.breakdown.levels, 10 * SCORING.LEVEL_POINTS);
  assert.equal(s.breakdown.presents, 10 * SCORING.PRESENT_POINTS);
  assert.equal(s.breakdown.hintPenalty === 0, true);
});
t('no completion bonus unless all 10 levels are completed', () => {
  const s = computeScore({ levelsCompleted: 9, levelsWithoutHints: 9, presents: 0, hints: 0, seconds: 100, completed: true });
  assert.equal(s.breakdown.completionBonus, 0);
});
t('tie-break order: score, then fewer hints, then faster time, then earlier submission', () => {
  const rows = [
    { name: 'C', score: 15000, hints: 1, seconds: 800, submittedAt: 1 },
    { name: 'B', score: 15000, hints: 0, seconds: 900, submittedAt: 2 },
    { name: 'A', score: 16000, hints: 3, seconds: 999, submittedAt: 3 },
    { name: 'D', score: 15000, hints: 1, seconds: 800, submittedAt: 0 },
  ].sort(compareEntries);
  assert.deepEqual(rows.map((r) => r.name), ['A', 'B', 'D', 'C']);
});
t('formatTime', () => { assert.equal(formatTime(0), '00:00'); assert.equal(formatTime(754.9), '12:34'); });
console.log(`\n${n} unit tests passed`);
