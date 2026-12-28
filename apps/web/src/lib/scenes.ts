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
 * Interiors where the visitor's photo is put on the panel. The corners were
 * measured on the pictures; a new picture needs its own four points.
 */
export const SCENES: Record<'PORTRAIT' | 'LANDSCAPE', Scene[]> = {
  PORTRAIT: [
    { id: 'p-wall', img: 'home-couple', w: 1122, h: 1402, quad: [[0.3343, 0.158], [0.785, 0.1224], [0.785, 0.738], [0.3343, 0.7096]] },
    { id: 'p-room', img: 'home-scale', w: 1086, h: 1448, quad: [[0.3935, 0.2545], [0.6538, 0.2776], [0.6549, 0.588], [0.3935, 0.5859]] },
    { id: 'p-led', img: 'hero', w: 1600, h: 1986, led: true, quad: [[0.3215, 0.1415], [0.7285, 0.175], [0.7285, 0.659], [0.3215, 0.675]] },
  ],
  LANDSCAPE: [
    { id: 'l-wall', img: 'home-wedding', w: 700, h: 560, quad: [[0.229, 0.184], [0.812, 0.115], [0.812, 0.801], [0.229, 0.754]] },
    { id: 'l-shelf', img: 'home-lake', w: 700, h: 560, quad: [[0.17, 0.185], [0.78, 0.112], [0.78, 0.82], [0.172, 0.775]] },
    { id: 'l-sun', img: 'home-beach', w: 700, h: 560, quad: [[0.131, 0.125], [0.759, 0.196], [0.759, 0.788], [0.131, 0.798]] },
    { id: 'l-dark', img: 'home-car', w: 700, h: 560, quad: [[0.224, 0.188], [0.842, 0.128], [0.842, 0.777], [0.224, 0.763]] },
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
