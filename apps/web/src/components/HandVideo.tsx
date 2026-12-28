'use client';

import { useEffect, useRef, useState } from 'react';
import { grow, matrixFor, type Quad } from '../lib/scenes';
import type { Crop } from './Cropper';

export interface Clip {
  /** Files in /video, without extension: .mp4 and .json with the corners of every frame. */
  name: string;
  w: number;
  h: number;
  /** Corners of the panel in the poster, shares of the picture. */
  still: Quad;
}

interface Track {
  w: number;
  h: number;
  fps: number;
  /** Levels of the plain green of this clip: its green and its lowest of red and blue. */
  g0: number;
  l0: number;
  /** Eight numbers a frame: four corners, ten-thousandths of the picture. */
  quads: number[][];
}

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
  cancelVideoFrameCallback?: (id: number) => void;
};

/**
 * A filmed panel with a green face. Every frame the green is cut out and the
 * visitor's photo is laid under it in the same perspective; reflections stay
 * as light over the photo and fingers stay in front.
 */
export function HandVideo({ clip, photo, crop }: { clip: Clip; photo: string; crop: Crop }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<FrameVideo>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [k, setK] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(`/video/${clip.name}.json`)
      .then((r) => r.json())
      .then((t: Track) => alive && setTrack(t))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [clip.name]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setK(el.clientWidth / clip.w);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [clip.w]);

  useEffect(() => {
    const v = video.current;
    const c = canvas.current;
    const p = panel.current;
    if (!v || !c || !p || !track) return;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const W = c.width;
    const H = c.height;
    const { g0, l0 } = track;

    const draw = (time: number) => {
      const q = track.quads[Math.min(track.quads.length - 1, Math.round(time * track.fps))];
      if (!q) return;
      const quad = [0, 2, 4, 6].map((i) => [(q[i] / 10000) * clip.w, (q[i + 1] / 10000) * clip.h]) as Quad;
      // The photo is laid a little wider than the tracked face, so no green rim is left at a tilt.
      p.style.transform = matrixFor(PANEL_W, PANEL_H, grow(quad, SPARE));

      ctx.drawImage(v, 0, 0, W, H);
      // Only the box around the panel is keyed: greens elsewhere in the room stay.
      const xs = [q[0], q[2], q[4], q[6]];
      const ys = [q[1], q[3], q[5], q[7]];
      const x0 = Math.max(0, Math.floor((Math.min(...xs) / 10000) * W) - 16);
      const y0 = Math.max(0, Math.floor((Math.min(...ys) / 10000) * H) - 16);
      const x1 = Math.min(W, Math.ceil((Math.max(...xs) / 10000) * W) + 16);
      const y1 = Math.min(H, Math.ceil((Math.max(...ys) / 10000) * H) + 16);
      if (x1 <= x0 || y1 <= y0) return;
      const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0);
      const d = img.data;
      // Sides of the panel in canvas pixels: a point is on the face when it is inside all four.
      const px = [q[0], q[2], q[4], q[6]].map((v) => (v / 10000) * W);
      const py = [q[1], q[3], q[5], q[7]].map((v) => (v / 10000) * H);
      const ea: number[] = [];
      const eb: number[] = [];
      const ec: number[] = [];
      for (let j = 0; j < 4; j++) {
        const n = (j + 1) % 4;
        const dx = px[n] - px[j];
        const dy = py[n] - py[j];
        const len = Math.hypot(dx, dy) || 1;
        ea.push(-dy / len);
        eb.push(dx / len);
        ec.push((dy * px[j] - dx * py[j]) / len);
      }
      const bw = x1 - x0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          // Distance to the nearest side, positive inside.
          let inside = 1e9;
          for (let j = 0; j < 4; j++) {
            const v = ea[j] * x + eb[j] * y + ec[j];
            if (v < inside) inside = v;
          }
          const i = ((y - y0) * bw + (x - x0)) * 4;
          if (inside < -3) {
            // Past the face: a leftover green edge is shown as plain metal.
            const far = d[i] > d[i + 2] ? d[i] : d[i + 2];
            if (d[i + 1] > far) d[i + 1] = far;
            continue;
          }
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const m = r > b ? r : b;
          const green = g - m;
          // Skin is redder than green; the face of the panel never is, even under a white reflection.
          if (green <= -12) continue;
          let key = green >= 2 ? 1 : (green + 12) / 14;
          if (inside < -1) key *= (inside + 3) / 2;
          // What the gloss adds to the plain green: light where a window shows, shade where it is darker.
          const low = r < b ? r : b;
          const light = low > l0 ? (low - l0) / (235 - l0) : 0;
          const shade = g < g0 ? ((g0 - g) / g0) * 0.3 : 0;
          let over = light - shade;
          const white = over > 0 ? 255 : 0;
          if (over < 0) over = -over;
          if (over > 1) over = 1;
          if (key >= 1) {
            d[i] = white;
            d[i + 1] = white;
            d[i + 2] = white;
            d[i + 3] = over * 255;
          } else {
            // Rim of the panel or of a finger: keep the picture, without the green cast.
            if (g > m) d[i + 1] = m;
            d[i + 3] = (1 - key + key * over) * 255;
          }
        }
      }
      ctx.putImageData(img, x0, y0);
    };

    let id = 0;
    let raf = 0;
    if (v.requestVideoFrameCallback) {
      const tick = (_now: number, meta: { mediaTime: number }) => {
        draw(meta.mediaTime);
        id = v.requestVideoFrameCallback?.(tick) ?? 0;
      };
      id = v.requestVideoFrameCallback(tick);
    } else {
      const tick = () => {
        draw(v.currentTime);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    // Plays only while on screen.
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => undefined);
      else v.pause();
    });
    seen.observe(c);
    return () => {
      if (id) v.cancelVideoFrameCallback?.(id);
      cancelAnimationFrame(raf);
      seen.disconnect();
    };
  }, [track, clip.w, clip.h]);

  return (
    <div
      ref={box}
      className="vizStage"
      style={{ aspectRatio: `${clip.w} / ${clip.h}`, maxWidth: Math.round((MAX_HEIGHT * clip.w) / clip.h) }}
    >
      <div
        className="vizWorld"
        style={{ width: clip.w, height: clip.h, transform: `scale(${k})`, visibility: k && track ? 'visible' : 'hidden' }}
      >
        <div ref={panel} className="vizPanel bare" style={{ width: PANEL_W, height: PANEL_H }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            draggable={false}
            style={{
              width: PANEL_W / crop.w,
              height: PANEL_H / crop.h,
              left: (-crop.x * PANEL_W) / crop.w,
              top: (-crop.y * PANEL_H) / crop.h,
            }}
          />
        </div>
      </div>
      <canvas ref={canvas} className="vizCanvas" width={clip.w} height={clip.h} />
      <video ref={video} className="vizSource" src={`/video/${clip.name}.mp4`} muted loop playsInline preload="auto" />
    </div>
  );
}

/** The clip's first frame with the photo on the panel, for the row of previews. */
export function HandThumb({ clip, photo, crop }: { clip: Clip; photo: string; crop: Crop }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setK(el.clientWidth / clip.w);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [clip.w]);
  const quad = grow(clip.still.map(([x, y]) => [x * clip.w, y * clip.h]) as Quad, SPARE);
  return (
    <div ref={box} className="vizStage" style={{ aspectRatio: `${clip.w} / ${clip.h}` }}>
      <div
        className="vizWorld"
        style={{ width: clip.w, height: clip.h, transform: `scale(${k})`, visibility: k ? 'visible' : 'hidden' }}
      >
        <div className="vizPanel bare" style={{ width: PANEL_W, height: PANEL_H, transform: matrixFor(PANEL_W, PANEL_H, quad) }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            draggable={false}
            style={{
              width: PANEL_W / crop.w,
              height: PANEL_H / crop.h,
              left: (-crop.x * PANEL_W) / crop.w,
              top: (-crop.y * PANEL_H) / crop.h,
            }}
          />
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="vizCanvas" src={`/video/${clip.name}.webp`} alt="" />
    </div>
  );
}

/** How much wider than the tracked face the photo is laid. */
const SPARE = 0.012;
/** Box the photo is drawn in before it is tilted, px. */
const PANEL_W = 600;
const PANEL_H = 800;
const MAX_HEIGHT = 560;
