import { z } from 'zod';
import { decimalKopecks, MAX_BOOK_PRICE } from './shop-money';

const integerField = (min: number, max: number) =>
  z
    .string()
    .regex(/^\d{1,6}$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

export const bookSlug = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const bookId = z.string().max(40).cuid();
export const bookInput = z
  .object({
    id: bookId.nullable(),
    version: integerField(1, 999999).nullable(),
    slug: bookSlug,
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(12000),
    details: z.string().trim().max(5000),
    priceKopecks: z
      .string()
      .trim()
      .transform(decimalKopecks)
      .pipe(z.number('Укажите цену в рублях.').int().min(100).max(MAX_BOOK_PRICE)),
    stock: integerField(0, 100000),
    weightGrams: integerField(1, 30000),
    lengthCm: integerField(1, 150),
    widthCm: integerField(1, 150),
    heightCm: integerField(1, 150),
    published: z.boolean(),
    coverId: bookId.nullable(),
    coverAlt: z.string().trim().max(200),
  })
  .refine(({ id, version }) => Boolean(id) === Boolean(version), {
    message: 'Обновите страницу перед сохранением.',
  });
