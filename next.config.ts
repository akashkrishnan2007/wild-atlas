import path from "path";
import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const [nodeMajor, nodeMinor] = process.versions.node.split(".").map(Number);
if (
  process.env.NODE_ENV === "development" &&
  (nodeMajor > 22 || (nodeMajor === 22 && nodeMinor >= 12))
) {
  initOpenNextCloudflareForDev();
}

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  outputFileTracingRoot: path.join(__dirname),
  outputFileTracingExcludes: { '*': ['**/.next/trace'] },
  serverExternalPackages: ['postgres'],
  experimental: {
    optimizePackageImports: ['maplibre-gl', 'pmtiles', '@protomaps/basemaps'],
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.r2.cloudflarestorage.com',
      },
      {
        protocol: 'https',
        hostname: 'assets.protomaps.com',
      },
      {
        protocol: 'https',
        hostname: 'tile.openstreetmap.org',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/api/places/geojson',
        headers: [
          { key: 'Cache-Control', value: 'public, s-maxage=300, stale-while-revalidate=600' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: '/_design/tokens', destination: '/design/tokens' }];
  },
  // Fix maplibre-gl worker loading in Turbopack
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;