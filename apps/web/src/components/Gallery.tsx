'use client';

import { useState } from 'react';
import { useI18n } from '../lib/i18n';

const IMAGES = [
  { src: '/gallery/portrait.jpg', key: 'galleryPortrait' },
  { src: '/gallery/landscape.jpg', key: 'galleryLandscape' },
  { src: '/gallery/back.jpg', key: 'galleryBack' },
] as const;

export function Gallery() {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const current = IMAGES[index];
  const step = (d: number) =>
    setIndex((i) => (i + d + IMAGES.length) % IMAGES.length);

  return (
    <section id="gallery" className="section">
      <div className="wrap">
        <h2 className="sectionTitle">{t.galleryTitle}</h2>
        <p className="sectionSub">{t.gallerySub}</p>
        <div className="gallery">
          <div className="galleryStage">
            <button type="button" className="arrow left" onClick={() => step(-1)} aria-label="Previous">
              ‹
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.src} alt={t[current.key]} />
            <button type="button" className="arrow right" onClick={() => step(1)} aria-label="Next">
              ›
            </button>
            <div className="galleryCaption">{t[current.key]}</div>
          </div>
          <div className="thumbs">
            {IMAGES.map((img, i) => (
              <button
                key={img.src}
                type="button"
                className={`thumb ${i === index ? 'active' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={t[img.key]}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.src} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
