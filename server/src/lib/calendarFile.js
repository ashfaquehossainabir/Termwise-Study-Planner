import { addDays, weekdayOf } from './dates.js';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const pad = (value) => String(value).padStart(2, '0');
const compact = (day) => day.replaceAll('-', '');
const escape = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

// Times carry no zone on purpose: 9 AM stays 9 AM wherever the calendar is opened.
const at = (day, minutes) => `${compact(addDays(day, Math.floor(minutes / 1440)))}T${pad(Math.floor((minutes % 1440) / 60))}${pad(minutes % 60)}00`;

// Calendar files allow 75 bytes a line. Longer lines continue after a space.
function fold(line) {
  const parts = [];
  let part = '';
  for (const letter of line) {
    if (Buffer.byteLength(part + letter) > 73) {
      parts.push(part);
      part = '';
    }
    part += letter;
  }
  return [...parts, part].join('\r\n ');
}

// Classes, exams, study blocks and deadlines as an .ics file for Google, Apple or Outlook.
export function calendarFile({ classes, exams, blocks, tasks, subjects, today }) {
  const stamp = `${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const subjectName = (id) => subjects.find((subject) => subject.id === String(id))?.name;
  const event = (id, title, lines, place) => ['BEGIN:VEVENT', `UID:${id}@termwise`, `DTSTAMP:${stamp}`, `SUMMARY:${escape(title)}`, ...lines, ...(place ? [`LOCATION:${escape(place)}`] : []), 'END:VEVENT'];
  const timed = (day, start, end) => [`DTSTART:${at(day, start)}`, `DTEND:${at(day, end)}`];
  const allDay = (day) => [`DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(addDays(day, 1))}`];

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Termwise//Study planner//EN',
    'X-WR-CALNAME:Termwise',
    ...classes.flatMap((slot) => {
      const first = addDays(today, (slot.weekday - weekdayOf(today) + 7) % 7);
      return event(slot.id, subjectName(slot.subject) ?? 'Class', [...timed(first, slot.start, slot.end), `RRULE:FREQ=WEEKLY;BYDAY=${DAYS[slot.weekday]}`], slot.location);
    }),
    ...exams.flatMap((exam) => event(exam.id, [subjectName(exam.subject), exam.title].filter(Boolean).join(': '), exam.start === null ? allDay(exam.date) : timed(exam.date, exam.start, exam.start + 60), exam.location)),
    ...blocks.flatMap((block) => event(block.id, `Study: ${block.title}`, timed(block.date, block.start, block.end))),
    ...tasks.flatMap((task) => event(task.id, `Due: ${task.title}`, allDay(task.due))),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
