import mongoose from 'mongoose';
import { REPEATS } from '../lib/repeat.js';
import { previewCard } from '../lib/review.js';

const { ObjectId } = mongoose.Schema.Types;

// Calendar days are stored as 'YYYY-MM-DD' and times as minutes after midnight, in the
// student's own time zone. A deadline then never moves to another day between zones.
const owner = { type: ObjectId, ref: 'User', required: true, index: true };
const ref = (model) => ({ type: ObjectId, ref: model, default: null });
const checklist = [{ title: { type: String, required: true }, done: { type: Boolean, default: false } }];

function model(name, fields, { index, setup, extra } = {}) {
  const schema = new mongoose.Schema({ user: owner, ...fields }, { timestamps: true });
  if (index) schema.index({ user: 1, ...index });
  setup?.(schema);
  schema.set('toJSON', {
    versionKey: false,
    transform(doc, out) {
      out.id = String(out._id);
      delete out._id;
      delete out.user;
      for (const key of ['subtasks', 'topics']) {
        if (out[key]) out[key] = out[key].map(({ _id, title, done }) => ({ id: String(_id), title, done }));
      }
      return { ...out, ...extra?.(out) };
    },
  });
  return mongoose.model(name, schema);
}

export const Subject = model('Subject', {
  name: { type: String, required: true },
  code: { type: String, default: '' },
  teacher: { type: String, default: '' },
  color: { type: String, required: true },
  weeklyTargetMinutes: { type: Number, default: 120 },
  targetGrade: { type: Number, default: null },
});

// A lesson that repeats every week.
export const ClassSlot = model('ClassSlot', {
  subject: { ...ref('Subject'), required: true },
  weekday: { type: Number, required: true },
  start: { type: Number, required: true },
  end: { type: Number, required: true },
  location: { type: String, default: '' },
});

export const Task = model(
  'Task',
  {
    subject: ref('Subject'),
    title: { type: String, required: true },
    notes: { type: String, default: '' },
    due: { type: String, default: null },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    estimateMinutes: { type: Number, default: 60 },
    done: { type: Boolean, default: false },
    completedOn: { type: String, default: null },
    subtasks: checklist,
    repeat: { type: String, enum: REPEATS, default: 'none' },
    repeatFrom: { type: String, default: null }, // The first due day of the series.
    nextTask: ref('Task'), // The copy that finishing this task created.
  },
  {
    index: { done: 1, due: 1 },
    setup(schema) {
      schema.pre('save', function restartSeries() {
        if (!this.isNew && (this.isModified('due') || this.isModified('repeat'))) this.repeatFrom = null;
      });
    },
  },
);

export const Exam = model(
  'Exam',
  {
    subject: { ...ref('Subject'), required: true },
    title: { type: String, required: true },
    kind: { type: String, enum: ['exam', 'quiz', 'coursework'], default: 'exam' },
    date: { type: String, required: true },
    start: { type: Number, default: null },
    location: { type: String, default: '' },
    weight: { type: Number, default: 0 },
    score: { type: Number, default: null },
    topics: checklist,
  },
  { index: { date: 1 } },
);

// A one-off study block on the calendar.
export const Block = model(
  'Block',
  {
    subject: ref('Subject'),
    task: ref('Task'),
    exam: ref('Exam'),
    topicId: { type: String, default: null },
    title: { type: String, required: true },
    date: { type: String, required: true },
    start: { type: Number, required: true },
    end: { type: Number, required: true },
    done: { type: Boolean, default: false },
  },
  { index: { date: 1 } },
);

// Time actually studied: from the timer, a finished block, or entered by hand.
export const FocusLog = model(
  'FocusLog',
  {
    subject: ref('Subject'),
    task: ref('Task'),
    block: ref('Block'),
    source: { type: String, enum: ['timer', 'block', 'manual'], default: 'timer' },
    date: { type: String, required: true },
    minutes: { type: Number, required: true },
  },
  { index: { date: 1 } },
);

export const Note = model('Note', {
  subject: ref('Subject'),
  title: { type: String, default: '' },
  body: { type: String, default: '' },
  pinned: { type: Boolean, default: false },
});

export const Deck = model('Deck', { subject: ref('Subject'), name: { type: String, required: true } });

// A flashcard. A new card has an empty due day, which sorts before every real day.
export const Card = model(
  'Card',
  {
    deck: { ...ref('Deck'), required: true },
    front: { type: String, required: true },
    back: { type: String, required: true },
    due: { type: String, default: '' },
    interval: { type: Number, default: 0 },
    ease: { type: Number, default: 2.5 },
    reviews: { type: Number, default: 0 },
    misses: { type: Number, default: 0 },
  },
  { index: { deck: 1, due: 1 }, extra: (card) => ({ next: previewCard(card) }) },
);
