import 'server-only';
import { db } from '@/server/db';
import { bookInput } from '@/domain/shop-book';
import { ConflictError } from '@/domain/content';

export function listAdminBooks() {
  return db().shopBook.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
}

export async function saveBook(raw: unknown) {
  const { id, version, ...book } = bookInput.parse(raw);
  if (!id || version === null) return db().shopBook.create({ data: book });
  const result = await db().shopBook.updateMany({
    where: { id, version },
    data: { ...book, version: { increment: 1 } },
  });
  if (!result.count) throw new ConflictError();
}
