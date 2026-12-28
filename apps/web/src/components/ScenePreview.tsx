'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { logEvent, logOnce } from '../lib/log';
import { grow, matrixFor, SCENES, type Scene } from '../lib/scenes';
import type { Crop } from './Cropper';

/** Longest side of the copy used in the interiors: the full photo is too heavy to tilt. */
const PREVIEW_SIDE = 1400;
/** Tallest the large interior may be on the page, px. */
const MAX_HEIGHT = 560;

/** A light copy of the photo, made once per photo in the visitor's browser. */
function useLightCopy(src: string) {
  const [copy, setCopy] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let made: string | null = null;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, PREVIEW_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * k);
      canvas.height = Math.round(img.naturalHeight * k);
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob || !alive) return;
          made = URL.createObjectURL(blob);
          setCopy(made);
        },
        'image/jpeg',
        0.86,
      );
    };
    img.src = src;
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      setCopy(null);
    };
  }, [src]);
  return copy;
}

/** One interior with the photo laid on its panel in perspective. */
function Stage({
  scene,
  photo,
  crop,
  moving,
}: {
  scene: Scene;
  photo: string;
  crop: Crop;
  moving?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setK(el.clientWidth / scene.w);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [scene.w]);

  // The panel is drawn in the picture's own pixels and scaled with it.
  const quad = useMemo(
    () => grow(scene.quad, 0.003).map(([x, y]) => [x * scene.w, y * scene.h]) as Scene['quad'],
    [scene],
  );
  const pw = Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]);
  const ph = Math.hypot(quad[3][0] - quad[0][0], quad[3][1] - quad[0][1]);
  const cx = ((quad[0][0] + quad[2][0]) / 2 / scene.w) * 100;
  const cy = ((quad[0][1] + quad[2][1]) / 2 / scene.h) * 100;
  // The camera comes close enough for the panel to take about 60% of the width.
  const zoomTo = Math.min(2, Math.max(1.15, 0.6 / (pw / scene.w)));

  return (
    <div
      ref={box}
      className="vizStage"
      style={{
        aspectRatio: `${scene.w} / ${scene.h}`,
        // A tall room is limited by height, so it is narrowed, never cut.
        maxWidth: moving ? Math.round((MAX_HEIGHT * scene.w) / scene.h) : undefined,
      }}
    >
      <div
        className={`vizWorld ${moving ? 'moving' : ''}`}
        style={{
          width: scene.w,
          height: scene.h,
          transform: `scale(${k})`,
          visibility: k ? 'visible' : 'hidden',
          ['--viz-origin' as string]: `${cx}% ${cy}%`,
          ['--viz-from' as string]: 1 + (zoomTo - 1) * 0.4,
          ['--viz-to' as string]: zoomTo,
        }}
      >
        <div className="vizCam">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="vizRoom" src={`/img/${scene.img}.webp`} alt="" width={scene.w} height={scene.h} />
          <div className={`vizPanel ${scene.led ? 'evening' : ''}`} style={{ width: pw, height: ph, transform: matrixFor(pw, ph, quad) }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt=""
              draggable={false}
              style={{
                width: pw / crop.w,
                height: ph / crop.h,
                left: (-crop.x * pw) / crop.w,
                top: (-crop.y * ph) / crop.h,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The visitor's own photo shown in interiors, right after it is chosen. */
export function ScenePreview({
  src,
  crop,
  orientation,
  led,
  title,
  hint,
  ledNote,
}: {
  src: string;
  crop: Crop;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  led: boolean;
  title: string;
  hint: string;
  ledNote: string;
}) {
  const photo = useLightCopy(src);
  const scenes = useMemo(() => {
    const all = SCENES[orientation];
    // With the light option chosen, the lit interior comes first.
    return led ? [...all.filter((s) => s.led), ...all.filter((s) => !s.led)] : all;
  }, [orientation, led]);
  const [picked, setPicked] = useState<string | null>(null);
  const current = scenes.find((s) => s.id === picked) ?? scenes[0];

  useEffect(() => {
    if (photo) logOnce('viz_shown');
  }, [photo]);

  if (!photo) return null;
  return (
    <div className="viz">
      <h4 className="vizTitle">{title}</h4>
      <Stage key={current.id} scene={current} photo={photo} crop={crop} moving />
      <div className="vizThumbs">
        {scenes.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`vizThumb ${s.id === current.id ? 'active' : ''}`}
            aria-pressed={s.id === current.id}
            onClick={() => {
              setPicked(s.id);
              logEvent('viz_pick', { scene: s.id });
            }}
          >
            <Stage scene={s} photo={photo} crop={crop} />
          </button>
        ))}
      </div>
      <p className="tip">{current.led && !led ? ledNote : hint}</p>
    </div>
  );
}
