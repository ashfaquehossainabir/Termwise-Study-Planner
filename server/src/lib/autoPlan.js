import { addDays, weekdayOf } from './dates.js';

const SESSION = 60;
const SHORTEST = 25;
const BREAK = 10;
const STEP = 5;
const roundUp = (value) => Math.ceil(value / STEP) * STEP;

// Free stretches of a day, keeping a short break around everything already in it.
export function freeSlots(dayStart, dayEnd, busy) {
  const slots = [];
  let cursor = dayStart;
  for (const { start, end } of [...busy].sort((a, b) => a.start - b.start)) {
    if (start - BREAK - cursor >= SHORTEST) slots.push({ start: cursor, end: start - BREAK });
    cursor = Math.max(cursor, roundUp(end + BREAK));
  }
  if (dayEnd - cursor >= SHORTEST) slots.push({ start: cursor, end: dayEnd });
  return slots;
}

/**
 * Fits work into free time, earliest deadline first.
 *
 * work:  [{ key, title, minutes, lastDay|null, priority, ...links }]
 * busy:  Map of day -> [{ start, end, study }]  (study: counts towards the daily limit)
 * Returns { blocks, unplaced }.
 */
export function autoPlan({ work, busy, settings, today, now, days }) {
  const rank = { high: 0, medium: 1, low: 2 };
  const queue = work
    .filter((item) => item.minutes > 0)
    .map((item) => ({ ...item, left: roundUp(item.minutes) }))
    .sort((a, b) => (a.lastDay ?? '9999').localeCompare(b.lastDay ?? '9999') || rank[a.priority] - rank[b.priority]);

  const calendar = [];
  for (let offset = 0; offset < days; offset += 1) {
    const day = addDays(today, offset);
    if (!settings.studyDays.includes(weekdayOf(day))) continue;
    const taken = [...(busy.get(day) ?? [])];
    const planned = taken.filter((item) => item.study).reduce((sum, item) => sum + item.end - item.start, 0);
    calendar.push({
      day,
      taken,
      from: offset === 0 ? Math.max(settings.dayStart, roundUp(now)) : settings.dayStart,
      room: settings.dailyMaxMinutes - planned,
      perItem: new Map(),
    });
  }

  const blocks = [];
  const place = (item, dailyCap) => {
    for (const date of calendar) {
      // Overdue work has no day left before its deadline, so it takes the next free time.
      if (item.lastDay && item.lastDay >= today && date.day > item.lastDay) break;
      while (item.left > 0) {
        const used = date.perItem.get(item.key) ?? 0;
        const length = Math.min(SESSION, item.left, date.room, dailyCap - used);
        // Short leftovers are fine when that is all the item needs.
        if (length < Math.min(SHORTEST, item.left)) break;
        const slot = freeSlots(date.from, settings.dayEnd, date.taken).find((free) => free.end - free.start >= Math.min(SHORTEST, length));
        if (!slot) break;
        const minutes = Math.min(length, slot.end - slot.start);
        const block = { start: slot.start, end: slot.start + minutes };
        const { left, lastDay, minutes: _minutes, priority, key, ...links } = item;
        blocks.push({ ...links, date: date.day, ...block });
        date.taken.push({ ...block, study: true });
        date.room -= minutes;
        date.perItem.set(key, used + minutes);
        item.left -= minutes;
      }
      if (item.left <= 0) return;
    }
  };

  for (const item of queue) {
    // Spread long work over several days first, then fill up only if the deadline needs it.
    place(item, 2 * SESSION);
    if (item.left > 0) place(item, Infinity);
  }

  blocks.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  return {
    blocks,
    unplaced: queue.filter((item) => item.left > 0).map(({ title, left, lastDay }) => ({ title, minutes: left, due: lastDay })),
  };
}
