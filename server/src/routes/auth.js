import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { currentUser, endSession, startSession } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { email, password, personName } from '../lib/schemas.js';
import { sendResetEmail } from '../lib/mail.js';
import { User } from '../models/User.js';

const router = express.Router();
const ROUNDS = 12;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

// Compared against when the email is unknown, so both cases take the same time.
const dummyHash = bcrypt.hashSync(randomBytes(16).toString('hex'), ROUNDS);

const limiter = (limit, minutes, options) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: `Too many attempts. Please wait ${minutes} minutes and try again.` },
    ...options,
  });
const loginLimit = limiter(10, 15, { skipSuccessfulRequests: true });
const signupLimit = limiter(20, 60);
const resetLimit = limiter(10, 60);

router.get('/me', async (req, res) => {
  const user = await currentUser(req);
  res.json({ user: user ? user.toPublic() : null });
});

router.post('/signup', signupLimit, async (req, res) => {
  const data = z.object({ name: personName, email, password }).parse(req.body);
  const taken = () => new HttpError(409, 'An account with this email already exists.', { email: 'An account with this email already exists.' });
  if (await User.exists({ email: data.email })) throw taken();
  let user;
  try {
    user = await User.create({ name: data.name, email: data.email, passwordHash: await bcrypt.hash(data.password, ROUNDS) });
  } catch (error) {
    if (error.code === 11000) throw taken();
    throw error;
  }
  startSession(res, user);
  res.status(201).json({ user: user.toPublic() });
});

router.post('/login', loginLimit, async (req, res) => {
  const data = z
    .object({ email, password: z.string().min(1, 'Enter your password.').max(200), remember: z.boolean().default(true) })
    .parse(req.body);
  const user = await User.findOne({ email: data.email }).select('+passwordHash');
  const matches = await bcrypt.compare(data.password, user?.passwordHash ?? dummyHash);
  if (!user || !matches) throw new HttpError(401, 'That email and password do not match.');
  startSession(res, user, data.remember);
  res.json({ user: user.toPublic() });
});

router.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

router.post('/forgot-password', resetLimit, async (req, res) => {
  const data = z.object({ email }).parse(req.body);
  const user = await User.findOne({ email: data.email });
  if (user) {
    const token = randomBytes(32).toString('hex');
    user.set({ resetTokenHash: hashToken(token), resetExpires: new Date(Date.now() + 60 * 60 * 1000) });
    await user.save();
    // Not awaited: the reply must look the same whether or not the account exists.
    sendResetEmail(user, `${config.clientUrl}/reset-password?token=${token}`).catch((error) => {
      console.error('Could not send the password reset email:', error.message);
    });
  }
  res.json({ message: 'If that email has an account, a reset link is on its way.' });
});

router.post('/reset-password', resetLimit, async (req, res) => {
  const data = z.object({ token: z.string().min(1).max(200), password }).parse(req.body);
  const passwordHash = await bcrypt.hash(data.password, ROUNDS);
  const user = await User.findOneAndUpdate(
    { resetTokenHash: hashToken(data.token), resetExpires: { $gt: new Date() } },
    { $set: { passwordHash }, $inc: { tokenVersion: 1 }, $unset: { resetTokenHash: 1, resetExpires: 1 } },
    { returnDocument: 'after' },
  );
  if (!user) throw new HttpError(400, 'This reset link has expired or was already used. Request a new one.');
  startSession(res, user);
  res.json({ user: user.toPublic() });
});

export default router;
