import { useEffect, useState } from 'react';

// Days are 'YYYY-MM-DD' strings and times are minutes after midnight, both local.
const pad = (value) => String(value).padStart(2, '0');
const utc = (day) => new Date(`${day}T00:00:00Z`);

export const dayOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const minutesOf = (date) => date.getHours() * 60 + date.getMinutes();
export const weekdayOf = (day) => utc(day).getUTCDay();
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 86_400_000);

export function addDays(day, count) {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export const startOfWeek = (day, weekStartsOn) => addDays(day, -((weekdayOf(day) - weekStartsOn + 7) % 7));
export const daysFrom = (day, count) => Array.from({ length: count }, (_, index) => addDays(day, index));

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const formatDay = (day, options = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  utc(day).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });

export function relativeDay(day, today) {
  const distance = daysBetween(today, day);
  if (distance === 0) return 'Today';
  if (distance === 1) return 'Tomorrow';
  if (distance === -1) return 'Yesterday';
  if (distance > 1 && distance < 7) return formatDay(day, { weekday: 'long' });
  return formatDay(day, { month: 'short', day: 'numeric' });
}

export function formatTime(minutes) {
  const hour = Math.floor(minutes / 60) % 24;
  const rest = minutes % 60;
  return `${hour % 12 || 12}${rest ? `:${pad(rest)}` : ''} ${hour < 12 ? 'AM' : 'PM'}`;
}
export const formatRange = (start, end) => `${formatTime(start)} – ${formatTime(end)}`;

export function formatMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

// For <input type="time">.
export const toInput = (minutes) => (minutes === null ? '' : `${pad(Math.floor(Math.min(minutes, 1439) / 60))}:${pad(Math.min(minutes, 1439) % 60)}`);
export function fromInput(value) {
  if (!value) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

// Keeps "today" and the current-time line right while the app stays open.
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return { today: dayOf(now), minute: minutesOf(now), hour: now.getHours() };
}
