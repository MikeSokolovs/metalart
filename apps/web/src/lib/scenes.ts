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
 * face was painted dark, so nothing foreign shows under the photo. The rooms are
 * close-ups, so things beside the panel show its real size, 30 × 40 cm.
 */
export const SCENES: Record<'PORTRAIT' | 'LANDSCAPE', Scene[]> = {
  PORTRAIT: [
    { id: 'p-shelf', img: 'viz-p-shelf', w: 1200, h: 1607, quad: [[0.4678, 0.2587], [0.8749, 0.2523], [0.8295, 0.7635], [0.4411, 0.7315]] },
    { id: 'p-desk', img: 'viz-p-desk', w: 1200, h: 1607, quad: [[0.3187, 0.1479], [0.752, 0.1473], [0.751, 0.5678], [0.3206, 0.569]] },
    { id: 'p-group', img: 'viz-p-group', w: 1200, h: 1607, quad: [[0.315, 0.2572], [0.6864, 0.2564], [0.6879, 0.6576], [0.3167, 0.659]] },
    { id: 'p-bedside', img: 'viz-p-bedside', w: 1200, h: 1607, quad: [[0.3552, 0.1936], [0.6682, 0.1932], [0.6675, 0.4909], [0.3563, 0.4914]] },
    { id: 'p-led', img: 'viz-p-glow', w: 1200, h: 1607, led: true, quad: [[0.37, 0.2023], [0.6465, 0.2141], [0.6456, 0.5023], [0.3722, 0.508]] },
  ],
  LANDSCAPE: [
    { id: 'l-shelf', img: 'viz-l-shelf', w: 1600, h: 1195, quad: [[0.1759, 0.2969], [0.575, 0.2969], [0.5773, 0.7306], [0.1706, 0.7309]] },
    { id: 'l-desk', img: 'viz-l-desk', w: 1600, h: 1195, quad: [[0.3358, 0.1836], [0.6646, 0.1836], [0.6646, 0.5195], [0.3358, 0.5195]] },
    { id: 'l-group', img: 'viz-l-group', w: 1600, h: 1195, quad: [[0.3554, 0.2864], [0.6829, 0.2989], [0.6829, 0.6647], [0.356, 0.6985]] },
    { id: 'l-bedside', img: 'viz-l-bedside', w: 1600, h: 1195, quad: [[0.5111, 0.2351], [0.8598, 0.2345], [0.8593, 0.5982], [0.5115, 0.5982]] },
    { id: 'l-led', img: 'viz-l-glow', w: 1600, h: 1195, led: true, quad: [[0.4217, 0.1885], [0.7985, 0.1692], [0.7977, 0.6379], [0.4219, 0.62]] },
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
