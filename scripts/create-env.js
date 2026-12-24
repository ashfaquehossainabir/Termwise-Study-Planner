// Creates server/.env from the example, with a fresh random JWT secret.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const target = new URL('../server/.env', import.meta.url);
const example = new URL('../server/.env.example', import.meta.url);

if (existsSync(target)) {
  console.log('server/.env already exists, leaving it as it is.');
} else {
  const secret = randomBytes(48).toString('hex');
  writeFileSync(target, readFileSync(example, 'utf8').replace('replace-me', secret));
  console.log('Created server/.env with a new JWT secret.');
}
