import test from 'node:test';
import assert from 'node:assert/strict';
import { autoPlan, freeSlots } from '../src/lib/autoPlan.js';

const settings = { dayStart: 540, dayEnd: 1080, dailyMaxMinutes: 240, studyDays: [0, 1, 2, 3, 4, 5, 6] };
const plan = (work, options = {}) =>
  autoPlan({ work, busy: new Map(), settings, today: '2026-03-02', now: 0, days: 7, ...options });
const item = (key, minutes, lastDay, priority = 'medium') => ({ key, title: key, minutes, lastDay, priority });

test('free slots leave a break around busy time, also when it overlaps', () => {
  assert.deepEqual(freeSlots(540, 1080, [{ start: 700, end: 760 }, { start: 600, end: 720 }]), [
    { start: 540, end: 590 },
    { start: 770, end: 1080 },
  ]);
});

test('earlier deadlines come first and nothing overlaps', () => {
  const busy = new Map([['2026-03-02', [{ start: 600, end: 690 }]]]);
  const { blocks, unplaced } = plan([item('later', 120, '2026-03-06'), item('soon', 60, '2026-03-02')], { busy });
  assert.equal(blocks.find((block) => block.title === 'soon').date, '2026-03-02');
  assert.equal(unplaced.length, 0);
  const all = [...blocks.map((block) => ({ ...block })), { date: '2026-03-02', start: 600, end: 690 }];
  for (const a of all) for (const b of all) {
    if (a !== b && a.date === b.date) assert.ok(a.end <= b.start || b.end <= a.start);
  }
});

test('long work is spread out, but fills up a day when the deadline needs it', () => {
  assert.deepEqual([...new Set(plan([item('essay', 240, null)]).blocks.map((block) => block.date))], ['2026-03-02', '2026-03-03']);
  const urgent = plan([item('essay', 240, '2026-03-02')]);
  assert.equal(urgent.unplaced.length, 0);
  assert.ok(urgent.blocks.every((block) => block.date === '2026-03-02'));
});

test('respects the daily limit, study days and the current time, and reports what does not fit', () => {
  const { blocks, unplaced } = plan([item('huge', 600, '2026-03-03')], { settings: { ...settings, studyDays: [1] }, now: 700 });
  assert.ok(blocks.every((block) => block.date === '2026-03-02' && block.start >= 700));
  assert.equal(blocks.reduce((sum, block) => sum + block.end - block.start, 0), 240);
  assert.equal(unplaced[0].minutes, 360);
});

test('overdue work is still planned', () => {
  assert.equal(plan([item('late', 45, '2026-02-20')]).blocks[0].date, '2026-03-02');
});
