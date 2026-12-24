import { z } from 'zod';
import { REPEATS } from './repeat.js';

export const SUBJECT_COLORS = ['blue', 'orange', 'aqua', 'yellow', 'magenta', 'green', 'violet', 'red'];

const text = (max, label) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} can be at most ${max} characters.`);
// A number with one clear message, whichever way it is wrong.
const number = (min, max, message) => z.number({ error: message }).min(min, message).max(max, message);
const whole = (min, max, message) => number(min, max, message).int(message);
const optionalText = (max) => z.string().trim().max(max, `Keep this under ${max} characters.`);

export const id = z.string().regex(/^[a-f\d]{24}$/i, 'That item could not be found.');
export const day = z
  .string({ error: 'Choose a date.' })
  .refine((value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
  }, 'Choose a date.');
const minute = z.number({ error: 'Choose a time.' }).int().min(0).max(1440);
const checklist = z
  .array(z.object({ id: id.optional(), title: text(200, 'Each item'), done: z.boolean() }))
  .max(60, 'A list can hold up to 60 items.')
  .transform((items) => items.map(({ id: _id, ...item }) => (_id ? { _id, ...item } : item)));

const endsAfterStart = [(value) => value.end > value.start, { path: ['end'], message: 'The end time must be after the start time.' }];

export const email = z
  .string({ error: 'Enter your email address.' })
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Enter a valid email address.'));
export const password = z
  .string({ error: 'Enter a password.' })
  .min(8, 'Use at least 8 characters.')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Use at most 72 characters.')
  .refine((value) => /[a-z]/i.test(value) && /\d/.test(value), 'Use at least one letter and one number.');
// The browser shrinks photos to 256 pixels before sending them.
export const avatar = z
  .string()
  .max(120_000, 'This photo is too large.')
  .regex(/^$|^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, 'Choose a JPG, PNG or WebP photo.');
export const personName = text(80, 'Your name');

export const subjectSchema = z.object({
  name: text(80, 'A subject name'),
  code: optionalText(20).default(''),
  teacher: optionalText(80).default(''),
  color: z.enum(SUBJECT_COLORS),
  weeklyTargetMinutes: whole(0, 6000, 'Set a weekly goal of 0 to 100 hours.').default(120),
  targetGrade: number(0, 100, 'Use a grade from 0 to 100.').nullable().default(null),
});

export const classSchema = z
  .object({
    subject: id,
    weekday: z.number().int().min(0).max(6),
    start: minute,
    end: minute,
    location: optionalText(80).default(''),
  })
  .refine(...endsAfterStart);

export const taskSchema = z
  .object({
    subject: id.nullable().default(null),
    title: text(200, 'A title'),
    notes: optionalText(4000).default(''),
    due: day.nullable().default(null),
    priority: z.enum(['low', 'medium', 'high']).default('medium'),
    estimateMinutes: whole(5, 6000, 'Estimate 5 minutes to 100 hours.').default(60),
    subtasks: checklist.default([]),
    repeat: z.enum(REPEATS).default('none'),
  })
  .refine((task) => task.repeat === 'none' || task.due, { path: ['due'], message: 'Choose the first due date of a repeating task.' });

export const examSchema = z.object({
  subject: id,
  title: text(120, 'A title'),
  kind: z.enum(['exam', 'quiz', 'coursework']).default('exam'),
  date: day,
  start: minute.nullable().default(null),
  location: optionalText(120).default(''),
  weight: number(0, 100, 'Use a share from 0 to 100%.').default(0),
  score: number(0, 100, 'Use a score from 0 to 100%.').nullable().default(null),
  topics: checklist.default([]),
});

export const noteSchema = z.object({
  subject: id.nullable().default(null),
  title: optionalText(160).default(''),
  body: z.string().max(20_000, 'A note can hold up to 20,000 characters.').default(''),
  pinned: z.boolean().default(false),
});

export const deckSchema = z.object({ subject: id.nullable().default(null), name: text(80, 'A deck name') });
export const cardText = z.object({ front: text(500, 'The front'), back: text(2000, 'The back') });
export const cardSchema = cardText.extend({ deck: id });

const blockFields = z.object({
  subject: id.nullable().default(null),
  task: id.nullable().default(null),
  exam: id.nullable().default(null),
  topicId: id.nullable().default(null),
  title: text(200, 'A title'),
  date: day,
  start: minute,
  end: minute,
});
export const blockSchema = blockFields.refine(...endsAfterStart);

export const focusSchema = z.object({
  subject: id.nullable().default(null),
  task: id.nullable().default(null),
  block: id.nullable().default(null),
  source: z.enum(['timer', 'manual']).default('timer'),
  date: day,
  minutes: whole(1, 720, 'Enter 1 to 720 minutes, in whole minutes.'),
});

export const settingsSchema = z
  .object({
    theme: z.enum(['system', 'light', 'dark']),
    weekStartsOn: z.union([z.literal(0), z.literal(1), z.literal(6)]),
    weeklyGoalMinutes: whole(30, 6000, 'Set a weekly goal of 0.5 to 100 hours.'),
    dayStart: minute,
    dayEnd: minute,
    dailyMaxMinutes: z.number().int().min(30).max(960),
    studyDays: z.array(z.number().int().min(0).max(6)).min(1, 'Pick at least one study day.').max(7),
    focusMinutes: z.number().int().min(5).max(180),
    shortBreakMinutes: z.number().int().min(1).max(60),
    longBreakMinutes: z.number().int().min(1).max(90),
    sound: z.boolean(),
    reminders: z.boolean(),
    reminderMinutes: whole(1, 120, 'Remind me 1 to 120 minutes before.'),
  })
  .partial();
