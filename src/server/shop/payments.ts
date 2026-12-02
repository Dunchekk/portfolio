import 'server-only';
import { db } from '@/server/db';
import { applyYooPayment } from './payment-state';
import { createYooPayment, fetchYooPayment, safeConfirmationUrl } from './yookassa';

const retryWindow = 20 * 3600000; // YooKassa retains idempotence keys for 24h.

async function pendingPayment(order: { id: string; paymentId: string | null }) {
  if (!order.paymentId) return;
  const checked = await db().shopOrder.updateMany({
    where: {
      id: order.id,
      status: 'AWAITING_PAYMENT',
      OR: [{ paymentCheckedAt: null }, { paymentCheckedAt: { lt: new Date(Date.now() - 10000) } }],
    },
    data: { paymentCheckedAt: new Date() },
  });
  if (checked.count) {
    const payment = await fetchYooPayment(order.paymentId);
    if (!(await applyYooPayment(payment, order.id))) throw new Error('Unexpected payment data');
  }
}

export async function refreshOrderPayment(id: string) {
  const order = await db().shopOrder.findUnique({
    where: { id, status: 'AWAITING_PAYMENT' },
    select: { id: true, paymentId: true },
  });
  if (order) await pendingPayment(order);
}

export async function resumeOrderPayment(id: string) {
  const order = await db().shopOrder.findUnique({ where: { id, status: 'AWAITING_PAYMENT' } });
  if (!order) return null;

  if (order.paymentId) {
    await pendingPayment(order);
  } else {
    if (order.paymentAttemptedAt && order.paymentAttemptedAt.getTime() + retryWindow < Date.now())
      throw new Error('Payment recovery window has elapsed');
    await db().shopOrder.updateMany({
      where: { id, status: 'AWAITING_PAYMENT', paymentAttemptedAt: null },
      data: { paymentAttemptedAt: new Date() },
    });
    const payment = await createYooPayment(id, order.paymentPayload);
    if (!(await applyYooPayment(payment, id))) throw new Error('Unexpected payment data');
  }

  const current = await db().shopOrder.findUnique({
    where: { id, status: 'AWAITING_PAYMENT' },
    select: { confirmationUrl: true },
  });
  return safeConfirmationUrl(current?.confirmationUrl);
}
