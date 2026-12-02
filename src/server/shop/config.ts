import 'server-only';
import { z } from 'zod';
import { pickupCode } from '@/domain/shop-checkout';

const secret = z.string().min(1).max(512);
const integer = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number)
  .pipe(z.number().int().positive());
const cdekEnv = z.object({
  SHOP_CDEK_ENV: z.enum(['test', 'live']),
  SHOP_CDEK_CLIENT_ID: secret,
  SHOP_CDEK_CLIENT_SECRET: secret,
  SHOP_CDEK_FROM_CITY: integer,
  SHOP_CDEK_TARIFF: integer,
  SHOP_CDEK_ORIGIN: pickupCode,
  SHOP_CDEK_SELLER_NAME: z.string().trim().min(1).max(100),
  SHOP_CDEK_SELLER_INN: z.string().regex(/^(?:\d{10}|\d{12})$/),
  SHOP_CDEK_SELLER_PHONE: z.string().regex(/^\+7\d{10}$/),
  SHOP_CDEK_SELLER_OWNERSHIP: integer,
});

export function cdekConfig() {
  const parsed = cdekEnv.safeParse(process.env);
  if (!parsed.success) return null;
  const e = parsed.data;
  return {
    live: e.SHOP_CDEK_ENV === 'live',
    api: e.SHOP_CDEK_ENV === 'live' ? 'https://api.cdek.ru/v2' : 'https://api.edu.cdek.ru/v2',
    clientId: e.SHOP_CDEK_CLIENT_ID,
    secret: e.SHOP_CDEK_CLIENT_SECRET,
    fromCity: e.SHOP_CDEK_FROM_CITY,
    tariff: e.SHOP_CDEK_TARIFF,
    origin: e.SHOP_CDEK_ORIGIN,
    seller: {
      name: e.SHOP_CDEK_SELLER_NAME,
      inn: e.SHOP_CDEK_SELLER_INN,
      phone: e.SHOP_CDEK_SELLER_PHONE,
      ownership_form: e.SHOP_CDEK_SELLER_OWNERSHIP,
    },
  };
}

const paymentEnv = z.object({
  SHOP_YOOKASSA_ID: z.string().regex(/^\d{1,20}$/),
  SHOP_YOOKASSA_KEY: secret,
  SHOP_YOOKASSA_TEST: z.enum(['true', 'false']),
  SHOP_YOOKASSA_WEBHOOK_SECRET: z.string().regex(/^[a-f0-9]{64}$/),
  SITE_URL: z.url(),
});

export function paymentConfig() {
  const parsed = paymentEnv.safeParse(process.env);
  if (!parsed.success) return null;
  const e = parsed.data;
  const site = new URL(e.SITE_URL);
  const test = e.SHOP_YOOKASSA_TEST === 'true';
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
  const protocolAllowed =
    site.protocol === 'https:' || (test && loopback && site.protocol === 'http:');
  if (!protocolAllowed || site.username || site.password) return null;
  return {
    shopId: e.SHOP_YOOKASSA_ID,
    key: e.SHOP_YOOKASSA_KEY,
    webhookSecret: e.SHOP_YOOKASSA_WEBHOOK_SECRET,
    test,
    site: site.origin,
  };
}
