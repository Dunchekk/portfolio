import 'server-only';
import { z } from 'zod';
import { paymentAmount } from '@/domain/shop-money';
import { paymentConfig } from './config';

const endpoint = 'https://api.yookassa.ru/v3/payments';

export function paymentPayload(id: string, totalKopecks: number, site: string) {
  return {
    amount: { value: paymentAmount(totalKopecks), currency: 'RUB' },
    capture: true,
    description: 'Книги · заказ ' + id,
    confirmation: { type: 'redirect', return_url: site + '/shop/orders/' + id },
    metadata: { order_id: id, storefront: 'portfolio' },
  };
}

export function safeConfirmationUrl(raw: string | null | undefined) {
  if (!raw) return null;
  const url = URL.parse(raw);
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const allowed = ['yookassa.ru', 'yoomoney.ru'].some(
    (host) => url.hostname === host || url.hostname.endsWith('.' + host),
  );
  return allowed ? url.href : null;
}

const paymentShape = z.object({
  id: z.uuid(),
  status: z.enum(['pending', 'waiting_for_capture', 'succeeded', 'canceled']),
  paid: z.boolean(),
  test: z.boolean(),
  amount: z.object({ value: z.string(), currency: z.string() }),
  metadata: z.object({ order_id: z.uuid(), storefront: z.literal('portfolio') }).optional(),
  confirmation: z.object({ confirmation_url: z.string().max(4000).optional() }).optional(),
});
export type ProviderPayment = z.infer<typeof paymentShape>;

export class YooKassaHttpError extends Error {
  constructor(public readonly status: number) {
    super('YooKassa HTTP ' + status);
  }
}

async function yooRequest(path: string, post?: { payload: unknown; key: string }) {
  const config = paymentConfig();
  if (!config) throw new Error('YooKassa is not configured');
  const auth = Buffer.from(config.shopId + ':' + config.key).toString('base64');
  const response = await fetch(endpoint + path, {
    method: post ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + auth,
      Accept: 'application/json',
      ...(post ? { 'Content-Type': 'application/json', 'Idempotence-Key': post.key } : {}),
    },
    body: post ? JSON.stringify(post.payload) : undefined,
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
    cache: 'no-store',
  });
  if (!response.ok) throw new YooKassaHttpError(response.status);
  const payment = paymentShape.parse(await response.json());
  if (payment.test !== config.test || (path && path !== '/' + payment.id))
    throw new Error('Unexpected YooKassa payment identity or environment');
  return payment;
}

export const fetchYooPayment = (id: string) => yooRequest('/' + encodeURIComponent(id));
export const createYooPayment = (id: string, payload: unknown) =>
  yooRequest('', { payload, key: id });
