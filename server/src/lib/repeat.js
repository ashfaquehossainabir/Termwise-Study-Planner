import { addDays, weekdayOf } from './dates.js';

export const REPEATS = ['none', 'daily', 'weekdays', 'weekly', 'biweekly', 'monthly'];

// Same day of the month, or the last day when the month is shorter.
function addMonths(day, count) {
  const [year, month, date] = day.split('-').map(Number);
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0));
  return `${last.toISOString().slice(0, 8)}${String(Math.min(date, last.getUTCDate())).padStart(2, '0')}`;
}

// The next due day of a repeating task. Days that were missed are skipped, not piled up.
// first is the day the series started, so the 31st stays the 31st after a short month.
export function nextDue({ due, repeat, first = due }, today) {
  const step = {
    daily: (day) => addDays(day, 1),
    weekdays: (day) => addDays(day, { 5: 3, 6: 2 }[weekdayOf(day)] ?? 1),
    weekly: (day) => addDays(day, 7),
    biweekly: (day) => addDays(day, 14),
  }[repeat];
  if (step) {
    let next = step(due);
    while (next < today) next = step(next);
    return next;
  }
  let count = 1;
  while (addMonths(first, count) <= due || addMonths(first, count) < today) count += 1;
  return addMonths(first, count);
}
