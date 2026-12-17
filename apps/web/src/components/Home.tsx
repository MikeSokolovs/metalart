'use client';

import Link from 'next/link';
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';
import { ContactForm } from './ContactForm';
import { SellerInfo } from './SellerInfo';
import { Logo } from './Logo';
import { OrderBuilder } from './OrderBuilder';
import { Reveal } from './Reveal';

/** Pixel size of the full-resolution files opened in the zoom viewer. */
const FULL: Record<string, [number, number]> = {
  hero: [1856, 2304],
  'home-couple': [1122, 1402],
  'home-wedding': [700, 560],
  'home-lake': [700, 560],
  'home-car': [700, 560],
  'home-beach': [700, 560],
  'home-scale': [1086, 1448],
  'work-portrait': [840, 1160],
  'work-vinyl': [1086, 1448],
  'work-lineup': [1086, 1448],
  'work-back': [1086, 1448],
  detail: [2048, 2048],
  'real-back': [2000, 2000],
  'real-edge': [2000, 2000],
  unboxing: [2528, 1696],
};

/**
 * Responsive picture: an 800px file for phones, 1600px for larger screens.
 * Pictures listed in FULL open in the zoom viewer when tapped.
 */
function Pic({
  name,
  alt,
  w,
  h,
  sizes,
  eager,
}: {
  name: string;
  alt: string;
  w: number;
  h: number;
  sizes: string;
  eager?: boolean;
}) {
  const { t } = useI18n();
  const full = FULL[name];
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/img/${name}.webp`}
      srcSet={`/img/${name}-800.webp 800w, /img/${name}.webp 1600w`}
      sizes={sizes}
      width={w}
      height={h}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
    />
  );
  if (!full) return img;
  return (
    <a
      className="zoomLink"
      href={`/img/${name}-full.webp`}
      data-pswp-width={full[0]}
      data-pswp-height={full[1]}
      data-cropped="true"
      target="_blank"
      rel="noreferrer"
      aria-label={alt ? `${t.zoomIn}: ${alt}` : t.zoomIn}
    >
      {img}
    </a>
  );
}

const Arrow = () => (
  <svg className="arrow" viewBox="0 0 20 20" width="18" height="18" aria-hidden>
    <path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ICONS = {
  shine: 'M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M17.7 6.3l-2.5 2.5M8.8 15.2l-2.5 2.5',
  hook: 'M12 3v6a4 4 0 1 0 4 4M9 3h6',
  formats: 'M4 5h9v14H4zM16 9h4v10h-4',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  thin: 'M4 17L17 4l3 3L7 20zM4 20h6',
};

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Home() {
  const { t, money, href } = useI18n();
  const { config } = useSession();
  const { pricing } = config;

  // Phone-only "create" bar: shown once the hero is scrolled away, hidden
  // while the order form itself is on screen.
  const heroRef = useRef<HTMLElement>(null);
  const orderRef = useRef<HTMLElement>(null);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    const seen = { hero: true, order: false };
    const apply = () => setSticky(!seen.hero && !seen.order);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === heroRef.current) seen.hero = e.isIntersecting;
        if (e.target === orderRef.current) seen.order = e.isIntersecting;
      }
      apply();
    });
    if (heroRef.current) io.observe(heroRef.current);
    if (orderRef.current) io.observe(orderRef.current);
    return () => io.disconnect();
  }, []);

  // Full-screen picture viewer with pinch / wheel / double-tap zoom.
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!mainRef.current) return;
    const lightbox = new PhotoSwipeLightbox({
      gallery: mainRef.current,
      children: 'a.zoomLink',
      pswpModule: () => import('photoswipe'),
      bgOpacity: 0.92,
      wheelToZoom: true,
      secondaryZoomLevel: 2,
      maxZoomLevel: 4,
      padding: { top: 24, bottom: 24, left: 12, right: 12 },
      closeTitle: t.close,
      zoomTitle: t.zoomIn,
      arrowPrevTitle: t.prev,
      arrowNextTitle: t.next,
    });
    lightbox.init();
    return () => lightbox.destroy();
  }, [t]);

  const marquee = [...t.marquee, ...t.marquee];
  const [origin, originNote] = t.heroBadge.split(' · ');

  return (
    <main ref={mainRef}>
      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="hero" ref={heroRef}>
        <div className="heroGlow" aria-hidden />
        <div className="wrap heroGrid">
          <div className="heroCopy">
            <p className="origin">
              <span className="flagLV" role="img" aria-label="Latvija" />
              <b>{origin}</b>
              {originNote && (
                <>
                  <i aria-hidden />
                  <span>{originNote}</span>
                </>
              )}
            </p>
            <h1>
              <span className="line">
                <span>{t.heroTitle1}</span>
              </span>
              <span className="line">
                <span className="heat">{t.heroTitle2}</span>
              </span>
            </h1>
            <p className="heroText">{t.heroText}</p>
            <div className="heroActions">
              <Link className="btn btnLarge" href={href('#order')}>
                {t.heroCta}
                <Arrow />
              </Link>
              <Link className="btn btnGhost btnLarge" href={href('#gallery')}>
                {t.heroSecondary}
              </Link>
            </div>
            <dl className="stats">
              <div>
                <dt>30 × 40</dt>
                <dd>{t.statSize}</dd>
              </div>
              <div>
                <dt>{money(pricing.printCents)}</dt>
                <dd>{t.statPrice}</dd>
              </div>
              <div>
                <dt>{t.statDaysValue}</dt>
                <dd>{t.statDays}</dd>
              </div>
            </dl>
          </div>

          <div className="heroArt">
            <div className="heroFrame">
              <Pic name="hero" alt={t.sumPrint} w={1600} h={1986} sizes="(max-width: 900px) 92vw, 46vw" eager />
            </div>
            <div className="chip chipA">
              <span className="chipDot" aria-hidden>
                ✓
              </span>
              {t.chipReady}
            </div>
            <div className="chip chipB">
              <small>{t.heroFrom}</small>
              <b>{money(pricing.printCents)}</b>
            </div>
          </div>
        </div>
      </section>

      {/* ── Marquee ──────────────────────────────────────────────────── */}
      <div className="marquee" aria-hidden>
        <div className="marqueeTrack">
          {marquee.map((m, i) => (
            <span key={i}>{m}</span>
          ))}
        </div>
      </div>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section id="how" className="section">
        <div className="wrap">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.howTitle}</h2>
            <p className="sectionSub">{t.howSub}</p>
          </Reveal>
          <div className="howGrid">
            <ol className="steps">
              {(
                [
                  [t.how1, t.how1Text],
                  [t.how2, t.how2Text],
                  [t.how3, t.how3Text],
                ] as const
              ).map(([title, text], i) => (
                <Reveal as="li" key={title} delay={i * 90} className="stepCard">
                  <span className="stepBig">0{i + 1}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
            <Reveal className="howArt zoomImg" delay={120}>
              <Pic name="unboxing" alt="" w={1600} h={1073} sizes="(max-width: 900px) 92vw, 48vw" />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── Features (bento) ─────────────────────────────────────────── */}
      <section className="section sectionTint">
        <div className="wrap">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.featTitle}</h2>
            <p className="sectionSub">{t.featSub}</p>
          </Reveal>
          <div className="bento">
            <Reveal className="tile tilePhoto tileA zoomImg">
              <Pic name="detail" alt="" w={1600} h={1600} sizes="(max-width: 900px) 92vw, 40vw" />
              <div className="tileCap">
                <h3>{t.feat1}</h3>
                <p>{t.feat1Text}</p>
              </div>
            </Reveal>
            <Reveal className="tile tilePhoto tileB zoomImg" delay={80}>
              <Pic name="real-back" alt={t.feat2} w={1600} h={1600} sizes="(max-width: 900px) 92vw, 30vw" />
              <div className="tileCap">
                <h3>{t.feat2}</h3>
                <p>{t.feat2Text}</p>
              </div>
            </Reveal>
            <Reveal className="tile tileC" delay={120}>
              <span className="tileIcon">
                <Icon d={ICONS.formats} />
              </span>
              <h3>{t.feat3}</h3>
              <p>{t.feat3Text}</p>
              <div className="formatsDemo" aria-hidden>
                <i />
                <i />
              </div>
            </Reveal>
            <Reveal className="tile tilePhoto tileD zoomImg" delay={160}>
              <Pic name="real-edge" alt={t.feat5} w={1600} h={1600} sizes="(max-width: 900px) 46vw, 24vw" />
              <div className="tileCap">
                <h3>{t.feat5}</h3>
                <p>{t.feat5Text}</p>
              </div>
            </Reveal>
            <Reveal className="tile tileE" delay={200}>
              <span className="tileIcon">
                <Icon d={ICONS.box} />
              </span>
              <div className="shipLead">
                <h3>{t.feat4}</h3>
                <p>{t.feat4Text}</p>
              </div>
              <dl className="shipFacts">
                {t.shipFacts.map(([value, label]) => (
                  <div key={value}>
                    <dt>{value}</dt>
                    <dd>{label}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── Gallery ──────────────────────────────────────────────────── */}
      <section id="gallery" className="section">
        <div className="wrap">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.galleryTitle}</h2>
            <p className="sectionSub">{t.gallerySub}</p>
          </Reveal>
          <div className="gallery">
            <div className="galCol">
              <Reveal as="figure" className="shot zoomImg" delay={0}>
                <Pic name="home-couple" alt={t.cap1} w={1122} h={1402} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
              <Reveal as="figure" className="shot zoomImg" delay={0}>
                <Pic name="work-vinyl" alt={t.work2} w={1086} h={1448} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
            </div>
            <div className="galCol">
              <Reveal as="figure" className="shot zoomImg" delay={70}>
                <Pic name="work-portrait" alt={t.work1} w={840} h={1160} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
              <Reveal as="figure" className="shot shotLand zoomImg" delay={70}>
                <Pic name="home-wedding" alt={t.cap2} w={700} h={560} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
              <Reveal as="figure" className="shot shotLand zoomImg" delay={70}>
                <Pic name="home-car" alt={t.cap4} w={700} h={560} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
            </div>
            <div className="galCol">
              <Reveal as="figure" className="shot shotLand zoomImg" delay={140}>
                <Pic name="home-lake" alt={t.cap3} w={700} h={560} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
              <Reveal as="figure" className="shot zoomImg" delay={140}>
                <Pic name="work-lineup" alt={t.work3} w={1086} h={1448} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
              <Reveal as="figure" className="shot shotLand zoomImg" delay={140}>
                <Pic name="home-beach" alt={t.cap5} w={700} h={560} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
            </div>
            <div className="galCol">
              <Reveal as="figure" className="shot zoomImg" delay={210}>
                <Pic name="home-scale" alt={t.cap6} w={1086} h={1448} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
              <Reveal as="figure" className="shot zoomImg" delay={210}>
                <Pic name="work-back" alt={t.work4} w={1086} h={1448} sizes="(max-width: 900px) 82vw, 24vw" />
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* ── Order ────────────────────────────────────────────────────── */}
      <section id="order" className="section sectionTint" ref={orderRef}>
        <div className="wrap">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.orderTitle}</h2>
            <p className="sectionSub">{t.orderSub}</p>
          </Reveal>
          <Reveal>
            <OrderBuilder />
          </Reveal>
        </div>
      </section>

      {/* ── Delivery ─────────────────────────────────────────────────── */}
      <section id="delivery" className="section">
        <div className="wrap">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.deliveryTitle}</h2>
            <p className="sectionSub">{t.deliveryText}</p>
          </Reveal>
          <div className="deliveryGrid">
            <Reveal className="card">
              <h3>{t.deliveryBaltic}</h3>
              <p>{t.deliveryBalticText}</p>
              <ul className="priceList">
                {(['LV', 'LT', 'EE'] as const).map((c) => (
                  <li key={c}>
                    <span>{{ LV: 'Latvija', LT: 'Lietuva', EE: 'Eesti' }[c]}</span>
                    <b>{money(pricing.shipping[c])}</b>
                  </li>
                ))}
                <li>
                  <span>{t.shipPickup}, Latvija</span>
                  <b>{t.free}</b>
                </li>
              </ul>
            </Reveal>
            <Reveal className="card" delay={90}>
              <h3>{t.deliveryOther}</h3>
              <p>{t.deliveryOtherText}</p>
              <ul className="priceList">
                <li>
                  <span>Europe</span>
                  <b>{money(pricing.shipping.OTHER)}</b>
                </li>
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── FAQ ──────────────────────────────────────────────────────── */}
      <section id="faq" className="section sectionTint">
        <div className="wrap faqGrid">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.faqTitle}</h2>
          </Reveal>
          <Reveal className="faq">
            {(
              [
                [t.faq1q, t.faq1a],
                [t.faq2q, t.faq2a],
                [t.faq3q, t.faq3a],
                [t.faq4q, t.faq4a],
                [t.faq5q, t.faq5a],
              ] as const
            ).map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <i aria-hidden />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* ── Contact ──────────────────────────────────────────────────── */}
      <section id="contact" className="section">
        <div className="wrap faqGrid">
          <Reveal className="sectionHead">
            <h2 className="sectionTitle">{t.contactTitle}</h2>
            <p className="sectionSub">{t.contactSub}</p>
          </Reveal>
          <Reveal>
            <ContactForm />
          </Reveal>
        </div>
      </section>

      {/* ── Closing call to action ───────────────────────────────────── */}
      <section className="cta">
        <div className="wrap">
          <Reveal className="ctaCard">
            <Pic name="gallery-dark" alt="" w={1600} h={893} sizes="100vw" />
            <div className="ctaCopy">
              <h2>{t.ctaTitle}</h2>
              <p>{t.ctaText}</p>
              <Link className="btn btnLarge btnLight" href={href('#order')}>
                {t.heroCta}
                <Arrow />
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap footerRow">
          <div>
            <Logo />
            <p>{t.footerTagline}</p>
          </div>
          <nav aria-label="Footer">
            <Link href={href('#how')}>{t.navHow}</Link>
            <Link href={href('#gallery')}>{t.navGallery}</Link>
            <Link href={href('#delivery')}>{t.navDelivery}</Link>
            <Link href={href('#faq')}>{t.navFaq}</Link>
            <Link href={href('#contact')}>{t.navContact}</Link>
            <Link href={href('/terms')}>{t.navTerms}</Link>
            <Link href={href('/privacy')}>{t.navPrivacy}</Link>
          </nav>
          <span className="copy">
            © {new Date().getFullYear()} MetālaBilde · {t.footerMade}
            <SellerInfo inline />
          </span>
        </div>
      </footer>

      <div className={`stickyCta ${sticky ? 'show' : ''}`}>
        <span>
          <b>{money(pricing.printCents)}</b> · 30 × 40
        </span>
        <Link className="btn" href={href('#order')} tabIndex={sticky ? 0 : -1}>
          {t.stickyCta}
        </Link>
      </div>
    </main>
  );
}
