import 'server-only';
import { randomUUID } from 'node:crypto';
import { db } from '@/server/db';
import { quoteBasket, ShopInputError } from './quote';
import type { CheckoutInput } from '@/domain/shop-checkout';
import { paymentConfig } from './config';
import { paymentPayload } from './yookassa';

export async function reserveOrder(sessionHash: string, input: CheckoutInput) {
  const key = { sessionHash, checkoutKey: input.checkoutKey };
  const where = { sessionHash_checkoutKey: key };
  const existing = await db().shopOrder.findUnique({ where, select: { id: true } });
  if (existing) return existing.id;

  const config = paymentConfig();
  if (!config) throw new Error('YooKassa is not configured');
  const quote = await quoteBasket(input.basket, input.city, input.pickup);
  if (quote.itemsKopecks !== input.itemsKopecks || quote.deliveryKopecks !== input.deliveryKopecks)
    throw new ShopInputError('Стоимость изменилась. Пересчитайте доставку перед оплатой.');

  const id = randomUUID();
  const totalKopecks = quote.itemsKopecks + quote.deliveryKopecks;
  try {
    await db().$transaction(async (tx) => {
      for (const line of quote.lines) {
        const claimed = await tx.shopBook.updateMany({
          where: {
            id: line.id,
            published: true,
            version: line.version,
            stock: { gte: line.quantity },
          },
          data: { stock: { decrement: line.quantity }, version: { increment: 1 } },
        });
        if (!claimed.count)
          throw new ShopInputError('Наличие или данные книги изменились. Пересчитайте заказ.');
      }
      await tx.shopOrder.create({
        data: {
          id,
          ...key,
          customerName: input.customerName,
          email: input.email,
          phone: input.phone,
          cityCode: input.city,
          cityName: quote.point.cityName,
          pickupCode: quote.point.code,
          pickupAddress: quote.point.address,
          cdekTariffCode: quote.cdekTariffCode,
          originCode: quote.originCode,
          itemsKopecks: quote.itemsKopecks,
          deliveryKopecks: quote.deliveryKopecks,
          totalKopecks,
          paymentPayload: paymentPayload(id, totalKopecks, config.site),
          items: {
            create: quote.lines.map(
              ({
                id: bookId,
                title,
                quantity,
                priceKopecks,
                weightGrams,
                lengthCm,
                widthCm,
                heightCm,
              }) => ({
                bookId,
                title,
                quantity,
                priceKopecks,
                weightGrams,
                lengthCm,
                widthCm,
                heightCm,
              }),
            ),
          },
        },
      });
    });
    return id;
  } catch (error) {
    const committed = await db().shopOrder.findUnique({ where, select: { id: true } });
    if (committed) return committed.id;
    throw error;
  }
}
