import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.JWT_SECRET ||= 'test-secret-test-secret-test-secret-1234';
process.env.NODE_ENV = 'test';
process.env.SMTP_HOST = '';

// Uses its own database, which is erased before every run.
const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/termwise_test';
const { createApp } = await import('../src/app.js');
const app = createApp();
const today = '2026-03-02'; // A Monday.

const nadia = request.agent(app);
const omar = request.agent(app);

before(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  await nadia.post('/api/auth/signup').send({ name: 'Nadia', email: 'Nadia@Example.com', password: 'studyhard1' }).expect(201);
  await omar.post('/api/auth/signup').send({ name: 'Omar', email: 'omar@example.com', password: 'studyhard1' }).expect(201);
});
after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const subjectOf = async (agent, name = 'Physics') =>
  (await agent.post('/api/subjects').send({ name, color: 'blue' }).expect(201)).body;

test('sign up checks its input, never returns the hash, and refuses a used email', async () => {
  const weak = await request(app).post('/api/auth/signup').send({ name: 'X', email: 'nope', password: 'short' }).expect(400);
  assert.deepEqual(Object.keys(weak.body.fields).sort(), ['email', 'password']);
  await request(app).post('/api/auth/signup').send({ name: 'X', email: 'nadia@example.com', password: 'studyhard1' }).expect(409);
  const me = await nadia.get('/api/auth/me').expect(200);
  assert.equal(me.body.user.email, 'nadia@example.com');
  assert.ok(!JSON.stringify(me.body).includes('$2'));
});

test('log in sets an http-only cookie and rejects wrong or odd credentials', async () => {
  const ok = await request(app).post('/api/auth/login').send({ email: 'nadia@example.com', password: 'studyhard1' }).expect(200);
  assert.match(ok.headers['set-cookie'][0], /HttpOnly/);
  await request(app).post('/api/auth/login').send({ email: 'nadia@example.com', password: 'wrong' }).expect(401);
  await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } }).expect(400);
});

test('planner data needs a session, and writes from other sites are refused', async () => {
  await request(app).get('/api/tasks').expect(401);
  await request(app).get('/api/tasks').set('Cookie', 'termwise_session=forged').expect(401);
  await nadia.post('/api/tasks').set('Origin', 'https://evil.example').send({ title: 'x' }).expect(403);
});

test('one student cannot read, change, delete or link to the data of another', async () => {
  const subject = await subjectOf(nadia, 'Private');
  assert.equal((await omar.get('/api/subjects')).body.length, 0);
  await omar.put(`/api/subjects/${subject.id}`).send({ name: 'Mine', color: 'red' }).expect(404);
  await omar.delete(`/api/subjects/${subject.id}`).expect(404);
  await omar.post('/api/tasks').send({ title: 'Sneaky', subject: subject.id }).expect(400);
  await omar.post('/api/planner/apply').send({ blocks: [{ title: 'x', subject: subject.id, date: today, start: 1, end: 9 }] }).expect(400);
});

test('subtasks keep their ids when a task is edited', async () => {
  const { body: task } = await nadia.post('/api/tasks').send({ title: 'Essay', subtasks: [{ title: 'Outline', done: false }] }).expect(201);
  const { body: saved } = await nadia.put(`/api/tasks/${task.id}`).send({ ...task, subtasks: [{ ...task.subtasks[0], done: true }] }).expect(200);
  assert.equal(saved.subtasks[0].id, task.subtasks[0].id);
  assert.equal(saved.subtasks[0].done, true);
  await nadia.delete(`/api/tasks/${task.id}`).expect(204);
});

test('invalid dates and times are refused', async () => {
  await nadia.post('/api/tasks').send({ title: 'x', due: '2026-02-30' }).expect(400);
  await nadia.post('/api/blocks').send({ title: 'x', date: today, start: 600, end: 600 }).expect(400);
  await nadia.get('/api/blocks').expect(400);
});

test('timer time and finished blocks are never counted twice', async () => {
  const minutes = async () =>
    (await nadia.get(`/api/focus/summary?from=${today}&to=${today}&today=${today}`)).body.totals.reduce((sum, row) => sum + row.minutes, 0);
  const { body: block } = await nadia.post('/api/blocks').send({ title: 'Read', date: today, start: 600, end: 660 }).expect(201);
  await nadia.post('/api/focus').send({ block: block.id, date: today, minutes: 25 }).expect(201);
  await nadia.patch(`/api/blocks/${block.id}/done`).send({ done: true }).expect(200);
  assert.equal(await minutes(), 60);
  await nadia.post('/api/focus').send({ block: block.id, date: today, minutes: 10 }).expect(201);
  assert.equal(await minutes(), 60);
  await nadia.put(`/api/blocks/${block.id}`).send({ ...block, end: 690 }).expect(200);
  assert.equal(await minutes(), 90);
  await nadia.patch(`/api/blocks/${block.id}/done`).send({ done: false }).expect(200);
  assert.equal(await minutes(), 35);
});

test('streak survives a day that has only just started', async () => {
  for (const date of ['2026-04-01', '2026-04-02']) await omar.post('/api/focus').send({ date, minutes: 20, source: 'manual' }).expect(201);
  const streak = async (day) => (await omar.get(`/api/focus/summary?from=${day}&to=${day}&today=${day}`)).body.streak;
  assert.equal(await streak('2026-04-02'), 2);
  assert.equal(await streak('2026-04-03'), 2);
  assert.equal(await streak('2026-04-04'), 0);
});

test('auto-plan works around classes, covers exam topics, and does not repeat itself', async () => {
  const subject = await subjectOf(omar);
  await omar.post('/api/classes').send({ subject: subject.id, weekday: 1, start: 480, end: 720 }).expect(201);
  await omar.post('/api/tasks').send({ title: 'Lab', subject: subject.id, due: today, estimateMinutes: 90 }).expect(201);
  await omar.post('/api/exams').send({ subject: subject.id, title: 'Midterm', date: '2026-03-05', topics: [{ title: 'Energy', done: false }, { title: 'Known', done: true }] }).expect(201);
  const suggest = () => omar.post('/api/planner/suggest').send({ today, now: 0, days: 7 }).expect(200);
  const { body } = await suggest();
  assert.deepEqual([...new Set(body.blocks.map((block) => block.title))].sort(), ['Lab', 'Revise Energy']);
  assert.ok(body.blocks.filter((block) => block.date === today).every((block) => block.start >= 730));
  assert.ok(body.blocks.every((block) => block.date < '2026-03-05'));
  await omar.post('/api/planner/apply').send({ blocks: body.blocks }).expect(201);
  assert.equal((await suggest()).body.blocks.length, 0);
});

test('deleting a subject removes its classes and exams, and keeps tasks and study history', async () => {
  const [subject] = (await omar.get('/api/subjects')).body;
  await omar.post('/api/focus').send({ subject: subject.id, date: today, minutes: 30 }).expect(201);
  await omar.delete(`/api/subjects/${subject.id}`).expect(204);
  assert.equal((await omar.get('/api/classes')).body.length, 0);
  assert.equal((await omar.get('/api/exams')).body.length, 0);
  assert.equal((await omar.get('/api/tasks')).body[0].subject, null);
  assert.equal((await omar.get(`/api/focus?from=${today}&to=${today}`)).body[0].subject, null);
});

test('settings are saved in part and checked together', async () => {
  const { body } = await nadia.patch('/api/account').send({ settings: { focusMinutes: 50 } }).expect(200);
  assert.equal(body.user.settings.focusMinutes, 50);
  assert.equal(body.user.settings.shortBreakMinutes, 5);
  await nadia.patch('/api/account').send({ settings: { dayStart: 1300 } }).expect(400);
});

test('changing the email needs the password, a free address, and cancels old reset links', async (t) => {
  const lines = [];
  t.mock.method(console, 'log', (line) => lines.push(line));
  await request(app).post('/api/auth/forgot-password').send({ email: 'nadia@example.com' }).expect(200);
  const token = lines.join().match(/token=([a-f\d]+)/)[1];
  await nadia.patch('/api/account').send({ email: 'new@example.com' }).expect(400);
  await nadia.patch('/api/account').send({ email: 'new@example.com', currentPassword: 'wrong' }).expect(400);
  await nadia.patch('/api/account').send({ email: 'omar@example.com', currentPassword: 'studyhard1' }).expect(409);
  const { body } = await nadia.patch('/api/account').send({ name: 'Nadia K', email: 'New@example.com', currentPassword: 'studyhard1' }).expect(200);
  assert.deepEqual([body.user.name, body.user.email], ['Nadia K', 'new@example.com']);
  await request(app).post('/api/auth/reset-password').send({ token, password: 'stolen1234' }).expect(400);
  await request(app).post('/api/auth/login').send({ email: 'new@example.com', password: 'studyhard1' }).expect(200);
  await nadia.patch('/api/account').send({ email: 'nadia@example.com', currentPassword: 'studyhard1' }).expect(200);
});

test('a profile photo must be a small image', async () => {
  const photo = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal((await nadia.patch('/api/account').send({ avatar: photo }).expect(200)).body.user.avatar, photo);
  await nadia.patch('/api/account').send({ avatar: 'data:image/svg+xml;base64,PHN2Zz4=' }).expect(400);
  await nadia.patch('/api/account').send({ avatar: 'https://example.com/a.png' }).expect(400);
  assert.equal((await nadia.patch('/api/account').send({ avatar: '' }).expect(200)).body.user.avatar, '');
});

test('logging out other devices keeps this one', async () => {
  const phone = request.agent(app);
  await phone.post('/api/auth/login').send({ email: 'nadia@example.com', password: 'studyhard1' }).expect(200);
  await nadia.post('/api/account/logout-others').expect(204);
  await nadia.get('/api/tasks').expect(200);
  await phone.get('/api/tasks').expect(401);
});

test('changing the password signs out other devices', async () => {
  const phone = request.agent(app);
  await phone.post('/api/auth/login').send({ email: 'nadia@example.com', password: 'studyhard1' }).expect(200);
  await nadia.post('/api/account/password').send({ currentPassword: 'wrong', newPassword: 'studyharder2' }).expect(400);
  await nadia.post('/api/account/password').send({ currentPassword: 'studyhard1', newPassword: 'studyharder2' }).expect(200);
  await nadia.get('/api/tasks').expect(200);
  await phone.get('/api/tasks').expect(401);
});

test('a reset link works once, and the reply does not reveal who has an account', async (t) => {
  const lines = [];
  t.mock.method(console, 'log', (line) => lines.push(line));
  const known = await request(app).post('/api/auth/forgot-password').send({ email: 'nadia@example.com' }).expect(200);
  const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@example.com' }).expect(200);
  assert.deepEqual(known.body, unknown.body);
  const token = lines.join().match(/token=([a-f\d]+)/)[1];
  await request(app).post('/api/auth/reset-password').send({ token, password: 'brandnew33' }).expect(200);
  await request(app).post('/api/auth/reset-password').send({ token, password: 'brandnew44' }).expect(400);
  await request(app).post('/api/auth/login').send({ email: 'nadia@example.com', password: 'brandnew33' }).expect(200);
});

test('deleting an account needs the password and removes everything', async () => {
  await omar.delete('/api/account').send({ password: 'wrong' }).expect(400);
  await omar.delete('/api/account').send({ password: 'studyhard1' }).expect(204);
  await omar.get('/api/tasks').expect(401);
  assert.equal(await mongoose.models.Task.countDocuments({ title: 'Lab' }), 0);
});

test('repeated wrong passwords are slowed down', async () => {
  let status;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    ({ status } = await request(app).post('/api/auth/login').send({ email: 'nadia@example.com', password: 'guess' }));
  }
  assert.equal(status, 429);
});

const sara = request.agent(app);
test('a topic with the longest allowed title can be planned', async () => {
  await sara.post('/api/auth/signup').send({ name: 'Sara', email: 'sara@example.com', password: 'studyhard1' }).expect(201);
  const subject = (await sara.post('/api/subjects').send({ name: 'Long titles', color: 'red' }).expect(201)).body.id;
  await sara.post('/api/exams').send({ subject, title: 'Final', date: '2026-03-06', topics: [{ title: 'x'.repeat(200), done: false }] }).expect(201);
  const { body } = await sara.post('/api/planner/suggest').send({ today, now: 0, days: 7 }).expect(200);
  const blocks = body.blocks.filter((block) => block.subject === subject);
  assert.ok(blocks.length > 0);
  await sara.post('/api/planner/apply').send({ blocks }).expect(201);
});

test('numbers out of range get a readable message', async () => {
  const { body } = await sara.post('/api/subjects').send({ name: 'Art', color: 'red', targetGrade: 140 }).expect(400);
  assert.equal(body.fields.targetGrade, 'Use a grade from 0 to 100.');
});

test('a malformed address is the sender’s mistake, not a server error', async () => {
  await sara.delete('/api/tasks/%E0%A4%A').expect(400);
});

test('finishing a repeating task creates the next one, and undoing removes it', async () => {
  await sara.post('/api/tasks').send({ title: 'No date', repeat: 'weekly' }).expect(400);
  const { body: task } = await sara.post('/api/tasks').send({ title: 'Vocabulary', due: today, repeat: 'weekly', subtasks: [{ title: 'List 1', done: true }] }).expect(201);
  const open = async () => (await sara.get('/api/tasks')).body.filter((item) => item.title === 'Vocabulary' && !item.done);
  const finish = (done) => sara.patch(`/api/tasks/${task.id}/done`).send({ done, today }).expect(200);
  await Promise.all([finish(true), finish(true)]);
  const [next, ...others] = await open();
  assert.equal(others.length, 0);
  assert.equal(next.due, '2026-03-09');
  assert.equal(next.subtasks[0].done, false);
  await finish(false);
  assert.deepEqual((await open()).map((item) => item.id), [task.id]);
});

const rafi = request.agent(app);
test('flashcards come back later after a right answer and today after a miss', async () => {
  await rafi.post('/api/auth/signup').send({ name: 'Rafi', email: 'rafi@example.com', password: 'studyhard1' }).expect(201);
  const { body: deck } = await sara.post('/api/decks').send({ name: 'Biology' }).expect(201);
  await sara.post('/api/cards/bulk').send({ deck: deck.id, cards: [{ front: 'Cell', back: 'Unit of life' }, { front: 'DNA', back: 'Carries genes' }] }).expect(201);
  const ready = async (day = today) => (await sara.get(`/api/cards/ready?today=${day}&deck=${deck.id}`).expect(200)).body;
  const [first, second] = await ready();
  assert.deepEqual(first.next, { again: 0, hard: 1, good: 1, easy: 4 });
  await sara.post(`/api/cards/${first.id}/review`).send({ grade: 'good', today }).expect(200);
  await sara.post(`/api/cards/${second.id}/review`).send({ grade: 'again', today }).expect(200);
  assert.deepEqual((await ready()).map((card) => card.front), ['DNA']);
  assert.equal((await ready('2026-03-03')).length, 2);
  const { body: decks } = await sara.get(`/api/decks?today=${today}`).expect(200);
  assert.deepEqual([decks[0].cards, decks[0].ready], [2, 1]);
  await rafi.post('/api/cards').send({ deck: deck.id, front: 'x', back: 'y' }).expect(400);
  await sara.delete(`/api/decks/${deck.id}`).expect(204);
  assert.equal((await ready()).length, 0);
});

test('notes belong to one student and outlive their subject', async () => {
  const subject = await subjectOf(sara, 'History');
  const { body: note } = await sara.post('/api/notes').send({ subject: subject.id, title: 'Dates', body: '1971\n' }).expect(201);
  await rafi.put(`/api/notes/${note.id}`).send({ title: 'Mine' }).expect(404);
  await sara.delete(`/api/subjects/${subject.id}`).expect(204);
  assert.equal((await sara.get('/api/notes')).body[0].subject, null);
});

test('the calendar file repeats classes weekly and escapes text', async () => {
  const subject = await subjectOf(sara, 'Maths, advanced');
  await sara.post('/api/classes').send({ subject: subject.id, weekday: 3, start: 540, end: 600, location: 'Hall; 2' }).expect(201);
  const { text, headers } = await sara.get(`/api/calendar?today=${today}`).expect(200);
  assert.match(headers['content-type'], /text\/calendar/);
  assert.match(text, /SUMMARY:Maths\\, advanced\r\nDTSTART:20260304T090000\r\nDTEND:20260304T100000\r\nRRULE:FREQ=WEEKLY;BYDAY=WE\r\nLOCATION:Hall\\; 2/);
  assert.ok(text.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
});
