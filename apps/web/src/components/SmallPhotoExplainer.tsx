'use client';

import { useEffect, useRef } from 'react';
import { useI18n } from '../lib/i18n';

/**
 * Shown when a photo under the minimum size is picked. Explains in the
 * plainest possible words why it would print badly, using the customer's own
 * photo as the demonstration.
 */
export function SmallPhotoExplainer({
  file,
  minBytes,
  onPickAnother,
}: {
  file: File;
  minBytes: number;
  onPickAnother: () => void;
}) {
  const { t } = useI18n();
  const thumbRef = useRef<HTMLCanvasElement>(null);
  const zoomRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const thumb = thumbRef.current;
      const zoom = zoomRef.current;
      if (!thumb || !zoom) return;
      // Left: the whole picture, small — the way a phone shows it.
      const tw = 220;
      const th = Math.round((img.naturalHeight / img.naturalWidth) * tw);
      thumb.width = tw;
      thumb.height = th;
      thumb.getContext('2d')?.drawImage(img, 0, 0, tw, th);
      // Right: a piece about 6 cm wide of the 30 cm print, shown life-size.
      const piece = Math.max(24, Math.round(img.naturalWidth * 0.2));
      const sx = Math.round((img.naturalWidth - piece) / 2);
      const sy = Math.round((img.naturalHeight - piece) / 2);
      zoom.width = 440;
      zoom.height = 440;
      const ctx = zoom.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, sx, Math.max(0, sy), piece, piece, 0, 0, 440, 440);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }, [file]);

  const mb = (bytes: number) =>
    (bytes / 1024 / 1024).toFixed(bytes < 1024 * 1024 ? 2 : 1).replace('.', ',');
  const percent = Math.max(4, Math.min(100, (file.size / minBytes) * 100));

  return (
    <div className="explainer" role="alert">
      <h3>{t.smallTitle}</h3>

      <div className="meter">
        <div className="meterRow">
          <span>
            {t.smallYours}: <b className="bad">{mb(file.size)} {t.megabytes}</b>
          </span>
          <span>
            {t.smallNeed}: <b className="good">{mb(minBytes)} {t.megabytes}</b>
          </span>
        </div>
        <div className="meterTrack">
          <div className="meterFill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="compare">
        <figure>
          <div className="compareBox">
            <canvas ref={thumbRef} className="compareThumb" />
          </div>
          <figcaption>
            <b>{t.smallOnPhone}</b>
            <span className="good">✓ {t.smallOnPhoneNote}</span>
          </figcaption>
        </figure>
        <div className="compareArrow" aria-hidden>
          →
        </div>
        <figure>
          <div className="compareBox">
            <canvas ref={zoomRef} className="compareZoom" />
          </div>
          <figcaption>
            <b>{t.smallOnPrint}</b>
            <span className="bad">✕ {t.smallOnPrintNote}</span>
          </figcaption>
        </figure>
      </div>

      <h4>{t.smallExplainTitle}</h4>
      <p>{t.smallExplain1}</p>
      <p>{t.smallExplain2}</p>
      <p>{t.smallExplain3}</p>

      <h4>{t.smallHowTitle}</h4>
      <ul className="checks">
        <li className="good">✓ {t.smallGood1}</li>
        <li className="good">✓ {t.smallGood2}</li>
        <li className="good">✓ {t.smallGood3}</li>
        <li className="bad">✕ {t.smallBad1}</li>
        <li className="bad">✕ {t.smallBad2}</li>
        <li className="bad">✕ {t.smallBad3}</li>
      </ul>

      <button type="button" className="btn" onClick={onPickAnother}>
        {t.smallAction}
      </button>
    </div>
  );
}
