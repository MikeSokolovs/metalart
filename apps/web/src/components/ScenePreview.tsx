'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
const MAIN = 'photo';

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

/**
 * Gallery of the chosen photo: the picture itself, where it is moved and scaled,
 * then the same picture in hands and in interiors.
 */
export function ScenePreview({
  src,
  crop,
  orientation,
  led,
  main,
  mainHint,
  mainLabel,
  hint,
  ledNote,
  videoLabel,
  prevLabel,
  nextLabel,
}: {
  src: string;
  crop: Crop | null;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  led: boolean;
  /** First slide: the picture with its crop controls. */
  main: ReactNode;
  mainHint: string;
  mainLabel: string;
  hint: string;
  ledNote: string;
  videoLabel: string;
  prevLabel: string;
  nextLabel: string;
}) {
  const photo = useLightCopy(src);
  const scenes = useMemo(() => {
    const all = SCENES[orientation];
    // With the light option chosen, the lit interior comes first.
    return led ? [...all.filter((s) => s.led), ...all.filter((s) => !s.led)] : all;
  }, [orientation, led]);
  const clip = CLIPS[orientation];
  const ready = !!photo && !!crop;
  const ids = useMemo(
    () => (ready ? [...(clip ? [VIDEO] : []), MAIN, ...scenes.map((s) => s.id)] : [MAIN]),
    [ready, clip, scenes],
  );
  const [picked, setPicked] = useState<string | null>(null);
  // Until a slide is picked the first one shows: the clip where there is one.
  // A slide of the other format does not exist after the format is changed.
  const at = picked && ids.includes(picked) ? picked : ids[0];
  const scene = scenes.find((s) => s.id === at);

  useEffect(() => {
    if (ready) logOnce('viz_shown');
  }, [ready]);

  const go = (id: string) => {
    setPicked(id);
    logEvent('viz_pick', { scene: id });
  };
  const step = (by: number) => go(ids[(ids.indexOf(at) + by + ids.length) % ids.length]);

  return (
    <div className="viz">
      <div className="vizSlide">
        {/* The crop slide stays mounted, so the picture keeps its place while others are viewed. */}
        <div hidden={at !== MAIN}>{main}</div>
        {ready && at === VIDEO && clip && <HandVideo key={clip.name} clip={clip} photo={photo} crop={crop} />}
        {ready && scene && <Stage key={scene.id} scene={scene} photo={photo} crop={crop} large />}
        {ids.length > 1 && (
          <>
            <button type="button" className="vizNav prev" aria-label={prevLabel} onClick={() => step(-1)} />
            <button type="button" className="vizNav next" aria-label={nextLabel} onClick={() => step(1)} />
          </>
        )}
      </div>
      {ready && (
        <div className="vizThumbs" style={{ gridTemplateColumns: `repeat(${ids.length}, minmax(0, 1fr))` }}>
          {clip && (
            <button
              type="button"
              className={`vizThumb play ${at === VIDEO ? 'active' : ''}`}
              aria-pressed={at === VIDEO}
              aria-label={videoLabel}
              onClick={() => go(VIDEO)}
            >
              <HandThumb clip={clip} photo={photo} crop={crop} />
            </button>
          )}
          <button
            type="button"
            className={`vizThumb ${at === MAIN ? 'active' : ''}`}
            aria-pressed={at === MAIN}
            aria-label={mainLabel}
            onClick={() => go(MAIN)}
          >
            <span className="vizFlat" style={{ aspectRatio: orientation === 'PORTRAIT' ? '3 / 4' : '4 / 3' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo}
                alt=""
                draggable={false}
                style={{
                  width: `${100 / crop.w}%`,
                  height: `${100 / crop.h}%`,
                  left: `${(-crop.x / crop.w) * 100}%`,
                  top: `${(-crop.y / crop.h) * 100}%`,
                }}
              />
            </span>
          </button>
          {scenes.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`vizThumb ${s.id === at ? 'active' : ''}`}
              aria-pressed={s.id === at}
              onClick={() => go(s.id)}
            >
              <Stage scene={s} photo={photo} crop={crop} />
            </button>
          ))}
        </div>
      )}
      <p className="tip">{at === MAIN ? mainHint : scene?.led && !led ? ledNote : hint}</p>
    </div>
  );
}
