import express from 'express';
import { HttpError } from '../middleware/errors.js';
import { id } from './schemas.js';
import { Block, Deck, Exam, Subject, Task } from '../models/planner.js';

const linked = { subject: Subject, task: Task, exam: Exam, block: Block, deck: Deck };

export function parseId(value) {
  if (!id.safeParse(value).success) throw new HttpError(404, 'That item could not be found.');
  return value;
}

// Every linked record must belong to the same person.
export async function checkLinks(user, data) {
  for (const [field, Model] of Object.entries(linked)) {
    if (data[field] && !(await Model.exists({ _id: data[field], user }))) {
      throw new HttpError(400, `That ${field} no longer exists.`, { [field]: `That ${field} no longer exists.` });
    }
  }
}

export async function findOwned(Model, req) {
  const doc = await Model.findOne({ _id: parseId(req.params.id), user: req.user._id });
  if (!doc) throw new HttpError(404, 'That item could not be found.');
  return doc;
}

// List, create, replace and delete for one model, always limited to the signed-in person.
export function crudRouter(Model, schema, { sort = { createdAt: 1 }, filter = () => ({}), onUpdate, onDelete, router = express.Router() } = {}) {
  router.get('/', async (req, res) => {
    res.json(await Model.find({ ...filter(req.query), user: req.user._id }).sort(sort));
  });

  router.post('/', async (req, res) => {
    const data = schema.parse(req.body);
    await checkLinks(req.user._id, data);
    res.status(201).json(await Model.create({ ...data, user: req.user._id }));
  });

  router.put('/:id', async (req, res) => {
    const doc = await findOwned(Model, req);
    const data = schema.parse(req.body);
    await checkLinks(req.user._id, data);
    await doc.set(data).save();
    await onUpdate?.(doc);
    res.json(doc);
  });

  router.delete('/:id', async (req, res) => {
    const doc = await findOwned(Model, req);
    await onDelete?.(doc);
    await doc.deleteOne();
    res.status(204).end();
  });

  return router;
}
