export type Point = [number, number];
/** Corners of the panel face: top left, top right, bottom right, bottom left. */
export type Quad = [Point, Point, Point, Point];

export interface Scene {
  id: string;
  /** File in /img, without extension. */
  img: string;
  w: number;
  h: number;
  /** Panel corners as fractions of the picture. */
  quad: Quad;
  led?: boolean;
}

/**
 * Interiors where the visitor's photo is put on the panel. Each picture was
 * generated with a green panel; the corners were found from the green and the
 * face was painted dark, so nothing foreign shows under the photo.
 */
export const SCENES: Record<'PORTRAIT' | 'LANDSCAPE', Scene[]> = {
  PORTRAIT: [
    { id: 'p-chair', img: 'viz-p-chair', w: 1200, h: 1607, quad: [[0.4414, 0.289], [0.7124, 0.2706], [0.712, 0.5848], [0.4417, 0.5838]] },
    { id: 'p-dining', img: 'viz-p-dining', w: 1200, h: 1607, quad: [[0.4972, 0.246], [0.7902, 0.2167], [0.7902, 0.5984], [0.4972, 0.5888]] },
    { id: 'p-bed', img: 'viz-p-bed', w: 1200, h: 1607, quad: [[0.3181, 0.1737], [0.6825, 0.1737], [0.6825, 0.5421], [0.3181, 0.5421]] },
    { id: 'p-led', img: 'viz-p-led', w: 1200, h: 1607, led: true, quad: [[0.4877, 0.2037], [0.8614, 0.1631], [0.8625, 0.5733], [0.4877, 0.5647]] },
  ],
  LANDSCAPE: [
    { id: 'l-sofa', img: 'viz-l-sofa', w: 1600, h: 1195, quad: [[0.4254, 0.2116], [0.7488, 0.1955], [0.7488, 0.5272], [0.4254, 0.5238]] },
    { id: 'l-bed', img: 'viz-l-bed', w: 1600, h: 1195, quad: [[0.3442, 0.2337], [0.6475, 0.2081], [0.6475, 0.5743], [0.3442, 0.568]] },
    { id: 'l-console', img: 'viz-l-console', w: 1600, h: 1195, quad: [[0.4392, 0.2277], [0.7858, 0.2261], [0.7858, 0.5932], [0.4392, 0.5932]] },
    { id: 'l-led', img: 'viz-l-led', w: 1600, h: 1195, led: true, quad: [[0.255, 0.2185], [0.605, 0.2439], [0.605, 0.5905], [0.255, 0.5999]] },
  ],
};

/** Pushes the corners out from the centre, so the photo covers the edge of what is under it. */
export function grow(q: Quad, by: number): Quad {
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
  const cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
  return q.map(([x, y]) => [cx + (x - cx) * (1 + by), cy + (y - cy) * (1 + by)]) as Quad;
}

/**
 * CSS matrix3d that puts a w × h box (origin at its top left) onto four points.
 * The same call serves one picture or every frame of a video.
 */
export function matrixFor(w: number, h: number, q: Quad): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const k = (dx1 * sy - sx * dy1) / den;
  // Unit square to the points, then the box to the unit square.
  const a = (x1 - x0 + g * x1) / w;
  const b = (x3 - x0 + k * x3) / h;
  const d = (y1 - y0 + g * y1) / w;
  const e = (y3 - y0 + k * y3) / h;
  return `matrix3d(${a},${d},0,${g / w},${b},${e},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}
