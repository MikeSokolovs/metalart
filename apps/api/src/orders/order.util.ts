import type { Order as OrderRow, OrderItem } from '@prisma/client';

export const orderCode = (number: number) => `MA-${1000 + number}`;

interface CropSource {
  photoWidth: number;
  photoHeight: number;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
}

/** Converts the fractional crop into a pixel rectangle that fits the image. */
export function cropPixels(o: CropSource) {
  const left = Math.min(Math.max(Math.round(o.cropX * o.photoWidth), 0), o.photoWidth - 1);
  const top = Math.min(Math.max(Math.round(o.cropY * o.photoHeight), 0), o.photoHeight - 1);
  const width = Math.max(1, Math.min(Math.round(o.cropW * o.photoWidth), o.photoWidth - left));
  const height = Math.max(1, Math.min(Math.round(o.cropH * o.photoHeight), o.photoHeight - top));
  return { left, top, width, height };
}

/** An order with its pictures after the first one. */
export type Order = OrderRow & { items: OrderItem[] };

/**
 * Every picture of an order in its order: the first from the order's own
 * columns, the rest from its items. fileId is what a file link is signed for.
 */
export function picturesOf(o: OrderRow & { items?: OrderItem[] }) {
  const items = o.items ?? [];
  const first = {
    fileId: o.id,
    position: 1,
    orientation: o.orientation,
    led: o.led,
    cropX: o.cropX,
    cropY: o.cropY,
    cropW: o.cropW,
    cropH: o.cropH,
    photoOriginalName: o.photoOriginalName,
    photoBytes: o.photoBytes,
    photoWidth: o.photoWidth,
    photoHeight: o.photoHeight,
    lowResolution: o.lowResolution,
    priceCents: o.priceCents - items.reduce((sum, i) => sum + i.priceCents, 0),
  };
  return [first, ...items.map((i) => ({ ...i, fileId: i.id }))];
}
