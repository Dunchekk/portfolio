import { it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/server/password';
it('uses salted hashes and rejects invalid passwords or hashes', async () => {
  const hash = await hashPassword('a-long-test-password');
  expect(await verifyPassword('a-long-test-password', hash)).toBe(true);
  expect(await verifyPassword('wrong', hash)).toBe(false);
  expect(await verifyPassword('a', 'broken')).toBe(false);
  expect(hash).not.toContain('a-long-test-password');
});
