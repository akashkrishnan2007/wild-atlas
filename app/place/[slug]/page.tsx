'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { AccessBadge, FacetBadge, GradeBadge } from '@/components/ui/Badges';
import { CorrectionModal } from '@/components/place/CorrectionModal';
import { api, ApiError } from '@/lib/api-client';
import { isPlaceSaved, toggleSavedPlace } from '@/lib/saved';
import { getCachedDossier } from '@/lib/offline-pack';
import { LAST_MILE_META, SERVICE_META } from '@/lib/taxonomy';
import { useAppStore, type Dossier } from '@/lib/store';

export const dynamic = 'force-dynamic';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function PlaceDossierPage() {
  const params = useParams();
  const slug = String(params.slug ?? '');
  const { language } = useAppStore();

  const [place, setPlace] = useState<Dossier | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusError, setStatusError] = useState<'404' | '410' | 'offline_missing' | 'error' | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<string | null>(null);

  const [saved, setSaved] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);

  useEffect(() => {
    setSaved(isPlaceSaved(slug));
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      setStatusError(null);
      setOfflineSyncedAt(null);

      // If offline immediately, check cached Trip Pack dossier
      if (typeof window !== 'undefined' && !window.navigator.onLine) {
        const cached = getCachedDossier(slug);
        if (cached) {
          if (!cancelled) {
            setPlace(cached.dossier);
            setOfflineSyncedAt(cached.syncedAt);
            setIsLoading(false);
          }
          return;
        }
        if (!cancelled) {
          setStatusError('offline_missing');
          setIsLoading(false);
        }
        return;
      }

      try {
        const res = await api.place(slug, language);
        if (!cancelled) {
          setPlace(res.place);
        }
      } catch (err) {
        // Fallback to cached pack if network request failed
        const cached = getCachedDossier(slug);
        if (cached && !cancelled) {
          setPlace(cached.dossier);
          setOfflineSyncedAt(cached.syncedAt);
          setIsLoading(false);
          return;
        }
        if (!cancelled) {
          if (err instanceof ApiError) {
            if (err.status === 410) setStatusError('410');
            else if (err.status === 404) setStatusError('404');
            else setStatusError('error');
            setErrorDetail(err.message);
          } else {
            setStatusError('error');
            setErrorDetail(err instanceof Error ? err.message : 'Unable to load dossier');
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, language]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="max-w-[860px] mx-auto px-4 md:px-12 py-12 space-y-6 animate-pulse">
          <div className="h-4 bg-[#ebe8e4] rounded w-1/3" />
          <div className="h-10 bg-[#ebe8e4] rounded w-2/3" />
          <div className="h-64 bg-[#ebe8e4] rounded-[6px]" />
          <div className="grid grid-cols-3 gap-4">
            <div className="h-24 bg-[#ebe8e4] rounded-[4px]" />
            <div className="h-24 bg-[#ebe8e4] rounded-[4px]" />
            <div className="h-24 bg-[#ebe8e4] rounded-[4px]" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (statusError === 'offline_missing') {
    return (
      <AppShell showOfflineBanner>
        <div className="max-w-[640px] mx-auto px-4 py-16 text-center space-y-4">
          <p className="font-mono text-[12px] uppercase text-[#93000a]">OFFLINE CACHE MISS</p>
          <h1 className="text-[24px] font-semibold text-[#1c1c1a]">
            {language === 'ta'
              ? 'இந்த இடம் உங்கள் தொகுப்பில் இல்லை.'
              : 'This place is not in your pack.'}
          </h1>
          <p className="text-[14px] text-[#5c5f5a]">
            {language === 'ta'
              ? 'நீங்கள் இணையத்தில் இல்லாததால், பதிவிறக்கப்பட்ட பயணத் தொகுப்பில் உள்ள இடங்களை மட்டுமே திறக்க முடியும்.'
              : 'You are currently offline and this dossier has not been cached in a downloaded Trip Pack.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/saved"
              className="px-5 py-2.5 rounded-[4px] bg-[#003729] text-white text-[12px] font-semibold uppercase tracking-[0.6px] no-underline"
            >
              {language === 'ta' ? 'சேமித்தவை' : 'View Saved Places'}
            </Link>
            <Link
              href="/trip-pack"
              className="px-5 py-2.5 rounded-[4px] bg-white border border-[#e5e2de] text-[#1c1c1a] text-[12px] font-semibold uppercase tracking-[0.6px] no-underline"
            >
              {language === 'ta' ? 'பயணத் தொகுப்பு' : 'Trip Pack'}
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  if (statusError || !place) {
    const title =
      statusError === '410'
        ? 'This place has been retired.'
        : statusError === '404'
          ? 'We could not find that place.'
          : 'Something went wrong.';
    return (
      <AppShell>
        <div className="max-w-[640px] mx-auto px-4 py-16 text-center space-y-4">
          <p className="font-mono text-[12px] uppercase text-[#5c5f5a]">
            {statusError === '410' ? 'HTTP 410 // RETIRED' : statusError === '404' ? 'HTTP 404 // NOT FOUND' : 'RECORD UNAVAILABLE'}
          </p>
          <h1 className="text-[26px] font-semibold text-[#1c1c1a]">{title}</h1>
          {errorDetail && <p className="text-[14px] text-[#5c5f5a]">{errorDetail}</p>}
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/map"
              className="px-5 py-2.5 rounded-[4px] bg-[#003729] text-white text-[12px] font-semibold uppercase tracking-[0.6px] no-underline"
            >
              Back to Map
            </Link>
            <Link
              href="/method"
              className="px-5 py-2.5 rounded-[4px] bg-white border border-[#e5e2de] text-[#1c1c1a] text-[12px] font-semibold uppercase tracking-[0.6px] no-underline"
            >
              Method &amp; Verification
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const sourceById = new Map(place.sources.map((s) => [s.id, s]));
  const documentedClaims = place.claims.filter(
    (c) => (c.section === 'documented' || c.section === 'access' || c.section === 'practical') && c.sourceId && sourceById.has(c.sourceId),
  );
  const loreClaims = place.claims.filter(
    (c) => (c.section === 'lore' || c.isFolklore) && c.sourceId && sourceById.has(c.sourceId),
  );

  const primaryTown = place.baseTowns[0] ?? null;
  const heroImage = place.images[0] ?? null;
  const verifiedDate = place.lastVerifiedAt
    ? new Date(place.lastVerifiedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'UNKNOWN';

  const mapsUrl =
    place.accessStatus !== 'RESTRICTED'
      ? `https://www.google.com/maps/dir/?api=1&destination=${place.accessPoint.lat},${place.accessPoint.lon}`
      : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: place.name.en,
    alternateName: place.name.ta,
    description: place.summary.en,
    ...(place.accessStatus !== 'RESTRICTED'
      ? {
          geo: {
            '@type': 'GeoCoordinates',
            latitude: place.accessPoint.lat,
            longitude: place.accessPoint.lon,
          },
        }
      : {}),
  };

  const seasonText =
    place.accessWindow.seasonStartMonth && place.accessWindow.seasonEndMonth
      ? `${MONTHS[place.accessWindow.seasonStartMonth - 1] ?? place.accessWindow.seasonStartMonth} – ${MONTHS[place.accessWindow.seasonEndMonth - 1] ?? place.accessWindow.seasonEndMonth}`
      : 'UNKNOWN';

  const hoursText =
    place.accessWindow.opens && place.accessWindow.closes
      ? `${place.accessWindow.opens} – ${place.accessWindow.closes}`
      : 'UNKNOWN';

  const lastMileSurfaceLabel = place.lastMile.surface
    ? LAST_MILE_META[place.lastMile.surface]?.[language] ?? place.lastMile.surface
    : null;

  const handleToggleSave = () => {
    const res = toggleSavedPlace({
      slug: place.slug,
      name: place.name,
      summary: place.summary,
      facets: place.facets,
      accessStatus: place.accessStatus,
      accessPointLabel: place.accessPointLabel,
      lastVerifiedAt: place.lastVerifiedAt,
      thumbnailUrl: heroImage?.url ?? null,
      distanceText: primaryTown
        ? `${primaryTown.name[language]} · ${primaryTown.roadKm} km · ${primaryTown.driveMinutes} min`
        : null,
    });
    setSaved(res.saved);
    showToast(
      res.saved
        ? language === 'ta'
          ? 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது.'
          : 'Saved on this device.'
        : language === 'ta'
          ? 'சேமித்த பட்டியலிலிருந்து நீக்கப்பட்டது.'
          : 'Removed from saved.',
    );
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: place.name[language] || place.name.en, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast(language === 'ta' ? 'இணைப்பு நகலெடுக்கப்பட்டது.' : 'Dossier link copied.');
      }
    } catch {
      // Cancelled
    }
  };

  return (
    <AppShell showOfflineBanner={Boolean(offlineSyncedAt)}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-6 z-50 bg-[#003729] text-white px-4 py-2.5 rounded-[4px] shadow-lg text-[13px] font-medium"
        >
          {toastMsg}
        </div>
      )}

      <article className="max-w-[860px] mx-auto px-4 md:px-12 py-8 md:py-10 space-y-8 pb-24 md:pb-12">
        {/* SECTION 1: HEADER */}
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] tracking-[0.6px] uppercase text-[#5c5f5a]">
            <span>FIELD DOSSIER</span>
            <span>{'//'}</span>
            <span className="font-bold text-[#1e4e3f]">REF: {place.slug.toUpperCase()}</span>
            {place.accessPointLabel[language] && (
              <>
                <span>{'//'}</span>
                <span>{place.accessPointLabel[language]}</span>
              </>
            )}
            {offlineSyncedAt && (
              <span className="ml-auto bg-[#bbedd9] text-[#003729] px-2 py-0.5 rounded-[2px] font-bold">
                Offline copy
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="font-tamil text-[28px] md:text-[32px] font-semibold tracking-[-0.6px] text-[#1c1c1a] leading-[40px]">
              {language === 'ta' ? place.name.ta : place.name.en}
            </h1>
            <span className="text-[18px] md:text-[20px] text-[#5c5f5a]">
              {language === 'ta' ? place.name.en : place.name.ta}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {place.facets.map((facet) => (
              <FacetBadge key={facet} facet={facet} lang={language} showDot />
            ))}
            <AccessBadge status={place.accessStatus} lang={language} size="md" />
            <span className="bg-[#f0edea] px-2.5 py-1 rounded-[4px] font-mono text-[11px] text-[#1e4e3f] flex items-center gap-1.5">
              <img src="/assets/figma/v2/s6-imgContainer2.svg" alt="" width={9} height={11} />
              <span>
                {language === 'ta'
                  ? `கடைசி சரிபார்ப்பு ${verifiedDate} — ${place.verifiedBy}`
                  : `Verified ${verifiedDate} by ${place.verifiedBy}`}
              </span>
            </span>
          </div>
        </header>

        {/* SECTION 2: ONE-LINE HOOK */}
        <section>
          <p className="italic text-[16px] leading-[26px] text-[#5c5f5a] max-w-[686px]">
            &ldquo;{place.summary[language] || place.summary.en}&rdquo;
          </p>
        </section>

        {/* SECTION 3: HERO IMAGE (ONLY if licence + attribution exist) */}
        {heroImage && (
          <section className="space-y-2">
            <div className="relative w-full h-[260px] md:h-[360px] rounded-[6px] overflow-hidden bg-[#ebe8e4] border border-[#e5e2de]">
              <img
                src={heroImage.url}
                alt={place.name[language] || place.name.en}
                className="w-full h-full object-cover"
              />
              {place.accessStatus !== 'RESTRICTED' && (
                <div className="absolute bottom-3 right-3 bg-[#1c1c1a]/80 text-white px-2.5 py-1 rounded-[2px] font-mono text-[11px]">
                  LAT {place.accessPoint.lat.toFixed(4)}° N · LON {place.accessPoint.lon.toFixed(4)}° E
                </div>
              )}
            </div>
            <p className="font-mono text-[11px] text-[#5c5f5a]">
              Photo: {heroImage.attribution} · {heroImage.license}
            </p>
          </section>
        )}

        {/* SECTION 4: ACTION BAR + 3-SLOT STAT ROW */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[42px] px-4 rounded-[4px] bg-[#003729] hover:bg-[#1e4e3f] text-white text-[12px] font-semibold uppercase tracking-[0.6px] inline-flex items-center gap-2 no-underline"
              >
                <span>{language === 'ta' ? 'வரைபடத்தில் திற' : 'OPEN IN MAPS'}</span>
              </a>
            ) : (
              <span className="h-[42px] px-4 rounded-[4px] bg-[#ebe8e4] text-[#5c5f5a] text-[12px] font-mono uppercase inline-flex items-center">
                RESTRICTED — NO PUBLIC ROUTE
              </span>
            )}

            <button
              type="button"
              onClick={handleToggleSave}
              className={`h-[42px] px-4 rounded-[4px] border text-[12px] font-semibold uppercase tracking-[0.6px] cursor-pointer ${
                saved
                  ? 'bg-[#bbedd9] border-[#003729] text-[#003729]'
                  : 'bg-white border-[#e5e2de] text-[#1c1c1a] hover:bg-[#f6f3ef]'
              }`}
            >
              {saved ? (language === 'ta' ? 'சேமிக்கப்பட்டது' : 'SAVED') : language === 'ta' ? 'சேமி' : 'SAVE'}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="h-[42px] px-4 rounded-[4px] border border-[#e5e2de] bg-white hover:bg-[#f6f3ef] text-[#1c1c1a] text-[12px] font-semibold uppercase tracking-[0.6px] cursor-pointer"
            >
              {language === 'ta' ? 'பகிர்' : 'SHARE'}
            </button>

            <button
              type="button"
              onClick={() => setIsCorrectionOpen(true)}
              className="h-[42px] px-4 rounded-[4px] border border-[#ba1a1a]/30 bg-[#ffdad6]/30 hover:bg-[#ffdad6]/60 text-[#93000a] text-[12px] font-semibold uppercase tracking-[0.6px] cursor-pointer ml-auto"
            >
              {language === 'ta' ? 'இது தவறு' : 'THIS IS WRONG'}
            </button>
          </div>

          <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-4 py-2.5 font-mono text-[11px] text-[#5c5f5a]">
            {language === 'ta'
              ? 'தூரம் நகர மையத்திலிருந்து அணுகல் புள்ளி வரை. நேரம் ஓட்டும் நேரம் மட்டும்.'
              : 'Distance is town centre to access point. Times are driving only.'}
          </div>

          {/* 3-Slot Stat Row (always 3 slots; UNKNOWN in grey when missing) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-[#e5e2de] rounded-[4px] p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a] mb-1">
                {primaryTown ? `${primaryTown.name[language]} → ACCESS` : 'TOWN → ACCESS'}
              </p>
              <p
                className={`text-[18px] font-semibold ${
                  primaryTown ? 'text-[#1c1c1a]' : 'text-[#8c918d] font-mono'
                }`}
              >
                {primaryTown ? `${primaryTown.roadKm} km` : 'UNKNOWN'}
              </p>
            </div>

            <div className="bg-white border border-[#e5e2de] rounded-[4px] p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a] mb-1">
                {language === 'ta' ? 'பயண நேரம்' : 'DRIVE TIME'}
              </p>
              <p
                className={`text-[18px] font-semibold ${
                  primaryTown ? 'text-[#1c1c1a]' : 'text-[#8c918d] font-mono'
                }`}
              >
                {primaryTown ? `${primaryTown.driveMinutes} min` : 'UNKNOWN'}
              </p>
            </div>

            <div className="bg-white border border-[#e5e2de] rounded-[4px] p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a] mb-1">
                {language === 'ta' ? 'கடைசி மைல்' : 'LAST MILE'}
              </p>
              <p
                className={`text-[18px] font-semibold ${
                  place.lastMile.km !== null || lastMileSurfaceLabel
                    ? 'text-[#1c1c1a]'
                    : 'text-[#8c918d] font-mono'
                }`}
              >
                {place.lastMile.km !== null
                  ? `${place.lastMile.km} km${lastMileSurfaceLabel ? ` · ${lastMileSurfaceLabel}` : ''}`
                  : lastMileSurfaceLabel ?? 'UNKNOWN'}
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 5: THE STORY */}
        <section className="space-y-2 max-w-[686px]">
          <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
            {language === 'ta' ? 'பின்னணி கதை' : 'The Story'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#5c5f5a] ml-1">
                / பின்னணி கதை
              </span>
            )}
          </h2>
          <p className="text-[15px] leading-[1.75] text-[#1c1c1a] font-tamil">
            {place.story[language] || place.story.en || 'No summary story recorded yet.'}
          </p>
        </section>

        {/* SECTION 6: WHAT IS DOCUMENTED (claims with source + grade chip) */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[#e5e2de] pb-2">
            <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
              {language === 'ta' ? 'ஆவணப்படுத்தப்பட்டவை' : 'What is documented'}{' '}
              {language === 'en' && (
                <span className="font-tamil text-[15px] font-normal text-[#5c5f5a] ml-1">
                  / ஆவணப்படுத்தப்பட்டவை
                </span>
              )}
            </h2>
            <span className="font-mono text-[11px] uppercase text-[#5c5f5a]">
              RECORD ACCREDITATION
            </span>
          </div>

          {place.body.documented?.[language] && (
            <p className="text-[14px] leading-[1.75] text-[#404945] max-w-[686px] font-tamil">
              {place.body.documented[language]}
            </p>
          )}

          {documentedClaims.length > 0 ? (
            <div className="bg-white border border-[#e5e2de] rounded-[6px] divide-y divide-[#e5e2de]">
              {documentedClaims.map((claim) => {
                const src = claim.sourceId ? sourceById.get(claim.sourceId) : null;
                if (!src) return null;
                return (
                  <div key={claim.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a]">
                        {src.kind} · {src.title}
                      </p>
                      <p className="text-[14px] leading-[1.75] text-[#1c1c1a] font-tamil">
                        {claim.statement[language] || claim.statement.en}
                      </p>
                    </div>
                    <GradeBadge grade={src.grade} prefix={null} />
                  </div>
                );
              })}
            </div>
          ) : (
            !place.body.documented?.[language] && (
              <p className="font-mono text-[12px] text-[#8c918d]">
                UNKNOWN — No source-attributed claims recorded.
              </p>
            )
          )}
        </section>

        {/* SECTION 7: WHAT IS TOLD (Lore, tinted block, always attributed) */}
        {(loreClaims.length > 0 || place.body.lore?.[language]) && (
          <section className="bg-[#e4eee9]/60 border-l-4 border-[#003729] rounded-r-[6px] p-5 space-y-2.5">
            <h2 className="italic text-[16px] font-semibold text-[#1c1c1a]">
              {language === 'ta' ? 'கூறப்படுபவை' : 'What is told'}{' '}
              {language === 'en' && (
                <span className="font-tamil not-italic text-[14px] font-normal text-[#5c5f5a] ml-1">
                  / கூறப்படுபவை
                </span>
              )}
            </h2>
            {place.body.lore?.[language] && (
              <p className="text-[14px] leading-[1.75] text-[#1c1c1a] font-tamil">
                {place.body.lore[language]}
              </p>
            )}
            {loreClaims.map((claim) => {
              const src = claim.sourceId ? sourceById.get(claim.sourceId) : null;
              if (!src) return null;
              return (
                <div key={claim.id} className="space-y-1 pt-1">
                  <p className="text-[14px] leading-[1.75] text-[#1c1c1a] font-tamil">
                    {claim.statement[language] || claim.statement.en}
                  </p>
                  <p className="font-mono text-[11px] text-[#5c5f5a]">
                    Source: {src.title} (Grade {src.grade})
                  </p>
                </div>
              );
            })}
          </section>
        )}

        {/* SECTION 8: GETTING THERE */}
        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
            {language === 'ta' ? 'அங்கு செல்வது எப்படி' : 'Getting there'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#5c5f5a] ml-1">
                / அங்கு செல்வது எப்படி
              </span>
            )}
          </h2>
          <div className="bg-white border border-[#e5e2de] rounded-[6px] p-5 space-y-4 text-[14px]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a] mb-1">
                ROUTE &amp; ACCESS POINT
              </p>
              <p className="text-[#1c1c1a] leading-[1.7] font-tamil">
                {place.body.gettingThere?.[language] ||
                  place.accessPointLabel[language] ||
                  'UNKNOWN'}
              </p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a] mb-1">
                LAST MILE
              </p>
              <p className="text-[#1c1c1a] leading-[1.7] font-tamil">
                {place.lastMile.note?.[language] ||
                  (place.lastMile.km !== null
                    ? `${place.lastMile.km} km ${lastMileSurfaceLabel ?? ''} (${place.lastMile.minutes ?? '?'} min)`
                    : 'UNKNOWN')}
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 9: WHERE TO BASE YOURSELF */}
        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
            {language === 'ta' ? 'எங்கு தங்கலாம்' : 'Where to base yourself'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#5c5f5a] ml-1">
                / எங்கு தங்கலாம்
              </span>
            )}
          </h2>

          {place.baseTowns.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {place.baseTowns.slice(0, 3).map((town) => (
                <div
                  key={town.slug}
                  className="bg-white border border-[#e5e2de] rounded-[6px] p-4 space-y-2"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-[15px] text-[#1c1c1a]">
                    <img src="/assets/figma/v2/s6-imgContainer3.svg" alt="" width={11} height={13} />
                    <span>{town.name[language] || town.name.en}</span>
                  </div>
                  <p className="font-mono text-[12px] text-[#1e4e3f]">
                    {town.roadKm} km · {town.driveMinutes} min
                  </p>
                  <p className="text-[13px] text-[#404945] leading-[20px] font-tamil">
                    {town.character[language] || town.character.en}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {town.services.slice(0, 4).map((svc) => (
                      <span
                        key={svc}
                        className="px-1.5 py-0.5 rounded-[2px] bg-[#f6f3ef] font-mono text-[10px] text-[#5c5f5a]"
                      >
                        {SERVICE_META[svc]?.[language] ?? svc}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-mono text-[12px] text-[#8c918d]">
              UNKNOWN — No eligible base towns matched in matrix.
            </p>
          )}
        </section>

        {/* SECTION 10: PRACTICAL */}
        <section className="space-y-3">
          <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
            {language === 'ta' ? 'நடைமுறை தகவல்' : 'Practical'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#5c5f5a] ml-1">
                / நடைமுறை தகவல்
              </span>
            )}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a]">HOURS</p>
              <p className={`text-[15px] font-semibold ${hoursText === 'UNKNOWN' ? 'text-[#8c918d] font-mono' : 'text-[#1c1c1a]'}`}>
                {hoursText}
              </p>
              {place.accessWindow.closedDays && (
                <p className="text-[12px] text-[#5c5f5a]">Closed: {place.accessWindow.closedDays}</p>
              )}
            </div>

            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a]">
                ENTRY &amp; PERMIT
              </p>
              <p className="text-[15px] font-semibold text-[#1c1c1a]">
                {place.accessWindow.permitRequired
                  ? language === 'ta'
                    ? 'அனுமதி தேவை'
                    : 'Permit Required'
                  : language === 'ta'
                    ? 'பொது அனுமதி'
                    : 'No Prior Permit Listed'}
              </p>
              {place.accessWindow.permitNote?.[language] && (
                <p className="text-[12px] text-[#5c5f5a] font-tamil">
                  {place.accessWindow.permitNote[language]}
                </p>
              )}
            </div>

            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a]">SEASON</p>
              <p className={`text-[15px] font-semibold ${seasonText === 'UNKNOWN' ? 'text-[#8c918d] font-mono' : 'text-[#1c1c1a]'}`}>
                {seasonText}
              </p>
            </div>

            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-4 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.6px] text-[#5c5f5a]">
                NIGHT TRANSIT &amp; NOTES
              </p>
              <p className="text-[14px] font-semibold text-[#1c1c1a]">
                {place.accessWindow.nightDrivingBanned
                  ? language === 'ta'
                    ? 'இரவுப் பயணம் தடை'
                    : 'Night Driving Banned'
                  : language === 'ta'
                    ? 'நடைமுறை வழிகாட்டி'
                    : 'Standard Ghat Caution'}
              </p>
              {place.body.practical?.[language] && (
                <p className="text-[12px] text-[#5c5f5a] font-tamil">
                  {place.body.practical[language]}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 11: SENSITIVITY NOTE (required when culturalStatus != SECULAR or carryingCapacityNote set) */}
        {(place.culturalStatus !== 'SECULAR' || place.carryingCapacityNote) && (
          <section className="bg-[#fef3c7]/70 border border-[#fde68a] rounded-[6px] p-4 space-y-1">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.6px] text-[#92400e]">
              SENSITIVITY &amp; ECOLOGICAL PROTOCOL · {place.culturalStatus}
            </p>
            <p className="text-[13px] leading-[22px] text-[#1c1c1a] font-tamil">
              {place.carryingCapacityNote?.[language] ||
                (language === 'ta'
                  ? 'இது பண்பாட்டு / சுற்றுச்சூழல் முக்கியத்துவம் வாய்ந்த இடம். உள்ளூர் விதிகளை மதிக்கவும்.'
                  : 'Culturally or ecologically sensitive corridor. Follow posted forest and local community rules.')}
            </p>
          </section>
        )}

        {/* SECTION 12: ARCHIVAL SOURCES & VERIFICATION */}
        <section className="space-y-4 pt-2">
          <div className="flex items-baseline justify-between border-b border-[#e5e2de] pb-2">
            <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
              {language === 'ta' ? 'மூல ஆவணங்கள்' : 'Archival Sources & Verification'}
            </h2>
            <span className="font-mono text-[11px] uppercase text-[#5c5f5a]">AUDITED RECORD</span>
          </div>

          <div className="bg-white border border-[#e5e2de] rounded-[6px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#f6f3ef] border-b border-[#e5e2de] font-mono text-[11px] uppercase text-[#5c5f5a]">
                  <th className="py-2.5 px-4">Citation Document</th>
                  <th className="py-2.5 px-4">Authority / Kind</th>
                  <th className="py-2.5 px-4 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2de]">
                {place.sources.length > 0 ? (
                  place.sources.map((src) => (
                    <tr key={src.id}>
                      <td className="py-3 px-4 font-medium text-[#1c1c1a]">
                        {src.url ? (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#003729] hover:underline"
                          >
                            {src.title}
                          </a>
                        ) : (
                          src.title
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#5c5f5a]">{src.kind}</td>
                      <td className="py-3 px-4 text-right">
                        <GradeBadge grade={src.grade} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-4 px-4 font-mono text-[12px] text-[#8c918d]">
                      UNKNOWN — No archival citations listed.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[12px] font-mono text-[#5c5f5a]">
            <span>
              Last verified {verifiedDate} by {place.verifiedBy} ·{' '}
              <span className="font-tamil">
                கடைசி சரிபார்ப்பு {verifiedDate} — {place.verifiedBy}
              </span>
            </span>
            <div className="flex items-center gap-4">
              <Link href="/method" className="text-[#003729] underline">
                {language === 'ta' ? 'ஆய்வு முறை' : 'How we verify'}
              </Link>
              <button
                type="button"
                onClick={() => setIsCorrectionOpen(true)}
                className="text-[#93000a] font-semibold underline cursor-pointer"
              >
                This is wrong / இது தவறு
              </button>
            </div>
          </div>
        </section>
      </article>

      {/* Mobile Sticky Action Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-sm border-t border-[#e5e2de] px-3 py-2 flex items-center gap-2">
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 h-[40px] rounded-[4px] bg-[#003729] text-white text-[11px] font-semibold uppercase flex items-center justify-center no-underline"
          >
            Open in maps
          </a>
        )}
        <button
          type="button"
          onClick={handleToggleSave}
          className="h-[40px] px-3 rounded-[4px] border border-[#e5e2de] bg-white text-[11px] font-semibold uppercase"
        >
          {saved ? 'Saved' : 'Save'}
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="h-[40px] px-3 rounded-[4px] border border-[#e5e2de] bg-white text-[11px] font-semibold uppercase"
        >
          Share
        </button>
        <button
          type="button"
          onClick={() => setIsCorrectionOpen(true)}
          className="h-[40px] px-3 rounded-[4px] border border-[#ba1a1a]/30 text-[#93000a] text-[11px] font-semibold uppercase"
        >
          Wrong?
        </button>
      </div>

      <CorrectionModal
        isOpen={isCorrectionOpen}
        onClose={() => setIsCorrectionOpen(false)}
        placeSlug={place.slug}
        placeName={place.name[language] || place.name.en}
        language={language}
        onSubmitted={(msg) => showToast(msg)}
      />
    </AppShell>
  );
}
