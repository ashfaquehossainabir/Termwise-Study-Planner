// Fills a demo account with realistic data. Running it again resets that account only.
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { addDays, weekdayOf } from './lib/dates.js';
import { User } from './models/User.js';
import { Block, Card, ClassSlot, Deck, Exam, FocusLog, Note, Subject, Task } from './models/planner.js';

const EMAIL = 'demo@example.com';
const PASSWORD = 'studyhard1';

if (config.production) {
  console.error('The demo account has a public password, so it is not created when NODE_ENV=production.');
  process.exit(1);
}

const local = new Date();
const today = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
const at = (hour, minute = 0) => hour * 60 + minute;
const list = (...items) => items.map((item) => ({ title: item.replace(/^\*/, ''), done: item.startsWith('*') }));

await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
const old = await User.findOne({ email: EMAIL });
if (old) {
  for (const Model of [Subject, ClassSlot, Task, Exam, Block, FocusLog, Note, Deck, Card]) await Model.deleteMany({ user: old._id });
  await old.deleteOne();
}
const { _id: user } = await User.create({ name: 'Nadia Karim', email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 12), settings: { weeklyGoalMinutes: 900 } });
const add = (Model, rows) => Model.insertMany(rows.map((row) => ({ ...row, user })));

const [calculus, physics, databases, english] = await add(Subject, [
  { name: 'Calculus II', code: 'MAT 201', teacher: 'Dr. Rahman', color: 'blue', weeklyTargetMinutes: 270, targetGrade: 80 },
  { name: 'Physics', code: 'PHY 110', teacher: 'Prof. Akter', color: 'orange', weeklyTargetMinutes: 240, targetGrade: 75 },
  { name: 'Database Systems', code: 'CSE 221', teacher: 'M. Hossain', color: 'aqua', weeklyTargetMinutes: 240, targetGrade: 85 },
  { name: 'Academic Writing', code: 'ENG 102', teacher: 'S. Chowdhury', color: 'magenta', weeklyTargetMinutes: 150, targetGrade: 70 },
]);

await add(ClassSlot, [
  { subject: calculus, weekday: 0, start: at(9), end: at(10, 30), location: 'Room 304' },
  { subject: calculus, weekday: 2, start: at(9), end: at(10, 30), location: 'Room 304' },
  { subject: physics, weekday: 1, start: at(11), end: at(12, 30), location: 'Lab 2' },
  { subject: physics, weekday: 3, start: at(11), end: at(12, 30), location: 'Room 210' },
  { subject: databases, weekday: 0, start: at(13), end: at(14, 30), location: 'Computer lab' },
  { subject: databases, weekday: 4, start: at(9, 30), end: at(11), location: 'Computer lab' },
  { subject: english, weekday: 2, start: at(14), end: at(15), location: 'Room 118' },
  { subject: english, weekday: 4, start: at(13), end: at(14), location: 'Room 118' },
]);

const [series, lab, schema, essay] = await add(Task, [
  { subject: calculus, title: 'Problem set 6: convergence tests', due: addDays(today, 2), priority: 'high', estimateMinutes: 120, subtasks: list('*Ratio test, questions 1 to 6', 'Root test, questions 7 to 10', 'Alternating series') },
  { subject: physics, title: 'Write up the pendulum lab', due: today, priority: 'high', estimateMinutes: 90, subtasks: list('*Clean the measurements', 'Plot period against length', 'Discuss the error') },
  { subject: databases, title: 'Draw the library ER diagram', due: addDays(today, 4), priority: 'medium', estimateMinutes: 90 },
  { subject: english, title: 'Draft the argument essay', due: addDays(today, 6), priority: 'medium', estimateMinutes: 150, notes: '1,200 words. Use at least four sources.', subtasks: list('*Pick a topic', 'Outline', 'First draft', 'References') },
  { subject: physics, title: 'Read chapter 8: rotational motion', due: addDays(today, -1), priority: 'medium', estimateMinutes: 45 },
  { subject: databases, title: 'Practice SQL joins', due: addDays(today, 9), priority: 'low', estimateMinutes: 60 },
  { subject: calculus, title: 'Weekly review quiz', due: addDays(today, 5), priority: 'medium', estimateMinutes: 30, repeat: 'weekly' },
  { title: 'Renew library books', due: addDays(today, 3), priority: 'low', estimateMinutes: 15 },
]);
await add(Task, [
  { subject: calculus, title: 'Problem set 5: integration by parts', due: addDays(today, -4), estimateMinutes: 120, done: true, completedOn: addDays(today, -5) },
  { subject: english, title: 'Annotated bibliography', due: addDays(today, -2), estimateMinutes: 90, done: true, completedOn: addDays(today, -3) },
  { subject: databases, title: 'Normalisation worksheet', due: addDays(today, -1), estimateMinutes: 60, done: true, completedOn: addDays(today, -1) },
]);

await add(Exam, [
  { subject: physics, title: 'Mechanics midterm', date: addDays(today, 8), start: at(10), location: 'Hall B', weight: 30, topics: list('*Kinematics', '*Newton’s laws', 'Energy and work', 'Rotational motion', 'Oscillations') },
  { subject: calculus, title: 'Series and sequences quiz', kind: 'quiz', date: addDays(today, 5), start: at(9), location: 'Room 304', weight: 10, topics: list('*Limits of sequences', 'Convergence tests', 'Power series') },
  { subject: databases, title: 'Library system project', kind: 'coursework', date: addDays(today, 19), weight: 40, topics: list('ER diagram', 'Schema and seed data', 'Queries', 'Report') },
  { subject: calculus, title: 'Integration midterm', date: addDays(today, -16), start: at(9), weight: 30, score: 78 },
  { subject: databases, title: 'SQL basics quiz', kind: 'quiz', date: addDays(today, -11), weight: 15, score: 91 },
  { subject: english, title: 'Summary assignment', kind: 'coursework', date: addDays(today, -9), weight: 20, score: 66 },
]);

await add(Block, [
  { subject: physics, task: lab, title: 'Write up the pendulum lab', date: today, start: at(16), end: at(17) },
  { subject: calculus, task: series, title: 'Convergence tests', date: today, start: at(17, 30), end: at(18, 30) },
  { subject: databases, task: schema, title: 'Library ER diagram', date: addDays(today, 1), start: at(16), end: at(17) },
  { subject: english, task: essay, title: 'Essay outline', date: addDays(today, 2), start: at(16), end: at(17) },
]);

await add(Note, [
  { subject: physics, title: 'Pendulum lab setup', pinned: true, body: 'String length: 40, 60, 80 and 100 cm.\nTen swings each, three times. Keep the angle under 10 degrees.\n\nPeriod depends on length, not on mass. T = 2π√(L/g)\n\nAsk Prof. Akter: do we need error bars on the graph?' },
  { subject: calculus, title: 'Which convergence test?', body: '1. Terms do not go to 0: diverges.\n2. Factorials or powers of n: ratio test.\n3. Looks like 1/n^p: compare with a p-series.\n4. Signs alternate: alternating series test.' },
  { subject: databases, title: 'Normal forms', body: '1NF: one value per cell.\n2NF: no column depends on only part of the key.\n3NF: no column depends on another non-key column.' },
  { subject: english, title: 'Essay topic ideas', body: 'Should lectures be recorded?\nPublic transport for students\nPhones in class' },
]);

const [formulas, sql, series2] = await add(Deck, [
  { subject: physics, name: 'Mechanics formulas' },
  { subject: databases, name: 'SQL terms' },
  { subject: calculus, name: 'Series and tests' },
]);
// known: answered well before and due later. The rest are new or due today.
const cards = (deck, known, rows) => rows.map(([front, back], index) => ({ deck, front, back, ...(index < known ? { reviews: 4, interval: 12, due: addDays(today, 3 + index * 2) } : index % 2 ? { reviews: 1, interval: 1, due: today } : {}) }));
await add(Card, [
  ...cards(formulas, 3, [['Newton’s second law', 'F = ma'], ['Kinetic energy', 'KE = ½mv²'], ['Momentum', 'p = mv'], ['Gravitational potential energy', 'PE = mgh'], ['Work done by a constant force', 'W = Fd cos θ'], ['Period of a simple pendulum', 'T = 2π√(L/g)'], ['Centripetal acceleration', 'a = v²/r']]),
  ...cards(sql, 4, [['PRIMARY KEY', 'A column, or set of columns, that identifies each row.'], ['FOREIGN KEY', 'A column that points to the key of another table.'], ['INNER JOIN', 'Returns only rows that match in both tables.'], ['LEFT JOIN', 'Returns every row from the left table, with matches where they exist.'], ['GROUP BY', 'Collects rows with the same value so they can be summed or counted.'], ['HAVING', 'Filters groups after GROUP BY.']]),
  ...cards(series2, 1, [['When does a geometric series converge?', 'When |r| < 1. The sum is a / (1 − r).'], ['When does a p-series converge?', 'When p > 1.'], ['Harmonic series', '1 + 1/2 + 1/3 + … It diverges.'], ['Ratio test', 'Converges if the limit of |aₙ₊₁ / aₙ| is below 1.']]),
]);

const subjects = [calculus, physics, databases, english];
const logs = [];
for (let back = 1; back <= 40; back += 1) {
  // A free day now and then, but none in the last six days.
  if (back > 6 && (back * 7) % 9 === 0) continue;
  const date = addDays(today, -back);
  const weekend = [5, 6].includes(weekdayOf(date));
  for (let index = 0; index < (weekend ? 3 : 2); index += 1) {
    logs.push({ subject: subjects[(back + index * 3) % 4], date, minutes: 25 * (1 + ((back * 5 + index * 2) % 3)), source: 'timer' });
  }
}
logs.push({ subject: calculus, date: today, minutes: 50, source: 'timer' });
await add(FocusLog, logs);

console.log(`Demo account ready. Email: ${EMAIL}  Password: ${PASSWORD}`);
await mongoose.disconnect();
