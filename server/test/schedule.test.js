import test from 'node:test';
import assert from 'node:assert/strict';
import { nextDue } from '../src/lib/repeat.js';
import { gradeCard } from '../src/lib/review.js';

test('repeats move forward from the due day and skip missed days', () => {
  assert.equal(nextDue({ due: '2026-03-06', repeat: 'weekdays' }, '2026-03-06'), '2026-03-09'); // Friday to Monday.
  assert.equal(nextDue({ due: '2026-03-02', repeat: 'daily' }, '2026-03-05'), '2026-03-05');
  assert.equal(nextDue({ due: '2026-03-10', repeat: 'weekly' }, '2026-03-05'), '2026-03-17'); // Finished early.
  assert.equal(nextDue({ due: '2026-03-02', repeat: 'biweekly' }, '2026-03-02'), '2026-03-16');
});

test('a monthly task on the 31st uses the last day of short months, then returns to the 31st', () => {
  assert.equal(nextDue({ due: '2026-01-31', repeat: 'monthly' }, '2026-01-31'), '2026-02-28');
  assert.equal(nextDue({ due: '2026-02-28', repeat: 'monthly', first: '2026-01-31' }, '2026-02-28'), '2026-03-31');
});

test('review gaps grow with right answers and stop at a year', () => {
  let card = { interval: 0, ease: 2.5 };
  const gaps = [];
  for (let round = 0; round < 9; round += 1) gaps.push((card = gradeCard(card, 'good')).interval);
  assert.deepEqual(gaps.slice(0, 4), [1, 3, 8, 20]);
  assert.equal(gaps.at(-1), 365);
  assert.equal(gradeCard({ interval: 30, ease: 1.3 }, 'again').ease, 1.3);
});
