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
