import { crudRouter } from '../lib/crud.js';
import { subjectSchema } from '../lib/schemas.js';
import { Block, ClassSlot, Deck, Exam, FocusLog, Note, Subject, Task } from '../models/planner.js';

export default crudRouter(Subject, subjectSchema, {
  // Classes and exams make no sense without their subject. Everything else stays.
  async onDelete({ _id: subject, user }) {
    const exams = await Exam.find({ user, subject }).distinct('_id');
    await Block.deleteMany({ user, exam: { $in: exams }, done: false });
    await Exam.deleteMany({ user, subject });
    await ClassSlot.deleteMany({ user, subject });
    for (const Model of [Task, Block, FocusLog, Note, Deck]) await Model.updateMany({ user, subject }, { $set: { subject: null } });
  },
});
