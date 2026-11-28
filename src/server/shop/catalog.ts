import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '@/server/db';
import { bookSlug } from '@/domain/shop-book';

const publicFields = {
  id: true,
  slug: true,
  title: true,
  description: true,
  details: true,
  priceKopecks: true,
  stock: true,
  coverId: true,
  coverAlt: true,
} satisfies Prisma.ShopBookSelect;

export function listPublicBooks() {
  return db().shopBook.findMany({
    where: { published: true },
    select: publicFields,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}

export function findPublicBook(slug: string) {
  if (!bookSlug.safeParse(slug).success) return null;
  return db().shopBook.findUnique({ where: { slug, published: true }, select: publicFields });
}
