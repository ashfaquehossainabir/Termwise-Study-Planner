import express from 'express';
import { z } from 'zod';
import { calendarFile } from '../lib/calendarFile.js';
import { day } from '../lib/schemas.js';
import { Block, ClassSlot, Exam, Subject, Task } from '../models/planner.js';

const router = express.Router();

router.get('/', async (req, res) => {
  const { today } = z.object({ today: day }).parse(req.query);
  const user = req.user._id;
  const [subjects, classes, exams, blocks, tasks] = await Promise.all([
    Subject.find({ user }),
    ClassSlot.find({ user }),
    Exam.find({ user, date: { $gte: today } }),
    Block.find({ user, date: { $gte: today } }),
    Task.find({ user, done: false, due: { $gte: today } }),
  ]);
  res.attachment('termwise.ics').type('text/calendar').send(calendarFile({ subjects, classes, exams, blocks, tasks, today }));
});

export default router;
