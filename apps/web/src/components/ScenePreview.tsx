'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { logEvent, logOnce } from '../lib/log';
import { grow, matrixFor, SCENES, type Scene } from '../lib/scenes';
import type { Crop } from './Cropper';
import { HandThumb, HandVideo, type Clip } from './HandVideo';

/** Filmed panels the photo is put on, by format. */
const CLIPS: Partial<Record<'PORTRAIT' | 'LANDSCAPE', Clip>> = {
  PORTRAIT: {
    name: 'viz-hand-p',
    w: 600,
    h: 800,
    still: [
      [0.1263, 0.1023],
      [0.8846, 0.0945],
      [0.8897, 0.9083],
      [0.1151, 0.9083],
    ],
  },
};
const VIDEO = 'video';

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
  large,
}: {
  scene: Scene;
  photo: string;
  crop: Crop;
  large?: boolean;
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

  return (
    <div
      ref={box}
      className="vizStage"
      style={{
        aspectRatio: `${scene.w} / ${scene.h}`,
        // A tall room is limited by height, so it is narrowed, never cut.
        maxWidth: large ? Math.round((MAX_HEIGHT * scene.w) / scene.h) : undefined,
      }}
    >
      <div
        className="vizWorld"
        style={{
          width: scene.w,
          height: scene.h,
          transform: `scale(${k})`,
          visibility: k ? 'visible' : 'hidden',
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
  videoLabel,
}: {
  src: string;
  crop: Crop;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  led: boolean;
  title: string;
  hint: string;
  ledNote: string;
  videoLabel: string;
}) {
  const photo = useLightCopy(src);
  const scenes = useMemo(() => {
    const all = SCENES[orientation];
    // With the light option chosen, the lit interior comes first.
    return led ? [...all.filter((s) => s.led), ...all.filter((s) => !s.led)] : all;
  }, [orientation, led]);
  const [picked, setPicked] = useState<string | null>(null);
  const clip = CLIPS[orientation];
  // The clip opens first where there is one; a picked room replaces it.
  const showClip = !!clip && (picked === null || picked === VIDEO);
  const current = scenes.find((s) => s.id === picked) ?? scenes[0];

  useEffect(() => {
    if (photo) logOnce('viz_shown');
  }, [photo]);

  if (!photo) return null;
  return (
    <div className="viz">
      <h4 className="vizTitle">{title}</h4>
      {showClip && clip ? (
        <HandVideo key={clip.name} clip={clip} photo={photo} crop={crop} />
      ) : (
        <Stage key={current.id} scene={current} photo={photo} crop={crop} large />
      )}
      <div className={`vizThumbs ${clip ? 'five' : ''}`}>
        {clip && (
          <button
            type="button"
            className={`vizThumb play ${showClip ? 'active' : ''}`}
            aria-pressed={showClip}
            aria-label={videoLabel}
            onClick={() => {
              setPicked(VIDEO);
              logEvent('viz_pick', { scene: VIDEO });
            }}
          >
            <HandThumb clip={clip} photo={photo} crop={crop} />
          </button>
        )}
        {scenes.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`vizThumb ${!showClip && s.id === current.id ? 'active' : ''}`}
            aria-pressed={!showClip && s.id === current.id}
            onClick={() => {
              setPicked(s.id);
              logEvent('viz_pick', { scene: s.id });
            }}
          >
            <Stage scene={s} photo={photo} crop={crop} />
          </button>
        ))}
      </div>
      <p className="tip">{!showClip && current.led && !led ? ledNote : hint}</p>
    </div>
  );
}
