import { crudRouter } from '../lib/crud.js';
import { examSchema } from '../lib/schemas.js';
import { Block, Exam } from '../models/planner.js';

export default crudRouter(Exam, examSchema, {
  sort: { date: 1, start: 1 },
  async onDelete({ _id: exam, user }) {
    await Block.deleteMany({ user, exam, done: false });
    await Block.updateMany({ user, exam }, { $set: { exam: null, topicId: null } });
  },
});
