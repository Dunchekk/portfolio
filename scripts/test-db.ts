import 'dotenv/config';
import { Client } from 'pg';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdir, rm } from 'node:fs/promises';
import { hashPassword } from '../src/server/password';
const base = process.env.TEST_DATABASE_URL;
if (!base)
  throw new Error(
    'Set TEST_DATABASE_URL to a local PostgreSQL admin connection; never use a production database.',
  );
const url = new URL(base);
if (!['localhost', '127.0.0.1'].includes(url.hostname))
  throw new Error('Only loopback PostgreSQL is allowed for test provisioning.');
const name = `portfolio_test_${randomBytes(6).toString('hex')}`;
const admin = new Client({ connectionString: base });
await admin.connect();
const uploadDir = `.data/${name}`;
await mkdir(uploadDir, { recursive: true });
const password = 'portfolio-e2e-only-password';
url.pathname = `/${name}`;
const env = {
  ...process.env,
  DATABASE_URL: url.toString(),
  UPLOAD_DIR: uploadDir,
  ADMIN_LOGIN: 'test-admin',
  ADMIN_PASSWORD_HASH: await hashPassword(password),
  E2E_PASSWORD: password,
  COOKIE_SECURE: 'false',
};
const run = (command: string, args: string[]) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { env, stdio: 'inherit' });
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)),
    );
  });
try {
  await admin.query(`CREATE DATABASE "${name}"`);
  await run('npx', ['prisma', 'migrate', 'deploy']);
  if (process.argv.includes('--e2e')) await run('npx', ['playwright', 'test']);
  else await run('npx', ['vitest', 'run', '--config', 'vitest.integration.config.ts']);
} finally {
  await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.end();
  await rm(uploadDir, { recursive: true, force: true });
}
