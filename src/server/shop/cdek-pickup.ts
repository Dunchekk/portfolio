import 'server-only';
import { z } from 'zod';
import { cityCode, pickupCode } from '@/domain/shop-checkout';
import { cdekJson } from './cdek-http';
import type { bookBoxes } from './boxes';

const cityRow = z.object({
  code: cityCode,
  full_name: z.string().trim().min(1).max(200),
  country_code: z.literal('RU'),
});
const pointRow = z.object({
  code: pickupCode,
  type: z.literal('PVZ'),
  is_handout: z.literal(true),
  weight_min: z.number().nonnegative().nullish(),
  weight_max: z.number().nonnegative().nullish(),
  length_max: z.number().nonnegative().nullish(),
  width_max: z.number().nonnegative().nullish(),
  height_max: z.number().nonnegative().nullish(),
  location: z.object({
    city_code: cityCode,
    country_code: z.literal('RU'),
    city: z.string().trim().min(1).max(200),
    address: z.string().trim().min(1).max(500),
  }),
});

export async function cdekCities(query: string) {
  const params = new URLSearchParams({ name: query, country_code: 'RU' });
  const rows = z.array(z.unknown()).parse(await cdekJson('/location/suggest/cities?' + params));
  const result = new Map<number, string>();
  for (const row of rows) {
    const { data } = cityRow.safeParse(row);
    if (data) result.set(data.code, data.full_name);
    if (result.size === 20) break;
  }
  return Array.from(result, ([code, name]) => ({ code, name }));
}

type Dimensions = ReturnType<typeof bookBoxes>[number]['dimensions'];

export async function cdekPickupPoints(city: number, boxes: Dimensions[]) {
  const largest = (key: keyof Dimensions) => Math.max(...boxes.map((box) => box[key]));
  const params = new URLSearchParams({
    city_code: String(city),
    type: 'PVZ',
    country_code: 'RU',
    weight_max: String(Math.ceil(largest('weight') / 1000)),
    length: String(largest('length')),
    width: String(largest('width')),
    height: String(largest('height')),
    lang: 'rus',
    is_handout: '1',
  });
  const rows = z.array(z.unknown()).parse(await cdekJson('/deliverypoints?' + params));
  return rows
    .flatMap((row) => {
      const { data } = pointRow.safeParse(row);
      if (
        !data ||
        data.location.city_code !== city ||
        boxes.some(
          ({ weight, length, width, height }) =>
            (data.weight_min && weight <= data.weight_min * 1000) ||
            (data.weight_max && weight > data.weight_max * 1000) ||
            (data.length_max && length > data.length_max) ||
            (data.width_max && width > data.width_max) ||
            (data.height_max && height > data.height_max),
        )
      )
        return [];
      return [{ code: data.code, cityName: data.location.city, address: data.location.address }];
    })
    .sort((a, b) => a.address.localeCompare(b.address, 'ru'));
}
