import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Wild Atlas — Coimbatore District Field Companion',
  description: 'Sourced, bilingual, access-aware dossiers for Coimbatore district and 60 km radius.',
  keywords: ['Coimbatore', 'travel', 'nature', 'waterfalls', 'temples', 'trekking', 'Tamil Nadu'],
  authors: [{ name: 'Wild Atlas' }],
  creator: 'Wild Atlas',
  publisher: 'Wild Atlas',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://wildatlas.in',
    siteName: 'Wild Atlas',
    title: 'Wild Atlas — Coimbatore District Field Companion',
    description: 'Sourced, bilingual, access-aware dossiers for Coimbatore district and 60 km radius.',
    images: [
      {
        url: '/assets/figma/wild-atlas-emblem.png',
        width: 1200,
        height: 630,
        alt: 'Wild Atlas emblem',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Wild Atlas',
    description: 'Sourced, bilingual, access-aware dossiers for Coimbatore district.',
    images: ['/assets/figma/wild-atlas-emblem.png'],
  },
  verification: {
    other: {
      'me': 'https://github.com/wildatlas',
    },
  },
};

export const viewport: Viewport = {
  themeColor: '#003729',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="antialiased">
      <head>
        <link rel="preconnect" href="https://assets.protomaps.com" />
        <link rel="dns-prefetch" href="https://assets.protomaps.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-[#fcf9f5] text-[#1c1c1a]">
        {children}
      </body>
    </html>
  );
}