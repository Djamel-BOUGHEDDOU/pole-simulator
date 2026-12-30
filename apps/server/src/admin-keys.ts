/** Prints what the server keeps of ADMIN_EMAIL and ADMIN_PASSWORD from `.env`: a hash, from which they cannot be read back. `deploy/admin.sh` sends it. */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeKeys } from './admin.ts';

const file = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(file)) process.loadEnvFile(file);
const email = (process.env.ADMIN_EMAIL ?? '').trim(), password = process.env.ADMIN_PASSWORD ?? '';
const wrong = !/^\S+@\S+\.\S+$/.test(email) ? 'ADMIN_EMAIL in .env is empty or not an email.' : password.length < 12 ? 'ADMIN_PASSWORD in .env needs at least 12 characters.' : password.length > 200 ? 'ADMIN_PASSWORD in .env is too long.' : '';
if (wrong) { console.error(wrong); process.exit(1); }
console.log(JSON.stringify(await makeKeys(email, password)));
