import express from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { endSession, startSession } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { avatar, email, password, personName, settingsSchema } from '../lib/schemas.js';
import { User } from '../models/User.js';
import { Block, Card, ClassSlot, Deck, Exam, FocusLog, Note, Subject, Task } from '../models/planner.js';

const router = express.Router();
const collections = { subjects: Subject, classes: ClassSlot, tasks: Task, exams: Exam, blocks: Block, focusLogs: FocusLog, notes: Note, decks: Deck, cards: Card };

const passwordLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.user.id,
  message: { message: 'Too many attempts. Please wait 15 minutes and try again.' },
});

async function confirmPassword(user, value, field) {
  const { passwordHash } = await User.findById(user._id).select('+passwordHash');
  if (!(await bcrypt.compare(value, passwordHash))) {
    throw new HttpError(400, 'That password is not correct.', { [field]: 'That password is not correct.' });
  }
}

const emailTaken = () => new HttpError(409, 'Another account already uses this email.', { email: 'Another account already uses this email.' });

// Only an email change is checked against the password, so only that counts as an attempt.
const limitEmailChange = (req, res, next) => (req.body?.currentPassword === undefined ? next() : passwordLimit(req, res, next));

router.patch('/', limitEmailChange, async (req, res) => {
  const data = z
    .object({
      name: personName.optional(),
      email: email.optional(),
      currentPassword: z.string().max(200).optional(),
      avatar: avatar.optional(),
      settings: settingsSchema.optional(),
    })
    .parse(req.body);
  const { user } = req;
  if (data.name) user.name = data.name;
  if (data.avatar !== undefined) user.avatar = data.avatar;
  if (data.email && data.email !== user.email) {
    if (!data.currentPassword) {
      throw new HttpError(400, 'Enter your password to change your email.', { currentPassword: 'Enter your password to change your email.' });
    }
    await confirmPassword(user, data.currentPassword, 'currentPassword');
    if (await User.exists({ email: data.email })) throw emailTaken();
    // A reset link sent to the old address must stop working.
    user.set({ email: data.email, resetTokenHash: undefined, resetExpires: undefined });
    user.markModified('resetTokenHash');
    user.markModified('resetExpires');
  }
  if (data.settings) user.settings.set(data.settings);
  if (user.settings.dayEnd - user.settings.dayStart < 60) {
    throw new HttpError(400, 'Your study day must be at least one hour long.', { dayEnd: 'Must be at least one hour after the start.' });
  }
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) throw emailTaken();
    throw error;
  }
  res.json({ user: user.toPublic() });
});

router.post('/logout-others', async (req, res) => {
  req.user.tokenVersion += 1;
  await req.user.save();
  startSession(res, req.user);
  res.status(204).end();
});

router.post('/password', passwordLimit, async (req, res) => {
  const data = z.object({ currentPassword: z.string().min(1, 'Enter your current password.').max(200), newPassword: password }).parse(req.body);
  await confirmPassword(req.user, data.currentPassword, 'currentPassword');
  req.user.set({ passwordHash: await bcrypt.hash(data.newPassword, 12), tokenVersion: req.user.tokenVersion + 1 });
  await req.user.save();
  startSession(res, req.user);
  res.json({ user: req.user.toPublic() });
});

router.get('/export', async (req, res) => {
  const data = { exportedAt: new Date().toISOString(), profile: req.user.toPublic() };
  for (const [name, Model] of Object.entries(collections)) data[name] = await Model.find({ user: req.user._id });
  res.attachment('termwise-export.json').json(data);
});

router.delete('/', passwordLimit, async (req, res) => {
  const data = z.object({ password: z.string().min(1, 'Enter your password.').max(200) }).parse(req.body);
  await confirmPassword(req.user, data.password, 'password');
  for (const Model of Object.values(collections)) await Model.deleteMany({ user: req.user._id });
  await req.user.deleteOne();
  endSession(res);
  res.status(204).end();
});

export default router;
