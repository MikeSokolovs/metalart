import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import type { ReactNode } from 'react';
import { Shell } from '../components/Shell';
import { SessionProvider } from '../lib/session';
import './global.css';

const font = Manrope({ subsets: ['latin', 'latin-ext', 'cyrillic'], display: 'swap' });

export const metadata: Metadata = {
  title: 'MetālaBilde · админка',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className={font.className}>
        <SessionProvider>
          <Shell>{children}</Shell>
        </SessionProvider>
      </body>
    </html>
  );
}
