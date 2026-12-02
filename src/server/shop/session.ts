import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';

const cookieName = 'portfolio_shop';
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export async function readShopSession() {
  const token = (await cookies()).get(cookieName)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? hash(token) : null;
}

export async function ensureShopSession() {
  const session = await readShopSession();
  if (session) return session;
  const token = randomBytes(32).toString('hex');
  (await cookies()).set(cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE !== 'false',
    path: '/',
    maxAge: 30 * 86400,
  });
  return hash(token);
}
