import 'server-only';
import { cdekConfig, paymentConfig } from './config';

export function checkoutEnabled() {
  if (process.env.SHOP_CHECKOUT_ENABLED !== 'true') return false;
  const cdek = cdekConfig();
  const payment = paymentConfig();
  return Boolean(
    cdek &&
    payment &&
    cdek.live !== payment.test &&
    (payment.test || process.env.COOKIE_SECURE !== 'false'),
  );
}
