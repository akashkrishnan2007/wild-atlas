'use client';

import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { SafetyStrip } from '@/components/landing/SafetyStrip';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
import { useAppStore } from '@/lib/store';
import type { AtlasBoardRow, AtlasOverview } from '@/db/queries/overview';
import { FACET_META } from '@/lib/taxonomy';

type Props = { overview: AtlasOverview };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const formatDate = (value: string): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value || '—';
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1] ?? month;
  return `${day} ${monthName} ${year}`;
};

const confidenceLabel = (confidence: string, language: 'en' | 'ta'): string => {
  if (confidence === 'SOURCED') return language === 'ta' ? 'ஆதாரம் பெற்றது' : 'Sourced';
  if (confidence === 'PARTIAL') return language === 'ta' ? 'பகுதி ஆதாரம்' : 'Partly sourced';
  return language === 'ta' ? 'சரிபார்க்கப்படாதது' : 'Unverified';
};

const confidenceClass = (confidence: string): string => {
  if (confidence === 'SOURCED') return 'border-[#b9d6c8] bg-[#e3f1e8] text-[#145335]';
  if (confidence === 'PARTIAL') return 'border-[#e8d5a8] bg-[#fbf5e6] text-[#7c530e]';
  return 'border-[#e4c3bc] bg-[#f9ece9] text-[#8e2c1b]';
};

const featuredSlugs = ['valparai', 'siruvani-falls', 'topslip'];

function StatCell({
  value,
  label,
  note,
  language,
}: {
  value: string;
  label: string;
  note: string;
  language: 'en' | 'ta';
}) {
  return (
    <div className="px-5 py-4 border-l border-[#e6e1d8] first:border-l-0 first:pl-0">
      <p className="font-display text-[26px] md:text-[30px] font-semibold leading-none text-[#153e31] tabular-nums">
        {value}
      </p>
      <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.07em] text-[#525650]">
        {label}
      </p>
      <p className={`mt-0.5 text-[11px] leading-[1.35] text-[#7d8179] ${language === 'ta' ? 'font-tamil' : ''}`}>
        {note}
      </p>
    </div>
  );
}

function FeaturedCard({
  row,
  language,
  large = false,
}: {
  row: AtlasBoardRow;
  language: 'en' | 'ta';
  large?: boolean;
}) {
  return (
    <Link
      href={`/place/${row.slug}`}
      className={`group relative flex overflow-hidden rounded-[14px] border border-[#e0dbd1] bg-white no-underline atlas-shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#153e31]/35 hover:shadow-[0_14px_36px_-18px_rgba(21,62,49,0.35)] ${
        large ? 'flex-col' : 'flex-row items-stretch'
      }`}
    >
      <div
        className={`relative overflow-hidden bg-[#e9e5dc] shrink-0 ${
          large ? 'aspect-[16/9] w-full' : 'w-[38%] min-w-[132px]'
        }`}
      >
        {row.thumbnailUrl ? (
          <img
            src={row.thumbnailUrl}
            alt={row.name.en}
            loading={large ? 'eager' : 'lazy'}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#153e31] text-[#e1ede7]">
            <span className="font-display text-[28px]">{row.name.en.slice(0, 1)}</span>
          </div>
        )}
        <div className="absolute left-3 top-3">
          <AccessBadge status={row.accessStatus} lang={language} />
        </div>
      </div>

      <div className={`flex min-w-0 flex-1 flex-col ${large ? 'p-5 md:p-6' : 'p-4'}`}>
        <div className="flex-1">
          <h3
            className={`font-display font-semibold tracking-[-0.015em] text-[#181917] leading-[1.22] ${
              large ? 'text-[24px] md:text-[28px]' : 'text-[17px]'
            } ${language === 'ta' ? 'font-tamil' : ''}`}
          >
            {language === 'ta' ? row.name.ta : row.name.en}
          </h3>
          {large && (
            <p className="mt-2 max-w-[56ch] text-[13.5px] leading-[1.6] text-[#525650]">
              {language === 'ta' ? row.summary.ta : row.summary.en}
            </p>
          )}
          {!large && (
            <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-[1.5] text-[#525650]">
              {language === 'ta' ? row.summary.ta : row.summary.en}
            </p>
          )}
          {!large && (
            <p className="mt-1.5 line-clamp-1 font-mono text-[9px] uppercase tracking-[0.04em] text-[#7d8179]">
              {language === 'ta' ? 'அணுகல்' : 'Access'} ·{' '}
              {language === 'ta' ? row.accessPointLabel.ta : row.accessPointLabel.en}
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1">
            {row.facets.slice(0, large ? 4 : 2).map((facet) => (
              <FacetBadge key={facet} facet={facet} lang={language} />
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#eeebe4] pt-2.5">
          <span className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.04em] ${confidenceClass(row.confidence)}`}>
            {confidenceLabel(row.confidence, language)}
          </span>
          <span className="font-mono text-[9px] text-[#7d8179] tabular-nums">
            {language === 'ta' ? 'மதிப்பாய்வு' : 'Reviewed'} {formatDate(row.lastReviewedAt)}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function LandingPage({ overview }: Props) {
  const { language } = useAppStore();
  const { stats, board, corridors } = overview;
  const featured = featuredSlugs.flatMap((slug) => {
    const row = board.find((entry) => entry.slug === slug);
    return row ? [row] : [];
  });
  const [lead, ...rest] = featured;
  const permitCount = board.filter((row) => row.permitRequired).length;

  const ta = language === 'ta';

  return (
    <AppShell activeNav="home">
      <div className="bg-[#faf8f4]">
        <SafetyStrip />
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#e6e1d8]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.45]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 18% 20%, rgba(21,62,49,0.10), transparent 34%), radial-gradient(circle at 82% 8%, rgba(232,121,71,0.10), transparent 30%)',
            }}
          />
          <div className="atlas-container relative grid grid-cols-1 gap-10 py-12 md:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
            <div className="lg:col-span-7 xl:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-[#cfc9bd] bg-white/80 px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#153e31]">
                  COIMBATORE · 60 KM
                </span>
                <span className="rounded-full border border-[#e6e1d8] bg-[#f2efe9] px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#525650]">
                  BILINGUAL · தமிழ் / EN
                </span>
                <span className="flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#525650]">
                  <span className="size-[6px] rounded-full bg-[#1d7a4c]" />
                  {stats.places} published dossiers
                </span>
              </div>

              <h1 className="mt-5 max-w-[15ch] font-display text-[44px] font-semibold leading-[0.98] tracking-[-0.035em] text-[#153e31] sm:text-[56px] md:text-[68px]">
                {ta ? 'ஆவணங்கள், வெறும் ஊசிகள் அல்ல.' : 'Dossiers, not pins.'}
              </h1>
              <p className={`mt-3 font-tamil text-[16px] md:text-[18px] leading-[1.55] text-[#41453f] ${ta ? '' : 'font-tamil'}`}>
                {ta
                  ? 'கோயம்புத்தூரிலிருந்து 60 கி.மீ. எல்லைக்குள், ஆதாரத்துடன் எழுதப்பட்ட அணுகல் ஆவணங்கள்.'
                  : 'Sourced access dossiers for the Western Ghats within 60 km of Coimbatore.'}
              </p>

              <p className="mt-4 max-w-[60ch] text-[15.5px] leading-[1.68] text-[#41453f]">
                {ta
                  ? 'ஒரு சுற்றுலா பட்டியல் அல்ல. ஒவ்வொரு இடத்துக்கும் அணுகல் சாலை, கேட் நேரம், அனுமதி, கடைசி மைல் மற்றும் ஆதாரம் — ஒரே ஆவணத்தில். நாங்கள் “சரிபார்க்கப்பட்டது” என்று சொல்லாத இடத்தை “ஆதாரம் பெற்றது” என்கிறோம்.'
                  : 'Not another list of pins. Each dossier separates the destination from the access point, documents gate windows and permits where a source exists, and shows the evidence behind every practical claim. We call a desk review a desk review — not an independent field audit.'}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/map"
                  className="group inline-flex items-center gap-2 rounded-[10px] bg-[#153e31] px-5 py-3 text-[13px] font-semibold tracking-[0.01em] text-[#faf8f4] no-underline atlas-shadow-sm transition-colors hover:bg-[#0e2c22]"
                >
                  {ta ? 'அட்லஸைத் திற' : 'Open the atlas'}
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
                </Link>
                <Link
                  href="/method"
                  className="inline-flex items-center gap-2 rounded-[10px] border border-[#cfc9bd] bg-white px-5 py-3 text-[13px] font-semibold text-[#153e31] no-underline transition-colors hover:bg-[#f2efe9]"
                >
                  {ta ? 'முறையைப் படி' : 'How sourcing works'}
                </Link>
                <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#7d8179]">
                  {ta ? 'கட்டணம் இல்லை · பதிவு இல்லை' : 'No signup · no inflated count'}
                </span>
              </div>
            </div>

            {/* Live ledger */}
            <div className="lg:col-span-5 xl:col-span-5">
              <div className="overflow-hidden rounded-[16px] border border-[#dcd6ca] bg-white atlas-shadow-float">
                <div className="flex items-center justify-between gap-3 border-b border-[#e6e1d8] bg-[#f2efe9] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="size-[7px] rounded-full bg-[#1d7a4c]" />
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[#153e31]">
                      {ta ? 'நேரடி அறிக்கை' : 'THE LEDGER'}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.05em] text-[#7d8179]">
                    REF WA-LEDGER-01
                  </span>
                </div>

                <div className="px-4 py-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="font-display text-[46px] font-semibold leading-[0.9] tracking-[-0.04em] text-[#153e31] tabular-nums">
                        {stats.places}
                      </p>
                      <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.07em] text-[#525650]">
                        {ta ? 'வெளியிடப்பட்ட ஆவணங்கள்' : 'PUBLISHED DOSSIERS'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] text-[#525650]">
                        {stats.sources} {ta ? 'ஆதாரங்கள்' : 'sources'}
                      </p>
                      <p className="font-mono text-[10px] text-[#525650]">
                        {stats.claims} {ta ? 'கூற்றுகள்' : 'claims'}
                      </p>
                      <p className="font-mono text-[10px] text-[#7d8179]">
                        {stats.towns} {ta ? 'நகரங்கள்' : 'base towns'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-y border-[#eeebe4] py-3">
                    <div>
                      <p className="font-mono text-[16px] font-semibold text-[#153e31] tabular-nums">{stats.primarySources}</p>
                      <p className="font-mono text-[8.5px] uppercase tracking-[0.05em] text-[#7d8179]">A/B sources</p>
                    </div>
                    <div>
                      <p className="font-mono text-[16px] font-semibold text-[#153e31] tabular-nums">{permitCount}</p>
                      <p className="font-mono text-[8.5px] uppercase tracking-[0.05em] text-[#7d8179]">permit places</p>
                    </div>
                    <div>
                      <p className="font-mono text-[16px] font-semibold text-[#153e31] tabular-nums">{stats.routes}</p>
                      <p className="font-mono text-[8.5px] uppercase tracking-[0.05em] text-[#7d8179]">town routes</p>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5">
                    <p className="font-mono text-[9px] uppercase tracking-[0.07em] text-[#7d8179]">
                      {ta ? 'வழித்தடங்கள்' : 'CORRIDORS'}
                    </p>
                    {corridors.map((corridor) => (
                      <Link
                        key={corridor.slug}
                        href={`/trip/${corridor.slug}`}
                        className="group flex items-center gap-3 no-underline"
                      >
                        <span className="w-[132px] shrink-0 text-[11.5px] font-medium text-[#41453f] group-hover:text-[#153e31]">
                          {ta ? corridor.label.ta : corridor.label.en}
                        </span>
                        <span className="relative h-[4px] flex-1 overflow-hidden rounded-full bg-[#eae6de]">
                          <span
                            className="absolute inset-y-0 left-0 rounded-full bg-[#153e31]"
                            style={{ width: `${Math.max(8, Math.min(100, (corridor.places / Math.max(1, stats.places)) * 100))}%` }}
                          />
                        </span>
                        <span className="w-4 text-right font-mono text-[10px] tabular-nums text-[#525650]">
                          {corridor.places}
                        </span>
                      </Link>
                    ))}
                  </div>

                  <div className="mt-4 flex items-start gap-2 rounded-[9px] border border-[#e8e3d9] bg-[#faf8f4] p-2.5">
                    <span className="mt-[3px] size-[6px] shrink-0 rounded-full bg-[#c98212]" />
                    <p className="font-mono text-[9.5px] leading-[1.45] text-[#6a6e67]">
                      {ta ? 'கடைசி ஆதார மதிப்பாய்வு' : 'Last source review'}{' '}
                      <span className="font-semibold text-[#41453f]">{formatDate(stats.latestReview ?? '')}</span>
                      {' · '}
                      {ta ? 'கள ஆய்வு அல்ல' : 'desk review, not a field audit'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Honest ledger strip */}
        <section className="border-b border-[#e6e1d8] bg-white">
          <div className="atlas-container py-5">
            <div className="grid grid-cols-2 gap-0 md:grid-cols-4">
              <StatCell
                value={String(stats.places)}
                label={ta ? 'ஆவணங்கள்' : 'Dossiers'}
                note={ta ? '150 அல்ல. இவை மட்டும்.' : 'Not 150. These exact ones.'}
                language={language}
              />
              <StatCell
                value={String(stats.sources)}
                label={ta ? 'ஆதாரங்கள்' : 'Sources'}
                note={ta ? `${stats.primarySources} A/B தரம்` : `${stats.primarySources} graded A/B`}
                language={language}
              />
              <StatCell
                value={String(stats.claims)}
                label={ta ? 'கூற்றுகள்' : 'Claims'}
                note={ta ? 'ஒவ்வொன்றும் ஆதாரத்துடன்' : 'Each mapped to evidence'}
                language={language}
              />
              <StatCell
                value={String(stats.towns)}
                label={ta ? 'தள நகரங்கள்' : 'Base towns'}
                note={ta ? 'பயண நேரம் கணக்கிட' : 'For drive-time planning'}
                language={language}
              />
            </div>
          </div>
        </section>

        {/* Featured dossiers */}
        <section className="atlas-container py-12 md:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e6e1d8] pb-4">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#e87947]">
                {ta ? 'தேர்ந்தெடுத்த ஆவணங்கள்' : 'SELECTED DOSSIERS'}
              </p>
              <h2 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em] text-[#181917] md:text-[34px]">
                {ta ? 'இந்த மூன்றிலிருந்து தொடங்குங்கள்' : 'Start with three that earn it'}
              </h2>
            </div>
            <Link
              href="/map"
              className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#153e31] underline decoration-[#b9d6c8] decoration-2 underline-offset-4 hover:decoration-[#153e31]"
            >
              {ta ? 'அனைத்தையும் காண்க' : 'See all in the atlas'} →
            </Link>
          </div>

          {lead && (
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <FeaturedCard row={lead} language={language} large />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
                {rest.map((row) => (
                  <FeaturedCard key={row.slug} row={row} language={language} />
                ))}
                <div className="rounded-[14px] border border-dashed border-[#cfc9bd] bg-[#f2efe9]/60 p-4">
                  <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-[#7d8179]">
                    {ta ? 'சேர்க்கப்படாதவை' : 'NOT IN THE CORPUS'}
                  </p>
                  <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#525650]">
                    {ta
                      ? 'இந்தப் பட்டியலில் இல்லாத இடத்தை வரைபடத்தில் அழுத்தினால், நேரடி ஆதார ஆய்வு கிடைக்கும் — ஆவணமாக அல்ல.'
                      : 'Tap any unlisted point on the atlas for a live field probe. It gathers evidence, and clearly says it is not a dossier.'}
                  </p>
                  <Link
                    href="/map"
                    className="mt-2 inline-flex font-mono text-[9.5px] font-semibold uppercase tracking-[0.05em] text-[#7b3f2a] underline"
                  >
                    {ta ? 'வரைபடத்தில் ஆய்வு செய்' : 'PROBE A POINT'}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Access board */}
        <section className="border-y border-[#e6e1d8] bg-[#f2efe9]/70">
          <div className="atlas-container py-12 md:py-14">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#153e31]">
                  {ta ? 'அணுகல் பலகை' : 'THE ACCESS BOARD'}
                </p>
                <h2 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em] text-[#181917] md:text-[34px]">
                  {ta ? 'எல்லா ஆவணங்களும், ஒரே பார்வையில்' : 'Every dossier, one honest view'}
                </h2>
              </div>
              <p className="max-w-[42ch] font-mono text-[10px] leading-[1.5] text-[#6a6e67]">
                {ta
                  ? 'நிலை என்பது திட்டமிடல் சாளரம்; நேரடி கேட் நிலை அல்ல. புறப்படும் முன் தொலைபேசியில் உறுதி செய்யுங்கள்.'
                  : 'Status is a planning window, not live gate telemetry. Call before you drive.'}
              </p>
            </div>

            <div className="mt-5 overflow-x-auto rounded-[12px] border border-[#ddd7cc] bg-white atlas-shadow-sm">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#e6e1d8] bg-[#faf8f4] font-mono text-[9px] uppercase tracking-[0.06em] text-[#7d8179]">
                    <th className="px-4 py-2.5 font-semibold">Dossier</th>
                    <th className="px-4 py-2.5 font-semibold">Access</th>
                    <th className="px-4 py-2.5 font-semibold">Permit</th>
                    <th className="px-4 py-2.5 font-semibold">Evidence</th>
                    <th className="px-4 py-2.5 font-semibold">Reviewed</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {board.map((row) => (
                    <tr key={row.slug} className="border-b border-[#efebe3] last:border-0 hover:bg-[#faf8f4]">
                      <td className="px-4 py-2.5">
                        <Link href={`/place/${row.slug}`} className="no-underline">
                          <span className={`block text-[13px] font-semibold leading-tight text-[#181917] ${ta ? 'font-tamil' : ''}`}>
                            {ta ? row.name.ta : row.name.en}
                          </span>
                          <span className="mt-0.5 block font-mono text-[8.5px] uppercase tracking-[0.04em] text-[#7d8179]">
                            {row.facets.slice(0, 3).map((facet) => (ta ? FACET_META[facet].ta : FACET_META[facet].en)).join(' · ')}
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <AccessBadge status={row.accessStatus} lang={language} />
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`font-mono text-[10px] font-semibold uppercase ${row.permitRequired ? 'text-[#1e4976]' : 'text-[#7d8179]'}`}>
                          {row.permitRequired ? (ta ? 'தேவை' : 'Required') : (ta ? 'இல்லை' : 'None')}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.03em] ${confidenceClass(row.confidence)}`}>
                          {confidenceLabel(row.confidence, language)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[10px] tabular-nums text-[#525650]">
                        {formatDate(row.lastReviewedAt)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <Link
                          href={`/place/${row.slug}`}
                          className="inline-flex items-center gap-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] text-[#153e31] no-underline hover:underline"
                        >
                          {ta ? 'திற' : 'Open'} →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* What a dossier answers */}
        <section className="atlas-container py-12 md:py-16">
          <div className="max-w-[62ch]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#e87947]">
              {ta ? 'ஆவணத்தின் வேலை' : 'WHAT A DOSSIER DOES'}
            </p>
            <h2 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em] text-[#181917] md:text-[36px]">
              {ta ? 'வழி, நேரம், கடைசி மைல் — தனித்தனியாக.' : 'The road, the gate, and the last mile — separated.'}
            </h2>
            <p className="mt-3 text-[14.5px] leading-[1.65] text-[#525650]">
              {ta
                ? '“அருவி 30 கி.மீ.” போதாது. அருவி எங்கே முடிகிறது, வாகனம் எங்கே நிற்கிறது, கேட் எப்போது திறக்கிறது என்பதுதான் அணுகல்.'
                : '“The falls are 30 km away” is not access intelligence. Where the tar ends, where the gate opens, and how long the walk takes are the useful facts.'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                n: '01',
                title: ta ? 'அணுகல் புள்ளி' : 'The access point',
                body: ta
                  ? 'இலக்கும் வாகனம் நிற்கும் இடமும் வேறு. கடைசி மைல் தனியாக அளவிடப்படுகிறது.'
                  : 'The public pin is the place you can actually drive to, not the waterfall itself. Last-mile distance and surface are stated separately.',
              },
              {
                n: '02',
                title: ta ? 'கேட் சாளரம்' : 'The gate window',
                body: ta
                  ? 'அனுமதி, நேரம், வாரம் மூடும் நாள் — ஆதாரம் இருக்கும்போது மட்டும். இல்லையெனில் “தெரியவில்லை”.'
                  : 'Permit rules, open hours and closed days appear only when a source supports them. Where the record is silent, the dossier says so.',
              },
              {
                n: '03',
                title: ta ? 'ஆதாரச் சங்கிலி' : 'The evidence chain',
                body: ta
                  ? 'ஒவ்வொரு நடைமுறைக் கூற்றும் ஒரு மூலத்துடன் இணைக்கப்படுகிறது. ஆசிரியர் மதிப்பாய்வு தேதி தெரியும்.'
                  : 'Every practical claim links to a graded source with a retrieval date. The review date tells you how old the desk check is.',
              },
            ].map((item) => (
              <div key={item.n} className="rounded-[14px] border border-[#e6e1d8] bg-white p-5 atlas-shadow-sm">
                <span className="font-mono text-[10px] font-semibold text-[#e87947]">{item.n}</span>
                <h3 className={`mt-2 font-display text-[18px] font-semibold text-[#181917] ${ta ? 'font-tamil' : ''}`}>
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-[1.6] text-[#525650]">{item.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-[14px] border border-[#e4c3bc] bg-[#fdf4f1] p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="size-[7px] rounded-full bg-[#c53924]" />
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.07em] text-[#8e2c1b]">
                {ta ? 'நாங்கள் சொல்லாதவை' : 'WHAT WE WON’T CLAIM'}
              </p>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
              {[
                ta
                  ? `150 இடங்கள் என்று பெருக்கிச் சொல்ல மாட்டோம். இப்போது ${stats.places}.`
                  : `We will not inflate the corpus. It is ${stats.places} dossiers today.`,
                ta ? 'சுயாதீன கள ஆய்வு என்று சொல்ல மாட்டோம். இது ஆதார ஆசிரியர் மதிப்பாய்வு.' : 'We will not call a desk review an independent field audit.',
                ta ? 'நேரடி கேட் நிலை என்று சொல்ல மாட்டோம். புறப்படும் முன் அழையுங்கள்.' : 'We will not pretend access status is live. Confirm before you travel.',
              ].map((line) => (
                <p key={line} className="text-[12px] leading-[1.55] text-[#6f3a2c]">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </section>

        {/* Corridors */}
        <section className="border-t border-[#e6e1d8] bg-white">
          <div className="atlas-container py-12 md:py-14">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#153e31]">
                  {ta ? 'வழித்தடங்கள்' : 'CORRIDOR PACKS'}
                </p>
                <h2 className="mt-1 font-display text-[28px] font-semibold tracking-[-0.025em] text-[#181917] md:text-[34px]">
                  {ta ? 'ஒரு நகரத்திலிருந்து, மூன்று திசைகள்' : 'Three ways out of Coimbatore'}
                </h2>
              </div>
              <Link href="/trip-pack" className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#153e31] underline decoration-[#b9d6c8] decoration-2 underline-offset-4">
                {ta ? 'பயணத் தொகுப்புகள்' : 'Trip packs'} →
              </Link>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
              {corridors.map((corridor) => (
                <Link
                  key={corridor.slug}
                  href={`/trip/${corridor.slug}`}
                  className="group rounded-[12px] border border-[#e6e1d8] bg-[#faf8f4] p-4 no-underline transition-colors hover:border-[#153e31]/35 hover:bg-[#f2efe9]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-[15px] font-semibold leading-tight text-[#181917] ${ta ? 'font-tamil' : 'font-display'}`}>
                        {ta ? corridor.label.ta : corridor.label.en}
                      </p>
                      <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.05em] text-[#7d8179]">
                        {corridor.places} {ta ? 'ஆவணங்கள்' : 'dossiers'} · 60 km
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#153e31] transition-transform group-hover:translate-x-0.5">→</span>
                  </div>
                  <p className="mt-2.5 text-[12px] leading-[1.5] text-[#525650]">
                    {ta
                      ? 'பயண நேரம், கேட் சாளரம் மற்றும் கடைசி மைல் ஒரே தொகுப்பில்.'
                      : 'Drive times, gate windows and last-mile notes in one downloadable route pack.'}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* For teams */}
        <section className="bg-[#153e31] text-[#faf8f4]">
          <div className="atlas-container py-10 md:py-12">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#a7dfbe]">
                  {ta ? 'அணிகளுக்காக' : 'FOR TEAMS'}
                </p>
                <h2 className="mt-2 max-w-[22ch] font-display text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] md:text-[38px]">
                  {ta ? 'உங்கள் வாடிக்கையாளர்களுக்கு அணுகல் நுண்ணறிவு.' : 'Access intelligence your guests can use.'}
                </h2>
                <p className="mt-3 max-w-[58ch] text-[14px] leading-[1.65] text-[#d9e7df]">
                  {ta
                    ? 'ஹோட்டல்கள், டூர் ஆபரேட்டர்கள், வாகன சேவைகள் — ஒயிட்-லேபிள் ஆவணங்கள், வழித்தடத் தரவு, திருத்த ஓட்டம்.'
                    : 'White-label dossiers, corridor datasets and a correction workflow for hotels, tour operators and mobility teams. Built on the same sourced records as the public atlas — no invented coverage.'}
                </p>
              </div>
              <div className="lg:col-span-5">
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href="mailto:contact@wildatlas.app?subject=Wild%20Atlas%20access%20data"
                    className="inline-flex items-center gap-2 rounded-[10px] bg-[#e87947] px-5 py-3 text-[13px] font-semibold text-white no-underline transition-colors hover:bg-[#d56e3b]"
                  >
                    {ta ? 'ஒயிட்-லேபிள் பற்றி பேசுங்கள்' : 'Talk white-label'}
                    <span aria-hidden="true">→</span>
                  </a>
                  <Link
                    href="/plans"
                    className="inline-flex items-center gap-2 rounded-[10px] border border-[#5a7d6d] px-5 py-3 text-[13px] font-semibold text-[#eaf3ed] no-underline transition-colors hover:bg-[#1d4a3b]"
                  >
                    {ta ? 'திட்டங்கள் & உரிமம்' : 'Plans & licensing'}
                  </Link>
                  <Link
                    href="/method"
                    className="inline-flex items-center gap-2 rounded-[10px] border border-[#5a7d6d] px-5 py-3 text-[13px] font-semibold text-[#eaf3ed] no-underline transition-colors hover:bg-[#1d4a3b]"
                  >
                    {ta ? 'தரவு முறை' : 'Data method'}
                  </Link>
                </div>
                <p className="mt-3 font-mono text-[9.5px] leading-[1.5] text-[#9fb8aa]">
                  {ta
                    ? `தொகுப்பு: ${stats.places} ஆவணங்கள் · ${stats.sources} ஆதாரங்கள் · ${stats.towns} தள நகரங்கள். இது ஒரு தயாரிப்பு விளக்கம், விளம்பரம் அல்ல.`
                    : `Current corpus: ${stats.places} dossiers · ${stats.sources} sources · ${stats.towns} base towns. This is a product description, not a coverage promise.`}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
