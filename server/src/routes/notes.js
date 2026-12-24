import { crudRouter } from '../lib/crud.js';
import { noteSchema } from '../lib/schemas.js';
import { Note } from '../models/planner.js';

export default crudRouter(Note, noteSchema, { sort: { pinned: -1, updatedAt: -1 } });
