'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';

/**
 * Short silent loop of real prints on the first screen.
 * A still of its first frame is what the page loads with; the video itself is
 * fetched only after the page is ready, so it never slows the first view.
 * People who asked for less motion or less traffic keep the still and can
 * start the video themselves.
 */
export function HeroVideo({ alt }: { alt: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string>();
  const [wanted, setWanted] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = () => setWanted(true);
    if (document.readyState === 'complete') {
      start();
      return;
    }
    window.addEventListener('load', start, { once: true });
    return () => window.removeEventListener('load', start);
  }, []);

  useEffect(() => {
    if (wanted) {
      setSrc((s) => s ?? (window.innerWidth <= 900 ? '/video/hero-576.mp4' : '/video/hero.mp4'));
    }
  }, [wanted]);

  // Plays only while it is on screen.
  useEffect(() => {
    const video = ref.current;
    if (!video || !src) return;
    if (!wanted) {
      video.pause();
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        video.pause();
        return;
      }
      video.play().catch((e: unknown) => {
        // iPhone in low power mode forbids autoplay: show the play button.
        if (e instanceof DOMException && e.name === 'NotAllowedError') setWanted(false);
      });
    });
    io.observe(video);
    return () => io.disconnect();
  }, [src, wanted]);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/video/hero.webp"
        srcSet="/video/hero-576.webp 576w, /video/hero.webp 864w"
        sizes="(max-width: 900px) 92vw, 46vw"
        width={864}
        height={1080}
        alt={alt}
        fetchPriority="high"
        decoding="async"
      />
      <video
        ref={ref}
        src={src}
        className={shown ? 'on' : ''}
        onPlaying={() => setShown(true)}
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-hidden
        tabIndex={-1}
      />
      <button
        type="button"
        className="videoToggle"
        onClick={() => setWanted(!wanted)}
        aria-label={wanted ? t.videoPause : t.videoPlay}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
          <path d={wanted ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'} fill="currentColor" />
        </svg>
      </button>
    </>
  );
}
