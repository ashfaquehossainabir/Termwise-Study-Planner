// Helpers for 'YYYY-MM-DD' days. UTC is used only as a calculator, so no zone can shift a day.
export function addDays(day, count) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export const weekdayOf = (day) => new Date(`${day}T00:00:00Z`).getUTCDay();
