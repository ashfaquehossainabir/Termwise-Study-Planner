import express from 'express';
import { z } from 'zod';
import { checkLinks, findOwned } from '../lib/crud.js';
import { addDays } from '../lib/dates.js';
import { day, focusSchema } from '../lib/schemas.js';
import { Block, FocusLog, Task } from '../models/planner.js';

const router = express.Router();

router.get('/', async (req, res) => {
  const { from, to } = z.object({ from: day, to: day }).parse(req.query);
  res.json(await FocusLog.find({ user: req.user._id, date: { $gte: from, $lte: to } }).sort({ date: -1, createdAt: -1 }));
});

router.post('/', async (req, res) => {
  const user = req.user._id;
  const data = focusSchema.parse(req.body);
  await checkLinks(user, data);
  // A finished block already counts in full, so swap that estimate for the real time.
  if (data.block && (await Block.exists({ _id: data.block, user, done: true }))) {
    const counted = await FocusLog.findOne({ user, block: data.block, source: 'block' });
    if (counted) {
      if (counted.minutes > data.minutes) await counted.set({ minutes: counted.minutes - data.minutes }).save();
      else await counted.deleteOne();
    }
  }
  res.status(201).json(await FocusLog.create({ ...data, user }));
});

router.delete('/:id', async (req, res) => {
  await (await findOwned(FocusLog, req)).deleteOne();
  res.status(204).end();
});

// Totals for the dashboard and the insights page.
router.get('/summary', async (req, res) => {
  const { from, to, today } = z.object({ from: day, to: day, today: day }).parse(req.query);
  const user = req.user._id;
  const range = { $gte: from, $lte: to };
  const [totals, studied, blocks, tasksCompleted] = await Promise.all([
    FocusLog.aggregate([
      { $match: { user, date: range } },
      { $group: { _id: { date: '$date', subject: '$subject' }, minutes: { $sum: '$minutes' } } },
      { $sort: { '_id.date': 1 } },
    ]),
    FocusLog.distinct('date', { user, date: { $lte: today } }),
    Block.find({ user, date: { $gte: from, $lte: to < today ? to : today } }).select('done'),
    Task.countDocuments({ user, completedOn: range }),
  ]);

  // Today only extends the streak. Not having studied yet today does not break it.
  const days = new Set(studied);
  let streak = 0;
  for (let date = days.has(today) ? today : addDays(today, -1); days.has(date); date = addDays(date, -1)) streak += 1;

  res.json({
    totals: totals.map(({ _id, minutes }) => ({ date: _id.date, subject: _id.subject ?? null, minutes })),
    streak,
    blocksPlanned: blocks.length,
    blocksDone: blocks.filter((block) => block.done).length,
    tasksCompleted,
  });
});

export default router;
