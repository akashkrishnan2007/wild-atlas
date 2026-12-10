import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { SafetyPassActivation } from '@/components/plans/SafetyPassActivation';
import { getAtlasStats, type AtlasStats } from '@/db/queries/overview';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Plans, Safety Pass & access data — Wild Atlas',
  description:
    'Dossiers stay free. Safety Pass adds multilingual video and a wider advisory radius. Trip Packs and licensed access data are the paid units.',
};

const buildTiers = (stats: AtlasStats) => [
  {
    name: 'Dossier access',
    price: 'Free',
    cadence: 'forever',
    tone: 'plain',
    description:
      'Every published dossier, source table, access note and drive time. No account, no paywall, no sponsored ranking.',
    points: [
      `${stats.places} sourced dossiers, ${stats.towns} routed base towns`,
      'Tamil and English, side by side',
      'Source grades and desk-review dates',
      'Search, map, saved places, corrections',
    ],
    cta: { label: 'Open the atlas', href: '/map' },
  },
  {
    name: 'Safety Pass',
    price: '₹99',
    cadence: 'per month, pilot',
    tone: 'primary',
    description:
      'The live safety layer. Immediate danger stays free; Safety Pass widens the advisory radius and adds a language-specific video briefing.',
    points: [
      'Every RED alert, always free',
      'AMBER and GREEN advisories up to 25 km',
      'Tamil, Hindi or English video briefing',
      'Origin-aware Google Maps navigation',
      'Telegram safety messages with a 24-hour dedupe',
    ],
    cta: { label: 'Activate pilot code', href: '#safety-pass' },
    note: 'Invite code in this build. No card payment is taken.',
  },
  {
    name: 'Trip Pack',
    price: '₹399',
    cadence: 'per year, planned',
    tone: 'plain',
    description:
      'The offline utility unit. Download a corridor before the ghats: dossier text, Tamil copy, sources and precomputed drive times.',
    points: [
      'Cold-start dossier cache on this device',
      'Precomputed drive times, no signal needed',
      'Map tiles cache as you view them',
      'Re-sync when access data changes',
    ],
    cta: { label: 'Download a pack', href: '/trip-pack' },
    note: 'Free during the beta. No payment is taken in this build.',
  },
  {
    name: 'Access data',
    price: 'Licence',
    cadence: 'per corridor or seat',
    tone: 'plain',
    description:
      'White-label dossiers, corridor datasets and a correction workflow for hotels, tour operators and mobility teams.',
    points: [
      'Same sourced records as the public atlas',
      'No invented coverage or paid placement',
      'Bilingual access fields and provenance',
      'Correction intake with desk triage',
    ],
    cta: {
      label: 'Talk licensing',
      href: 'mailto:contact@wildatlas.app?subject=Wild%20Atlas%20access%20data',
    },
  },
] as const;

export default async function PlansPage() {
  const stats = await getAtlasStats();
  const tiers = buildTiers(stats);

  return (
    <AppShell>
      <div className="atlas-container py-12 md:py-16 space-y-12 max-w-[1120px]">
        <header className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div className="space-y-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#525650]">
              Commercial model · master.md §4.3
            </p>
            <h1 className="font-display text-[38px] md:text-[52px] font-semibold leading-[1.04] tracking-[-0.03em] text-[#181917]">
              Dossiers stay free.
              <br />
              Safety is the live layer.
            </h1>
            <p className="text-[16px] leading-[1.7] text-[#41453f] max-w-[640px]">
              Wild Atlas follows the model the build book documents: never paywall the dossier,
              never sell placement, and never charge for immediate danger. Charge for offline
              utility, wider monitoring, and licensed access data.
            </p>
          </div>
          <div className="bg-[#153e31] text-[#faf8f4] rounded-[18px] p-6 md:p-7 space-y-4 atlas-shadow-card">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#a7dfbe]">
              The one-line rule
            </p>
            <p className="font-display text-[22px] leading-[1.25] font-semibold">
              “Inspiration is the funnel. Utility is the revenue.”
            </p>
            <p className="text-[13px] leading-[1.65] text-[#d7e6de]">
              The reading surface builds trust. The Trip Pack and licensed data pay for the
              re-verification work that keeps access notes honest.
            </p>
          </div>
        </header>

        <section className="grid gap-5 lg:grid-cols-3" aria-label="Plans">
          {tiers.map((tier) => (
            <article
              key={tier.name}
              className={`rounded-[18px] border p-6 md:p-7 flex flex-col gap-5 ${
                tier.tone === 'primary'
                  ? 'bg-white border-[#153e31] atlas-shadow-card'
                  : 'bg-white border-[#e6e1d8] atlas-shadow-sm'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-[22px] font-semibold text-[#181917]">
                    {tier.name}
                  </h2>
                  {tier.tone === 'primary' && (
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] rounded-full px-2.5 py-1 font-semibold">
                      Paid unit
                    </span>
                  )}
                </div>
                <p className="flex items-baseline gap-2">
                  <span className="font-display text-[34px] font-semibold tracking-[-0.02em] text-[#153e31]">
                    {tier.price}
                  </span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#525650]">
                    {tier.cadence}
                  </span>
                </p>
                <p className="text-[13.5px] leading-[1.65] text-[#41453f]">{tier.description}</p>
              </div>

              <ul className="space-y-2.5 text-[13px] leading-[1.5] text-[#41453f] flex-1">
                {tier.points.map((point) => (
                  <li key={point} className="flex gap-2.5">
                    <span aria-hidden="true" className="text-[#153e31] font-semibold">
                      ✓
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-2">
                <Link
                  href={tier.cta.href}
                  className={`inline-flex w-full items-center justify-center h-[44px] rounded-[10px] text-[13px] font-semibold no-underline transition-colors ${
                    tier.tone === 'primary'
                      ? 'bg-[#153e31] text-[#faf8f4] hover:bg-[#0e2c22]'
                      : 'bg-[#f2efe9] text-[#153e31] border border-[#e6e1d8] hover:bg-[#eae6de]'
                  }`}
                >
                  {tier.cta.label}
                </Link>
                {'note' in tier && tier.note && (
                  <p className="text-center font-mono text-[10px] uppercase tracking-[0.03em] text-[#7d8179]">
                    {tier.note}
                  </p>
                )}
              </div>
            </article>
          ))}
        </section>

        <SafetyPassActivation />

        <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="bg-white border border-[#e6e1d8] rounded-[16px] p-6 md:p-7 space-y-4">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#525650]">
              What is not for sale
            </p>
            <h2 className="font-display text-[24px] font-semibold text-[#181917]">
              Trust is the asset. It is not a placement slot.
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 text-[13.5px] leading-[1.55] text-[#41453f]">
              <li>No paid ranking or sponsored pins.</li>
              <li>No removal of an inconvenient source.</li>
              <li>No dossier hidden behind a subscription.</li>
              <li>No unverified pin presented as a dossier.</li>
            </ul>
            <p className="text-[13px] leading-[1.65] text-[#525650] border-t border-[#e6e1d8] pt-4">
              The beta does not take card payments, and this page is not a checkout. The ₹99 and
              ₹399 figures are planned post-beta prices. Payment integration, renewals and
              invoicing are deliberately outside Phase 1; Safety Pass is activated with an
              operator invite code in this build.
            </p>
          </div>

          <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[16px] p-6 md:p-7 space-y-4">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#525650]">
              The honest numbers
            </p>
            <dl className="space-y-3">
              {[
                ['Published dossiers', String(stats.places)],
                ['Base towns with drive-time routes', String(stats.towns)],
                ['Town rows in the registry', String(stats.townRows)],
                ['Sources graded A or B', `${stats.primarySources} of ${stats.sources}`],
                ['Official pages passing the evidence check', '10 / 10'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-3 border-b border-[#e6e1d8] pb-2 last:border-0 last:pb-0"
                >
                  <dt className="text-[13px] text-[#41453f]">{label}</dt>
                  <dd className="font-mono text-[13px] font-semibold text-[#153e31] tabular-nums">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[12.5px] leading-[1.6] text-[#525650]">
              Not 150 places. These exact ones, with sources attached.
            </p>
            <Link
              href="/method"
              className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline hover:underline"
            >
              Read the publication rules →
            </Link>
          </div>
        </section>

        <section className="bg-[#153e31] rounded-[18px] p-7 md:p-9 flex flex-wrap items-end justify-between gap-6">
          <div className="space-y-2 max-w-[620px]">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#a7dfbe]">
              For hotels, operators and mobility teams
            </p>
            <h2 className="font-display text-[28px] md:text-[34px] font-semibold leading-[1.15] text-[#faf8f4]">
              Licence the access records, not a generic POI list.
            </h2>
            <p className="text-[14px] leading-[1.65] text-[#d7e6de]">
              Corridor datasets, bilingual dossier fields and a correction workflow, all tied to
              the same source table as the public atlas.
            </p>
          </div>
          <a
            href="mailto:contact@wildatlas.app?subject=Wild%20Atlas%20access%20data"
            className="inline-flex items-center justify-center h-[46px] px-5 rounded-[10px] bg-[#faf8f4] text-[#153e31] text-[13px] font-semibold no-underline hover:bg-[#e1ede7] transition-colors"
          >
            contact@wildatlas.app
          </a>
        </section>
      </div>
    </AppShell>
  );
}
