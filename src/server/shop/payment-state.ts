import 'server-only';
import { db } from '@/server/db';
import { paymentAmount } from '@/domain/shop-money';
import { safeConfirmationUrl, type ProviderPayment } from './yookassa';

export async function applyYooPayment(payment: ProviderPayment, expectedOrder?: string) {
  const id = payment.metadata?.order_id;
  if (!id || (expectedOrder && expectedOrder !== id)) return false;
  const order = await db().shopOrder.findUnique({
    where: { id },
    select: { paymentId: true, totalKopecks: true },
  });
  if (
    !order ||
    (order.paymentId && order.paymentId !== payment.id) ||
    payment.amount.currency !== 'RUB' ||
    payment.amount.value !== paymentAmount(order.totalKopecks)
  )
    return false;
  if (payment.status === 'succeeded' && !payment.paid) return false;
  if (payment.status === 'canceled' && payment.paid) return false;

  const status =
    payment.status === 'succeeded'
      ? 'PAID'
      : payment.status === 'canceled'
        ? 'CANCELED'
        : 'AWAITING_PAYMENT';
  await db().$transaction(async (tx) => {
    const updated = await tx.shopOrder.updateMany({
      where: {
        id,
        status: 'AWAITING_PAYMENT',
        OR: [{ paymentId: payment.id }, { paymentId: null }],
      },
      data: {
        paymentId: payment.id,
        status,
        paidAt: status === 'PAID' ? new Date() : null,
        confirmationUrl:
          status === 'AWAITING_PAYMENT'
            ? (safeConfirmationUrl(payment.confirmation?.confirmation_url) ?? undefined)
            : null,
      },
    });
    if (status === 'CANCELED' && updated.count) {
      const lines = await tx.shopOrderItem.findMany({ where: { orderId: id } });
      lines.sort((a, b) => a.bookId.localeCompare(b.bookId));
      for (const line of lines)
        await tx.shopBook.update({
          where: { id: line.bookId },
          data: { stock: { increment: line.quantity }, version: { increment: 1 } },
        });
    }
  });
  return true;
}
