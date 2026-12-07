import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';

export const dynamic = 'force-static';

export default function OfflinePage() {
  return (
    <AppShell activeNav="trip-pack">
      <div className="atlas-container py-12 md:py-16 space-y-8 max-w-[760px]">
        <div className="space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#525650]">
            S18 · Offline state
          </p>
          <h1 className="font-display text-[34px] md:text-[42px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#181917]">
            No signal. The dossier should still open.
          </h1>
          <p className="text-[15px] leading-[1.7] text-[#41453f]">
            A finished Trip Pack stores the dossier text, Tamil copy, sources and precomputed drive
            times on this device. This page is the fallback when a route was never in a pack.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              title: 'Open a packed dossier',
              body: 'Dossiers downloaded for a corridor reopen after a cold start. Look for “cold start ready” on the Trip Pack page.',
              href: '/trip-pack',
              cta: 'Trip Pack',
            },
            {
              title: 'Use saved places',
              body: 'Saved places are stored on this device. Dossiers inside a cached pack are marked.',
              href: '/saved',
              cta: 'Saved',
            },
            {
              title: 'What still needs signal',
              body: 'New searches, live map tiles outside viewed areas, Telegram alerts and corrections.',
              href: '/method',
              cta: 'Method',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white border border-[#e6e1d8] rounded-[14px] p-5 flex flex-col gap-3 atlas-shadow-sm"
            >
              <h2 className="font-display text-[17px] font-semibold text-[#181917]">{item.title}</h2>
              <p className="text-[13px] leading-[1.6] text-[#525650] flex-1">{item.body}</p>
              <Link
                href={item.href}
                className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline"
              >
                {item.cta} →
              </Link>
            </div>
          ))}
        </div>

        <div className="bg-[#e1ede7]/70 border border-[#b9d6c8] rounded-[14px] p-5 text-[13px] leading-[1.65] text-[#41453f]">
          Map tiles are cached only for places you already viewed online. The app never bulk-copies
          OpenStreetMap tiles, and no third-party tile provider is contacted while offline.
        </div>
      </div>
    </AppShell>
  );
}
