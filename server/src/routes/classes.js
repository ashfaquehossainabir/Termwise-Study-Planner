import { crudRouter } from '../lib/crud.js';
import { classSchema } from '../lib/schemas.js';
import { ClassSlot } from '../models/planner.js';

export default crudRouter(ClassSlot, classSchema, { sort: { weekday: 1, start: 1 } });
