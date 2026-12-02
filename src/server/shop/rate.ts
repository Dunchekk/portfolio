import 'server-only';
import { db } from '@/server/db';

let nextCleanup = 0;

export async function takeShopBudget(key: string, limit: number, seconds = 60) {
  const now = Date.now();
  const window = Math.floor(now / (seconds * 1000));
  if (now > nextCleanup) {
    nextCleanup = now + 60000;
    await db().loginWindow.deleteMany({
      where: { id: { startsWith: 'shop:' }, expiresAt: { lt: new Date(now) } },
    });
  }
  const id = ['shop', key, window].join(':');
  const limitWindow = await db().loginWindow.upsert({
    where: { id },
    create: { id, attempts: 1, expiresAt: new Date((window + 1) * seconds * 1000) },
    update: { attempts: { increment: 1 } },
  });
  return limitWindow.attempts <= limit;
}
