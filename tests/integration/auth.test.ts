import { vi, it, expect, afterAll } from 'vitest';
const { jar } = vi.hoisted(() => ({ jar: new Map<string, string>() }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (key: string) => (jar.has(key) ? { value: jar.get(key) } : undefined),
    set: (key: string, value: string) => jar.set(key, value),
    delete: (key: string) => jar.delete(key),
  }),
}));
import { signIn, signOut, isAdmin } from '../../src/server/auth';
import { db } from '../../src/server/db';
afterAll(async () => {
  await db().$disconnect();
});
it('revokes a copied session on logout and rejects expired sessions', async () => {
  expect(await isAdmin()).toBe(false);
  expect(await signIn('test-admin', process.env.E2E_PASSWORD!)).toBeNull();
  expect(await isAdmin()).toBe(true);
  const copied = jar.get('portfolio_session')!;
  await signOut();
  jar.set('portfolio_session', copied);
  expect(await isAdmin()).toBe(false);
  await signIn('test-admin', process.env.E2E_PASSWORD!);
  await db().adminSession.updateMany({ data: { expiresAt: new Date(0) } });
  expect(await isAdmin()).toBe(false);
});
it('enforces the login budget even for correct credentials after the limit', async () => {
  await db().loginWindow.deleteMany();
  for (let i = 0; i < 10; i++)
    expect(await signIn('test-admin', 'wrong')).toBe('Неверный логин или пароль.');
  expect(await signIn('test-admin', process.env.E2E_PASSWORD!)).toContain('Слишком много');
});
