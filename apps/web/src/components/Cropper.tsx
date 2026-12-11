'use client';

import { useEffect, useRef } from 'react';

export interface View {
  /** centre of the visible area, as fractions of the photo */
  cx: number;
  cy: number;
  zoom: number;
}

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MAX_ZOOM = 4;

/** The visible rectangle, as fractions of the photo, for a frame of `aspect` (w/h). */
export function cropFor(view: View, natural: { w: number; h: number }, aspect: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom));
  const w = Math.min(1, (natural.h * aspect) / natural.w) / zoom;
  const h = Math.min(1, natural.w / aspect / natural.h) / zoom;
  const x = Math.min(1 - w, Math.max(0, view.cx - w / 2));
  const y = Math.min(1 - h, Math.max(0, view.cy - h / 2));
  return { x, y, w, h };
}

/**
 * Pan and zoom a photo inside a fixed frame: drag, mouse wheel, pinch.
 * Everything is kept in photo fractions, so it is independent of screen size.
 */
export function Cropper({
  src,
  natural,
  aspect,
  view,
  onChange,
}: {
  src: string;
  natural: { w: number; h: number };
  aspect: number;
  view: View;
  onChange: (v: View) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; zoom: number } | null>(null);
  const latest = useRef({ view, natural, aspect, onChange });
  latest.current = { view, natural, aspect, onChange };

  const crop = cropFor(view, natural, aspect);

  const update = (next: View) => {
    const { natural: n, aspect: a, onChange: emit } = latest.current;
    const zoom = Math.min(MAX_ZOOM, Math.max(1, next.zoom));
    const c = cropFor({ ...next, zoom }, n, a);
    emit({ cx: c.x + c.w / 2, cy: c.y + c.h / 2, zoom });
  };

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = latest.current.view;
      update({ ...v, zoom: v.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  return (
    <div
      ref={frameRef}
      className="cropFrame"
      style={{ aspectRatio: String(aspect) }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) {
          pinchStart.current = { dist: distance(), zoom: view.zoom };
        }
      }}
      onPointerMove={(e) => {
        const prev = pointers.current.get(e.pointerId);
        if (!prev) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const v = latest.current.view;
        if (pointers.current.size >= 2 && pinchStart.current) {
          update({
            ...v,
            zoom: pinchStart.current.zoom * (distance() / pinchStart.current.dist),
          });
          return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const c = cropFor(v, latest.current.natural, latest.current.aspect);
        update({
          ...v,
          cx: v.cx - ((e.clientX - prev.x) / rect.width) * c.w,
          cy: v.cy - ((e.clientY - prev.y) / rect.height) * c.h,
        });
      }}
      onPointerUp={(e) => {
        pointers.current.delete(e.pointerId);
        pinchStart.current = null;
      }}
      onPointerCancel={(e) => {
        pointers.current.delete(e.pointerId);
        pinchStart.current = null;
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        style={{
          width: `${100 / crop.w}%`,
          height: `${100 / crop.h}%`,
          left: `${(-crop.x / crop.w) * 100}%`,
          top: `${(-crop.y / crop.h) * 100}%`,
        }}
      />
      <div className="cropGrid" aria-hidden />
    </div>
  );
}
