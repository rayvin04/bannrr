import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://bannrr.r4yv.tech'),
  title: 'Bannrr — Gamer Banner Studio',
  description: 'Open-source Steam & MLBB gamer cards, squad rosters, and MP4 highlight banners in your browser.',
  manifest: '/manifest.webmanifest',
  openGraph: {
    title: 'Bannrr — Gamer Banner Studio',
    description: 'Zero-login Steam & Mobile Legends gamer cards and 60 FPS MP4 highlight banners in your browser.',
    url: 'https://bannrr.r4yv.tech',
    siteName: 'Bannrr',
    type: 'website',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Bannrr — Steam & MLBB Gamer Cards' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bannrr — Gamer Banner Studio',
    description: 'Zero-login Steam & Mobile Legends gamer cards and 60 FPS MP4 highlight banners in your browser.',
    images: ['/og-image.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#090B0E',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}>
      <body className="bg-[#090B0E] text-[#F3F5F8] antialiased selection:bg-[#D4A853]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
