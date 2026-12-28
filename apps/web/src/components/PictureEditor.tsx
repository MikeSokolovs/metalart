'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useI18n } from '../lib/i18n';
import { logEvent } from '../lib/log';
import { Cropper, MAX_ZOOM, cropFor, type View } from './Cropper';
import { ScenePreview } from './ScenePreview';

export type Orientation = 'PORTRAIT' | 'LANDSCAPE';
export const CENTER: View = { cx: 0.5, cy: 0.5, zoom: 1 };
export const aspectOf = (o: Orientation) => (o === 'PORTRAIT' ? 3 / 4 : 4 / 3);

/** How one picture is set up: its frame, format and light. */
export interface PictureValue {
  view: View;
  orientation: Orientation;
  led: boolean;
}

/**
 * One picture being set up: previews in hands and in rooms, the light switch,
 * and the editor where the photo is moved and scaled. Used for a new photo and
 * for a picture opened from the cart.
 */
export function PictureEditor({
  photo,
  value,
  onChange,
  title,
  headAction,
  children,
}: {
  photo: { url: string; natural: { w: number; h: number } };
  value: PictureValue;
  onChange: (value: PictureValue) => void;
  title: string;
  /** Link beside the title, such as "choose another photo". */
  headAction?: ReactNode;
  /** Price and the main button, at the bottom of the side panel. */
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { view, orientation, led } = value;
  // The picture is framed in a separate mode; previews show the saved frame only.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{
    view: View;
    orientation: Orientation;
  } | null>(null);
  const [moved, setMoved] = useState(false);
  const openEditor = () => {
    setDraft({ view, orientation });
    setEditing(true);
    logEvent('editor', { action: 'open' });
  };
  const closeEditor = (save: boolean) => {
    if (save && draft)
      onChange({ ...value, view: draft.view, orientation: draft.orientation });
    setEditing(false);
    setDraft(null);
    logEvent('editor', { action: save ? 'save' : 'cancel' });
  };

  const crop = cropFor(view, photo.natural, aspectOf(orientation));
  const quality = useMemo(() => {
    const short = Math.min(crop.w * photo.natural.w, crop.h * photo.natural.h);
    const dpi = short / (30 / 2.54);
    return dpi >= 170 ? 'great' : dpi >= 120 ? 'ok' : 'low';
  }, [photo, crop]);

  return (
    <>
      {editing && draft && (
        <div className="builder editing">
          <div className="editorStage">
            <div
              className={`cropWrap ${draft.orientation === 'PORTRAIT' ? 'portrait' : ''}`}
              onPointerDown={() => setMoved(true)}
            >
              <Cropper
                src={photo.url}
                natural={photo.natural}
                aspect={aspectOf(draft.orientation)}
                view={draft.view}
                onChange={(v) => setDraft({ ...draft, view: v })}
              />
              {!moved && (
                <span className="dragBadge" aria-hidden>
                  <i />
                  {t.dragBadge}
                </span>
              )}
            </div>
          </div>
          <div className="builderSide">
            <div className="sideHead">
              <h3>{t.editorTitle}</h3>
            </div>
            <p className="editorHint">{t.cropHint}</p>
            <div className="sideGroup">
              <span className="sideLabel">{t.orientation}</span>
              <div
                className="formatRow"
                role="group"
                aria-label={t.orientation}
              >
                {(['PORTRAIT', 'LANDSCAPE'] as const).map((o) => (
                  <button
                    key={o}
                    type="button"
                    className={`format ${draft.orientation === o ? 'active' : ''}`}
                    aria-pressed={draft.orientation === o}
                    onClick={() => setDraft({ orientation: o, view: CENTER })}
                  >
                    <span
                      className={`shape ${o === 'PORTRAIT' ? 'p' : 'l'}`}
                      aria-hidden
                    />
                    {o === 'PORTRAIT' ? t.portrait : t.landscape}
                    <small>{o === 'PORTRAIT' ? '30 × 40' : '40 × 30'} cm</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="sideGroup">
              <span className="sideLabel">{t.zoom}</span>
              <label className="zoomRow">
                <span aria-hidden>−</span>
                <input
                  type="range"
                  aria-label={t.zoom}
                  min={1}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={draft.view.zoom}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      view: {
                        ...draft.view,
                        zoom: Number(e.target.value),
                      },
                    })
                  }
                />
                <span aria-hidden>+</span>
                <button
                  type="button"
                  className="link"
                  onClick={() => setDraft({ ...draft, view: CENTER })}
                >
                  {t.resetCrop}
                </button>
              </label>
            </div>
            <div className="editorActions">
              <button
                type="button"
                className="btn btnGhost"
                onClick={() => closeEditor(false)}
              >
                {t.editorCancel}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => closeEditor(true)}
              >
                {t.editorSave}
              </button>
            </div>
          </div>
        </div>
      )}

      {
        <div className="builder" hidden={editing}>
          <ScenePreview
            src={photo.url}
            crop={crop}
            orientation={orientation}
            led={led}
            hint={t.vizHint}
            ledNote={t.vizLedNote}
            videoLabel={t.vizVideo}
            prevLabel={t.vizPrev}
            nextLabel={t.vizNext}
          />

          <div className="builderSide">
            <div className="sideHead">
              <h3>{title}</h3>
              {headAction}
            </div>
            {quality && (
              <div className={`quality ${quality}`}>
                <b>
                  {quality === 'great'
                    ? t.qualityGreat
                    : quality === 'ok'
                      ? t.qualityOk
                      : t.qualityLow}
                </b>
                {quality === 'low' && <span>{t.qualityLowHint}</span>}
              </div>
            )}
            <div className="sideGroup">
              <button type="button" className="editorOpen" onClick={openEditor}>
                <span className="editorIcon" aria-hidden />
                <span className="ledText">
                  <b>{t.editorOpen}</b>
                  <small>
                    {orientation === 'PORTRAIT' ? t.portrait : t.landscape} ·{' '}
                    {orientation === 'PORTRAIT' ? '30 × 40' : '40 × 30'} cm
                  </small>
                </span>
                <span className="editorArrow" aria-hidden>
                  →
                </span>
              </button>
            </div>
            <div className="sideGroup">
              <span className="sideLabel">{t.ledLabel}</span>
              <label className={`ledSwitch ${led ? 'on' : ''}`}>
                <span className="shape p glow" aria-hidden />
                <span className="ledText">
                  <b>{t.ledOn}</b>
                  <small>{t.ledOnNote}</small>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={led}
                  onChange={(e) => {
                    onChange({ ...value, led: e.target.checked });
                  }}
                />
                <span className="ledKnob" aria-hidden />
              </label>
            </div>
            {children}
          </div>
        </div>
      }
    </>
  );
}
