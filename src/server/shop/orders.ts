import 'server-only';
import { db } from '@/server/db';

export function readBuyerOrder(id: string, sessionHash: string) {
  return db().shopOrder.findUnique({
    where: { id, sessionHash },
    select: {
      id: true,
      status: true,
      itemsKopecks: true,
      deliveryKopecks: true,
      totalKopecks: true,
      cityName: true,
      pickupAddress: true,
      shipment: { select: { trackingNumber: true } },
      items: { select: { bookId: true, title: true, quantity: true, priceKopecks: true } },
    },
  });
}

export function listAdminOrders() {
  return db().shopOrder.findMany({
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 100,
    select: {
      id: true,
      status: true,
      totalKopecks: true,
      createdAt: true,
      shipment: { select: { status: true, trackingNumber: true } },
    },
  });
}

export function readAdminOrder(id: string) {
  return db().shopOrder.findUnique({ where: { id }, include: { items: true, shipment: true } });
}
