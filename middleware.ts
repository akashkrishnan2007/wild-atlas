import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';

const originOf = (value: string): string | null => {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

const isDev = process.env.NODE_ENV !== 'production';

export function middleware(_request: NextRequest): NextResponse {
  const response = NextResponse.next();

  const assets = originOf(env.PMTILES_URL) ?? 'https://assets.protomaps.com';
  const packs = originOf(env.PACK_BASE_URL);
  const images = originOf(env.IMAGE_BASE_URL);
  const posthog = 'https://eu.i.posthog.com';
  const googleFonts = 'https://fonts.googleapis.com';
  const googleFontsStatic = 'https://fonts.gstatic.com';
  const siteUrl = isDev ? 'http://localhost:3001' : (env.SITE_URL || 'https://wildatlas.in');
  const osmTiles = 'https://tile.openstreetmap.org';

  const extraOrigins = [packs, images].filter((value): value is string => Boolean(value));
  const connect = ["'self'", assets, posthog, siteUrl, osmTiles, 'ws:', 'wss:'].join(' ');
  const img = ["'self'", 'data:', 'blob:', assets, posthog, osmTiles, ...extraOrigins].join(' ');
  const font = ["'self'", googleFontsStatic].join(' ');
  const style = ["'self'", "'unsafe-inline'", googleFonts].join(' ');
  const script = isDev ? "'self' 'unsafe-inline' 'unsafe-eval'" : "'self' 'unsafe-inline'";

  const csp = [
    "default-src 'self'",
    `script-src ${script}`,
    `style-src ${style}`,
    `img-src ${img}`,
    `font-src ${font}`,
    `connect-src ${connect}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join('; ');

  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Permissions-Policy', 'geolocation=(self)');
  response.headers.set('X-Frame-Options', 'DENY');

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
