import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { HttpError } from './errors.js';

const COOKIE = 'termwise_session';
const WEEK = 7 * 24 * 60 * 60;

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.production,
  path: '/',
};

export function startSession(res, user, remember = true) {
  const token = jwt.sign({ sub: user.id, v: user.tokenVersion }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: remember ? 4 * WEEK : WEEK,
  });
  // Without maxAge the browser drops the cookie when it closes.
  res.cookie(COOKIE, token, remember ? { ...cookieOptions, maxAge: 4 * WEEK * 1000 } : cookieOptions);
}

export function endSession(res) {
  res.clearCookie(COOKIE, cookieOptions);
}

export const hasSession = (req) => Boolean(req.cookies[COOKIE]);

export async function currentUser(req) {
  const token = req.cookies[COOKIE];
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  const user = await User.findById(payload.sub);
  // tokenVersion goes up when the password changes, which signs out every other device.
  return user && user.tokenVersion === payload.v ? user : null;
}

export async function requireAuth(req, res, next) {
  req.user = await currentUser(req);
  if (!req.user) throw new HttpError(401, 'Please log in to continue.');
  next();
}

// Blocks writes that another website sends with this person's cookie.
export function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin || origin === config.clientUrl || origin === `${req.protocol}://${req.get('host')}`) return next();
  throw new HttpError(403, 'This request came from an address the server does not allow. Check CLIENT_URL.');
}
