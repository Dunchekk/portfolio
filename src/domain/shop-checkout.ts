import { z } from 'zod';
import { bookId } from './shop-book';
import { MAX_BOOK_PRICE, MAX_DELIVERY_PRICE } from './shop-money';

export const MAX_BOOKS_PER_ORDER = 10;
export const cityQuery = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[\p{L}\p{N} .'-]+$/u);
export const cityCode = z.number().int().positive().max(999999999);
export const pickupCode = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/);
export const orderId = z.uuid();
export const basketInput = z
  .array(z.object({ id: bookId, quantity: z.number().int().min(1).max(MAX_BOOKS_PER_ORDER) }))
  .min(1)
  .max(MAX_BOOKS_PER_ORDER)
  .refine(
    (items) =>
      new Set(items.map(({ id }) => id)).size === items.length &&
      items.reduce((sum, { quantity }) => sum + quantity, 0) <= MAX_BOOKS_PER_ORDER,
    'В заказе может быть до 10 экземпляров.',
  );
export type Basket = z.infer<typeof basketInput>;

export const pickupInput = z.object({ basket: basketInput, city: cityCode });
export const quoteInput = pickupInput.extend({ pickup: pickupCode });
export const checkoutInput = quoteInput.extend({
  checkoutKey: orderId,
  customerName: z
    .string()
    .trim()
    .min(2)
    .max(150)
    .regex(/^[\p{L}\p{M} .'’-]+$/u),
  email: z.string().trim().max(254).pipe(z.email()),
  phone: z
    .string()
    .trim()
    .max(32)
    .regex(/^[+\d ()-]+$/)
    .transform((value) => {
      const digits = value.replace(/\D/g, '');
      return /^8\d{10}$/.test(digits) ? '+7' + digits.slice(1) : '+' + digits;
    })
    .pipe(z.string().regex(/^\+7\d{10}$/)),
  itemsKopecks: z
    .number()
    .int()
    .min(100)
    .max(MAX_BOOK_PRICE * MAX_BOOKS_PER_ORDER),
  deliveryKopecks: z.number().int().min(0).max(MAX_DELIVERY_PRICE),
});
export type CheckoutInput = z.infer<typeof checkoutInput>;

export type CityOption = { code: number; name: string };
export type PickupOption = { code: string; cityName: string; address: string };
export type Quote = {
  itemsKopecks: number;
  deliveryKopecks: number;
  minDays: number;
  maxDays: number;
};
