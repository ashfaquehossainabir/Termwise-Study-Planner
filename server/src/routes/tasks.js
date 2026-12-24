import express from 'express';
import { z } from 'zod';
import { crudRouter, findOwned } from '../lib/crud.js';
import { nextDue } from '../lib/repeat.js';
import { day, taskSchema } from '../lib/schemas.js';
import { Block, FocusLog, Task } from '../models/planner.js';

const router = express.Router();

router.patch('/:id/done', async (req, res) => {
  const task = await findOwned(Task, req);
  const { done, today } = z.object({ done: z.boolean(), today: day }).parse(req.body);
  // Only the request that really changes the task may create or remove the next copy.
  const changed = await Task.findOneAndUpdate({ _id: task._id, done: !done }, { $set: { done, completedOn: done ? today : null } }, { returnDocument: 'after' });
  if (!changed) return res.json(task);
  if (done && task.repeat !== 'none' && task.due) {
    const { user, subject, title, notes, priority, estimateMinutes, repeat, due } = task;
    const repeatFrom = task.repeatFrom ?? due;
    const next = await Task.create({
      ...{ user, subject, title, notes, priority, estimateMinutes, repeat, repeatFrom },
      due: nextDue({ due, repeat, first: repeatFrom }, today),
      subtasks: task.subtasks.map((step) => ({ title: step.title })),
    });
    changed.nextTask = next._id;
    await changed.save();
  } else if (!done && task.nextTask) {
    await Task.deleteOne({ _id: task.nextTask, user: task.user, done: false });
    changed.nextTask = null;
    await changed.save();
  }
  // A finished task no longer needs the study time that was reserved for it.
  if (done) await Block.deleteMany({ user: req.user._id, task: task._id, done: false, date: { $gt: today } });
  return res.json(changed);
});

export default crudRouter(Task, taskSchema, {
  router,
  async onDelete({ _id: task, user }) {
    await Block.deleteMany({ user, task, done: false });
    for (const Model of [Block, FocusLog]) await Model.updateMany({ user, task }, { $set: { task: null } });
  },
});
