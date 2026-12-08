import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AnalyticsConsent } from '@/components/system/AnalyticsConsent';
import { ServiceWorkerRegister } from '@/components/system/ServiceWorkerRegister';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ||
  'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Wild Atlas — Coimbatore District Field Companion',
  description: 'Sourced, bilingual, access-aware dossiers for Coimbatore district and 60 km radius.',
  keywords: ['Coimbatore', 'travel', 'nature', 'waterfalls', 'temples', 'trekking', 'Tamil Nadu'],
  authors: [{ name: 'Wild Atlas' }],
  creator: 'Wild Atlas',
  publisher: 'Wild Atlas',
  robots: 'index, follow',
  icons: {
    icon: '/assets/figma/wild-atlas-emblem.png',
    apple: '/assets/figma/wild-atlas-emblem.png',
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: '/',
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
  themeColor: '#153e31',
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
        <link
          rel="preconnect"
          href={
            process.env.NEXT_PUBLIC_MAP_ASSETS_URL ??
            'https://protomaps.github.io'
          }
        />
        <link
          rel="dns-prefetch"
          href={
            process.env.NEXT_PUBLIC_MAP_ASSETS_URL ??
            'https://protomaps.github.io'
          }
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-[#faf8f4] text-[#181917] selection:bg-[#e1ede7] selection:text-[#153e31]">
        <ServiceWorkerRegister />
        {children}
        <AnalyticsConsent />
      </body>
    </html>
  );
}