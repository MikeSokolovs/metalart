import { Home } from '../../components/Home';
import { DICTS, SITE_URL, isLocale } from '../../lib/dict';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const t = DICTS[locale];

  // Structured data so search engines can show the product with its price.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: t.sumPrint,
    description: t.metaDescription,
    image: [`${SITE_URL}/img/hero.webp`, `${SITE_URL}/img/room-sofa.webp`],
    brand: { '@type': 'Brand', name: 'Metalabilde' },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/${locale}`,
      priceCurrency: 'EUR',
      price: '45.00',
      availability: 'https://schema.org/InStock',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <Home />
    </>
  );
}
