export type BoxedBook = {
  quantity: number;
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
};

export function bookBoxes<T extends BoxedBook>(items: T[]) {
  return items.flatMap((item) =>
    Array.from({ length: item.quantity }, () => ({
      item,
      dimensions: {
        weight: item.weightGrams,
        length: item.lengthCm,
        width: item.widthCm,
        height: item.heightCm,
      },
    })),
  );
}
