import 'server-only';
import type { Basket } from '@/domain/shop-checkout';
import { db } from '@/server/db';
import { bookBoxes } from './boxes';
import { cdekPickupPoints } from './cdek-pickup';
import { cdekQuote } from './cdek-quote';

export class ShopInputError extends Error {}

async function currentLines(basket: Basket) {
  const books = await db().shopBook.findMany({
    where: { id: { in: basket.map(({ id }) => id) }, published: true },
    select: {
      id: true,
      title: true,
      stock: true,
      version: true,
      priceKopecks: true,
      weightGrams: true,
      lengthCm: true,
      widthCm: true,
      heightCm: true,
    },
  });
  const byId = new Map(books.map((book) => [book.id, book]));
  // Consistent lock order across overlapping baskets.
  return basket
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ id, quantity }) => {
      const book = byId.get(id);
      if (!book || book.stock < quantity)
        throw new ShopInputError(
          'Некоторых книг больше нет в нужном количестве. Обновите корзину.',
        );
      return { ...book, quantity };
    });
}

export async function availablePickupPoints(basket: Basket, city: number) {
  const lines = await currentLines(basket);
  return cdekPickupPoints(
    city,
    bookBoxes(lines).map(({ dimensions }) => dimensions),
  );
}

export async function quoteBasket(basket: Basket, city: number, pickup: string) {
  const lines = await currentLines(basket);
  const boxes = bookBoxes(lines).map(({ dimensions }) => dimensions);
  const points = await cdekPickupPoints(city, boxes);
  const point = points.find(({ code }) => code === pickup);
  if (!point) throw new ShopInputError('Этот пункт выдачи недоступен. Выберите другой.');
  const delivery = await cdekQuote(city, boxes);
  const itemsKopecks = lines.reduce((sum, line) => sum + line.priceKopecks * line.quantity, 0);
  return { ...delivery, lines, itemsKopecks, point };
}
