'use client';

import { Gallery } from '../components/Gallery';
import { Logo } from '../components/Logo';
import { OrderBuilder } from '../components/OrderBuilder';
import { useI18n } from '../lib/i18n';
import { useSession } from '../lib/session';

export default function HomePage() {
  const { t, money } = useI18n();
  const { config } = useSession();
  const { pricing } = config;

  return (
    <main>
      <section className="hero">
        <div className="wrap heroGrid">
          <div>
            <p className="eyebrow">{t.eyebrow}</p>
            <h1>
              {t.heroTitle1}
              <br />
              <span className="heat">{t.heroTitle2}</span>
            </h1>
            <p className="heroText">{t.heroText}</p>
            <div className="heroActions">
              <a className="btn btnLarge" href="#order">
                {t.heroCta}
              </a>
              <a className="btn btnGhost btnLarge" href="#gallery">
                {t.heroSecondary}
              </a>
            </div>
            <ul className="usps">
              <li>
                <b>{t.usp1}</b>
                <span>{t.usp1Text}</span>
              </li>
              <li>
                <b>{t.usp2}</b>
                <span>{t.usp2Text}</span>
              </li>
              <li>
                <b>{t.usp3}</b>
                <span>{t.usp3Text}</span>
              </li>
            </ul>
          </div>
          <div className="heroArt">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/gallery/portrait.jpg" alt={t.galleryPortrait} />
            <div className="priceTag">
              <span>{t.heroFrom}</span>
              <b>{money(pricing.printCents)}</b>
            </div>
          </div>
        </div>
      </section>

      <Gallery />

      <section id="order" className="section">
        <div className="wrap">
          <h2 className="sectionTitle">{t.orderTitle}</h2>
          <p className="sectionSub">{t.orderSub}</p>
          <OrderBuilder />
        </div>
      </section>

      <section id="delivery" className="section">
        <div className="wrap">
          <h2 className="sectionTitle">{t.deliveryTitle}</h2>
          <p className="sectionSub">{t.deliveryText}</p>
          <div className="deliveryGrid">
            <div className="card">
              <h3>{t.deliveryBaltic}</h3>
              <p>{t.deliveryBalticText}</p>
              <ul className="priceList">
                <li>
                  <span>Latvija</span>
                  <b>{money(pricing.shipping.LV)}</b>
                </li>
                <li>
                  <span>Lietuva</span>
                  <b>{money(pricing.shipping.LT)}</b>
                </li>
                <li>
                  <span>Eesti</span>
                  <b>{money(pricing.shipping.EE)}</b>
                </li>
              </ul>
            </div>
            <div className="card">
              <h3>{t.deliveryOther}</h3>
              <p>{t.deliveryOtherText}</p>
              <ul className="priceList">
                <li>
                  <span>Europe</span>
                  <b>{money(pricing.shipping.OTHER)}</b>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="section">
        <div className="wrap narrow">
          <h2 className="sectionTitle">{t.faqTitle}</h2>
          <div className="faq">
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
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap footerRow">
          <Logo />
          <span>
            © {new Date().getFullYear()} MetalArt · {t.footerMade}
          </span>
        </div>
      </footer>
    </main>
  );
}
