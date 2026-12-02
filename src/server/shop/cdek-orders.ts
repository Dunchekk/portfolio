import 'server-only';
import { z } from 'zod';
import type { ShopOrder, ShopOrderItem } from '@/generated/prisma/client';
import { bookBoxes } from './boxes';
import { cdekJson } from './cdek-http';
import { cdekConfig } from './config';

const entityShape = z.object({
  uuid: z.uuid(),
  number: z.string().nullish(),
  cdek_number: z.union([z.number().int().positive(), z.string().regex(/^\d{1,24}$/)]).nullish(),
  statuses: z.array(z.object({ code: z.string().max(80), date_time: z.string() })).nullish(),
});
const carrierResponse = z.object({
  entity: entityShape.nullish(),
  requests: z.array(z.object({ state: z.string() })).default([]),
});

export function shipmentReference(orderId: string) {
  return 'pf-' + orderId.replaceAll('-', '');
}

export async function registerCdekOrder(order: ShopOrder & { items: ShopOrderItem[] }) {
  const config = cdekConfig();
  if (!config) throw new Error('CDEK is not configured');
  const body = {
    type: 1,
    number: shipmentReference(order.id),
    tariff_code: order.cdekTariffCode,
    shipment_point: order.originCode,
    delivery_point: order.pickupCode,
    delivery_recipient_cost: { value: 0 },
    seller: config.seller,
    recipient: { name: order.customerName, email: order.email, phones: [{ number: order.phone }] },
    packages: bookBoxes(order.items).map(({ item, dimensions }, index) => ({
      number: String(index + 1),
      ...dimensions,
      items: [
        {
          name: item.title,
          ware_key: item.bookId,
          payment: { value: 0 },
          weight: dimensions.weight,
          amount: 1,
          cost: item.priceKopecks / 100,
        },
      ],
    })),
  };
  return carrierResponse.parse(await cdekJson('/orders', body));
}

export async function lookupCdekOrder(orderId: string, providerId: string | null) {
  const path = providerId
    ? '/orders/' + encodeURIComponent(providerId)
    : '/orders?' + new URLSearchParams({ im_number: shipmentReference(orderId) });
  const { entity } = carrierResponse.parse(await cdekJson(path));
  if (!entity) return null;
  if (providerId ? entity.uuid !== providerId : entity.number !== shipmentReference(orderId))
    throw new Error('Unexpected CDEK order reference');
  const status = entity.statuses
    ?.slice()
    .sort((a, b) => Date.parse(b.date_time) - Date.parse(a.date_time))[0]?.code;
  return {
    providerId: entity.uuid,
    trackingNumber: entity.cdek_number ? String(entity.cdek_number) : null,
    carrierStatus: status ?? null,
  };
}
