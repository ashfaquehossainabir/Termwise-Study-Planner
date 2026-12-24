import express from 'express';
import { z } from 'zod';
import { crudRouter, findOwned } from '../lib/crud.js';
import { blockSchema, day } from '../lib/schemas.js';
import { Block, FocusLog } from '../models/planner.js';

const router = express.Router();

// Counts a finished block as study time, minus what the timer already recorded for it.
async function syncBlockLog(block) {
  const { user, _id } = block;
  await FocusLog.deleteMany({ user, block: _id, source: 'block' });
  if (!block.done) return;
  const timed = await FocusLog.find({ user, block: _id });
  const minutes = block.end - block.start - timed.reduce((sum, log) => sum + log.minutes, 0);
  if (minutes > 0) {
    await FocusLog.create({ user, block: _id, subject: block.subject, task: block.task, source: 'block', date: block.date, minutes });
  }
}

router.patch('/:id/done', async (req, res) => {
  const block = await findOwned(Block, req);
  block.done = z.object({ done: z.boolean() }).parse(req.body).done;
  await block.save();
  await syncBlockLog(block);
  res.json(block);
});

export default crudRouter(Block, blockSchema, {
  router,
  sort: { date: 1, start: 1 },
  filter(query) {
    const { from, to } = z.object({ from: day, to: day }).parse(query);
    return { date: { $gte: from, $lte: to } };
  },
  async onUpdate(block) {
    if (block.done) await syncBlockLog(block);
  },
  async onDelete({ _id: block, user }) {
    await FocusLog.updateMany({ user, block }, { $set: { block: null } });
  },
});
