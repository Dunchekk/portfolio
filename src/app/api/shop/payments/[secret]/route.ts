import { timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { paymentConfig } from '@/server/shop/config';
import { applyYooPayment } from '@/server/shop/payment-state';
import { takeShopBudget } from '@/server/shop/rate';
import { fetchYooPayment, YooKassaHttpError } from '@/server/shop/yookassa';

export const runtime = 'nodejs';

const eventShape = z.object({
  type: z.literal('notification'),
  event: z.enum(['payment.succeeded', 'payment.canceled']),
  object: z.object({ id: z.uuid() }),
});

async function readEvent(request: Request) {
  if (!request.body) return null;
  const max = 32768;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let body = '';
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    return eventShape.safeParse(JSON.parse(body + decoder.decode())).data;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request, context: { params: Promise<{ secret: string }> }) {
  const config = paymentConfig();
  const { secret } = await context.params;
  if (
    !config ||
    !/^[a-f0-9]{64}$/.test(secret) ||
    !timingSafeEqual(Buffer.from(secret, 'hex'), Buffer.from(config.webhookSecret, 'hex'))
  )
    return new Response(null, { status: 404 });

  const event = await readEvent(request);
  if (!event) return new Response(null, { status: 200 });
  try {
    if (!(await takeShopBudget('webhook', 300)))
      return new Response(null, { status: 503, headers: { 'Retry-After': '60' } });
    const verified = await fetchYooPayment(event.object.id);
    await applyYooPayment(verified);
    return new Response(null, { status: 200 });
  } catch (error) {
    if (error instanceof YooKassaHttpError && error.status === 404)
      return new Response(null, { status: 200 });
    // Do not log provider bodies, buyer data, credentials or the webhook URL.
    console.error('Shop payment webhook failed');
    return new Response(null, { status: 503 });
  }
}
