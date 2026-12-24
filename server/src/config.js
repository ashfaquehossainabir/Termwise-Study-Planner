import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, '../.env'), quiet: true });

const env = process.env;

export const config = {
  production: env.NODE_ENV === 'production',
  port: Number(env.PORT) || 5050,
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/termwise',
  jwtSecret: env.JWT_SECRET || '',
  clientUrl: (env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  trustProxy: Number(env.TRUST_PROXY) || 0,
  clientDist: path.join(here, '../../client/dist'),
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || 'Termwise <no-reply@example.com>',
  },
};

if (config.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET is missing or shorter than 32 characters. Run `npm run setup` to create server/.env.');
}
