import express from 'express';
import { z } from 'zod';
import { autoPlan } from '../lib/autoPlan.js';
import { checkLinks } from '../lib/crud.js';
import { addDays, weekdayOf } from '../lib/dates.js';
import { blockSchema, day } from '../lib/schemas.js';
import { Block, ClassSlot, Exam, FocusLog, Task } from '../models/planner.js';

const router = express.Router();
const TOPIC_MINUTES = 45;
const EXAM_MINUTES = 120;

const addTo = (map, key, value) => map.set(key, (map.get(key) ?? 0) + value);

// Suggests study blocks without saving them. The student reviews them first.
router.post('/suggest', async (req, res) => {
  const { today, now, days } = z
    .object({ today: day, now: z.number().int().min(0).max(1440), days: z.number().int().min(1).max(28).default(7) })
    .parse(req.body);
  const user = req.user._id;
  const lastDay = addDays(today, days - 1);

  const [tasks, exams, classes, blocks] = await Promise.all([
    Task.find({ user, done: false }),
    Exam.find({ user, date: { $gte: today } }),
    ClassSlot.find({ user }),
    Block.find({ user, $or: [{ date: { $gte: today } }, { exam: { $ne: null } }] }),
  ]);
  const logs = await FocusLog.find({ user, task: { $in: tasks.map((task) => task._id) } });

  const taskMinutes = new Map();
  const topicMinutes = new Map();
  for (const log of logs) addTo(taskMinutes, String(log.task), log.minutes);
  for (const block of blocks) {
    const minutes = block.end - block.start;
    if (block.task && !block.done && block.date >= today) addTo(taskMinutes, String(block.task), minutes);
    if (block.topicId && (block.done || block.date >= today)) addTo(topicMinutes, block.topicId, minutes);
  }

  const work = tasks.map((task) => ({
    key: task.id,
    title: task.title,
    subject: task.subject,
    task: task._id,
    minutes: task.estimateMinutes - (taskMinutes.get(task.id) ?? 0),
    lastDay: task.due,
    priority: task.priority,
  }));
  for (const exam of exams) {
    if (exam.date === today) continue; // Too late to plan revision.
    for (const topic of exam.topics) {
      if (topic.done) continue;
      work.push({
        key: topic.id,
        title: `Revise ${topic.title}`.slice(0, 200), // The longest title a block can have.
        subject: exam.subject,
        exam: exam._id,
        topicId: topic.id,
        minutes: TOPIC_MINUTES - (topicMinutes.get(topic.id) ?? 0),
        lastDay: addDays(exam.date, -1),
        priority: 'high',
      });
    }
  }

  const busy = new Map();
  const occupy = (date, item) => busy.set(date, [...(busy.get(date) ?? []), item]);
  for (const block of blocks) if (block.date >= today) occupy(block.date, { start: block.start, end: block.end, study: true });
  for (const exam of exams) {
    if (exam.start !== null && exam.kind !== 'coursework') {
      occupy(exam.date, { start: exam.start, end: Math.min(1440, exam.start + EXAM_MINUTES) });
    }
  }
  for (let date = today; date <= lastDay; date = addDays(date, 1)) {
    for (const slot of classes) if (slot.weekday === weekdayOf(date)) occupy(date, { start: slot.start, end: slot.end });
  }

  const plan = autoPlan({ work, busy, settings: req.user.settings, today, now, days });
  // Work due after this window can still wait, so only report what will miss its deadline.
  plan.unplaced = plan.unplaced.filter((item) => item.due && item.due <= lastDay);
  res.json(plan);
});

router.post('/apply', async (req, res) => {
  const { blocks } = z.object({ blocks: z.array(blockSchema).min(1, 'Keep at least one block.').max(200) }).parse(req.body);
  for (const field of ['subject', 'task', 'exam']) {
    for (const value of new Set(blocks.map((block) => block[field]).filter(Boolean))) {
      await checkLinks(req.user._id, { [field]: value });
    }
  }
  res.status(201).json(await Block.insertMany(blocks.map((block) => ({ ...block, user: req.user._id }))));
});

export default router;
