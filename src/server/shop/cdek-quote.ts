import 'server-only';
import { z } from 'zod';
import { MAX_DELIVERY_PRICE } from '@/domain/shop-money';
import type { bookBoxes } from './boxes';
import { cdekJson } from './cdek-http';
import { cdekConfig } from './config';

const tariffResponse = z
  .object({
    total_sum: z
      .number()
      .min(0)
      .max(MAX_DELIVERY_PRICE / 100),
    period_min: z.number().int().min(0).max(365),
    period_max: z.number().int().min(0).max(365),
    currency: z.literal('RUB'),
    errors: z.array(z.unknown()).max(0).optional(),
  })
  .refine((data) => data.period_max >= data.period_min);

export async function cdekQuote(
  city: number,
  packages: ReturnType<typeof bookBoxes>[number]['dimensions'][],
) {
  const config = cdekConfig();
  if (!config) throw new Error('CDEK is not configured');
  const data = tariffResponse.parse(
    await cdekJson('/calculator/tariff', {
      type: 1,
      currency: 1,
      lang: 'rus',
      tariff_code: config.tariff,
      from_location: { code: config.fromCity },
      to_location: { code: city },
      packages,
    }),
  );
  return {
    deliveryKopecks: Math.round(data.total_sum * 100),
    minDays: data.period_min,
    maxDays: data.period_max,
    cdekTariffCode: config.tariff,
    originCode: config.origin,
  };
}
