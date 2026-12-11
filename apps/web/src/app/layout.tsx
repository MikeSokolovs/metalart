import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
import { Header } from '../components/Header';
import { Providers } from '../components/Providers';
import './global.css';

const font = Manrope({
  subsets: ['latin', 'latin-ext', 'cyrillic'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MetalArt — foto uz alumīnija 30 × 40 cm | Фото на металле',
  description:
    'Tava fotogrāfija uz alumīnija paneļa 30 × 40 cm. Печать фото на металле в Латвии, доставка Omniva по Балтии и Европе.',
};

export const viewport: Viewport = {
  themeColor: '#0b0c0e',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="lv">
      <body className={font.className}>
        <Providers>
          <Header />
          {children}
        </Providers>
      </body>
    </html>
  );
}
