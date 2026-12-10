'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { AccessBadge, FacetBadge, GradeBadge } from '@/components/ui/Badges';
import { CorrectionModal } from '@/components/place/CorrectionModal';
import { ArrivalPanel } from '@/components/place/ArrivalPanel';
import { PlaceSafetyPanel } from '@/components/place/PlaceSafetyPanel';
import { PlaceThumbnail } from '@/components/place/PlaceThumbnail';
import { ShareCardModal } from '@/components/place/ShareCardModal';
import { api, ApiError } from '@/lib/api-client';
import { isPlaceSaved, toggleSavedPlace } from '@/lib/saved';
import { googleMapsDirectionsUrl } from '@/lib/maps/directions';
import { getCachedDossier } from '@/lib/offline-pack';
import { LAST_MILE_META, SERVICE_META } from '@/lib/taxonomy';
import { useAppStore, type Dossier, type PreferenceDto } from '@/lib/store';

export const dynamic = 'force-dynamic';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function PlaceDossierPage() {
  const params = useParams();
  const slug = String(params.slug ?? '');
  const { language, liveUserLocation } = useAppStore();

  const [place, setPlace] = useState<Dossier | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [statusError, setStatusError] = useState<'404' | '410' | 'offline_missing' | 'error' | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<string | null>(null);

  const [saved, setSaved] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isCorrectionOpen, setIsCorrectionOpen] = useState(false);
  const [prefs, setPrefs] = useState<PreferenceDto | null>(null);
  const [isCheckingIn, setIsCheckingIn] = useState(false);
  const [isShareCardOpen, setIsShareCardOpen] = useState(false);

  useEffect(() => {
    setSaved(isPlaceSaved(slug));
    // Load preferences to check Telegram link status
    api.getPreferences().then(setPrefs).catch(() => {});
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
  const distanceLabel = primaryTown
    ? {
        en: `${primaryTown.name.en} · ${primaryTown.roadKm} km · ${primaryTown.driveMinutes} min`,
        ta: `${primaryTown.name.ta} · ${primaryTown.roadKm} கி.மீ · ${primaryTown.driveMinutes} நிமிடம்`,
      }
    : null;
  const verifiedDate = place.lastVerifiedAt
    ? new Date(place.lastVerifiedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'UNKNOWN';

  const confidenceLabel = (conf: 'SOURCED' | 'PARTIAL' | 'UNVERIFIED', lang: 'en' | 'ta') => {
    if (conf === 'SOURCED') return lang === 'ta' ? 'ஆதாரம் பெற்றது' : 'Sourced';
    if (conf === 'PARTIAL') return lang === 'ta' ? 'பகுதி ஆதாரம்' : 'Partly sourced';
    return lang === 'ta' ? 'சரிபார்க்கப்படாத வழிகாட்டி' : 'Unverified lead';
  };
  const confidenceColor = (conf: 'SOURCED' | 'PARTIAL' | 'UNVERIFIED') =>
    conf === 'SOURCED' ? 'text-[#1d7a4c]' : 'text-[#8e2c1b]';
  const confidenceIcon = (conf: 'SOURCED' | 'PARTIAL' | 'UNVERIFIED') =>
    conf === 'SOURCED' ? (
      <img src="/assets/figma/v2/s6-imgContainer2.svg" alt="" width={9} height={11} />
    ) : (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 20 20">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 001.414-1.414L10 8.586 8.707 7.293z" />
      </svg>
    );

  const mapsUrl =
    place.accessStatus !== 'RESTRICTED'
      ? googleMapsDirectionsUrl({
          origin: liveUserLocation
            ? { lat: liveUserLocation.lat, lon: liveUserLocation.lon }
            : null,
          destination: place.accessPoint,
        })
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

  const handleCheckIn = async () => {
    if (!place || !liveUserLocation || isCheckingIn) return;
    if (!prefs?.telegram.linked) {
      showToast(language === 'ta' ? 'டெலிகிராம் இணைக்கப்படவில்லை.' : 'Telegram not linked.');
      return;
    }

    setIsCheckingIn(true);
    try {
      const res = await api.telegramArrival({
        placeId: place.slug,
        lat: liveUserLocation.lat,
        lon: liveUserLocation.lon,
        source: 'PWA',
        trigger: 'MANUAL_CHECKIN',
      });
      if (res.sent) {
        showToast(language === 'ta' ? 'வருகை அனுப்பப்பட்டது!' : 'Arrival shared to Telegram!');
      } else {
        showToast(language === 'ta' ? 'அனுப்ப முடியவில்லை: ' + res.reason : 'Failed: ' + res.reason);
      }
    } catch (err) {
      showToast(language === 'ta' ? 'பிழை ஏற்பட்டது.' : 'Error occurred.');
    } finally {
      setIsCheckingIn(false);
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
          className="fixed bottom-20 md:bottom-6 right-6 z-50 bg-[#153e31] text-[#faf8f4] px-4 py-2.5 rounded-[10px] atlas-shadow-float text-[13px] font-medium"
        >
          {toastMsg}
        </div>
      )}

      <article className="max-w-[880px] mx-auto px-4 md:px-12 py-8 md:py-12 space-y-9 pb-24 md:pb-14">
        {/* SECTION 1: HEADER */}
        <header className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tracking-[0.04em] uppercase text-[#525650]">
            <span>FIELD DOSSIER</span>
            <span>{'//'}</span>
            <span className="font-semibold text-[#153e31]">REF: {place.slug.toUpperCase()}</span>
            {place.accessPointLabel[language] && (
              <>
                <span>{'//'}</span>
                <span>{place.accessPointLabel[language]}</span>
              </>
            )}
            {offlineSyncedAt && (
              <span className="ml-auto bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] px-2.5 py-0.5 rounded-full font-semibold">
                Offline copy
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h1 className={`text-[30px] md:text-[36px] font-semibold tracking-[-0.02em] text-[#181917] leading-[1.2] ${language === 'ta' ? 'font-tamil' : 'font-display'}`}>
              {language === 'ta' ? place.name.ta : place.name.en}
            </h1>
            <span className={`text-[18px] md:text-[21px] text-[#525650] ${language === 'ta' ? '' : 'font-tamil'}`}>
              {language === 'ta' ? place.name.en : place.name.ta}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {place.facets.map((facet) => (
              <FacetBadge key={facet} facet={facet} lang={language} showDot />
            ))}
            <AccessBadge status={place.accessStatus} lang={language} size="md" />
            <span className={`bg-[#f2efe9] border border-[#e6e1d8] px-3 py-1 rounded-full text-[11.5px] font-medium flex items-center gap-1.5 tabular-nums ${confidenceColor(place.confidence)}`}>
              {confidenceIcon(place.confidence)}
              <span>
                {language === 'ta'
                  ? `${confidenceLabel(place.confidence, 'ta')} · ${verifiedDate} · ஆசிரியர் மேசை`
                  : `${confidenceLabel(place.confidence, 'en')} · ${verifiedDate} · editorial desk`}
              </span>
            </span>
          </div>
        </header>

        {/* SECTION 2: ONE-LINE HOOK */}
        <section>
          <p className="font-display italic text-[17px] md:text-[18px] leading-[1.65] text-[#525650] max-w-[686px]">
            &ldquo;{place.summary[language] || place.summary.en}&rdquo;
          </p>
        </section>

        {/* SECTION 3: HERO IMAGE */}
        <section className="space-y-2.5">
          <div className="relative w-full h-[260px] md:h-[380px] rounded-[16px] overflow-hidden bg-[#eae6de] border border-[#e6e1d8] atlas-shadow-card flex items-center justify-center">
            <PlaceThumbnail
              src={heroImage?.url}
              slug={place.slug}
              name={place.name.en}
              lat={place.accessPoint.lat}
              lon={place.accessPoint.lon}
              facets={place.facets}
              alt={place.name[language] || place.name.en}
              className="w-full h-full object-cover"
            />
            {place.accessStatus !== 'RESTRICTED' && (
              <div className="absolute bottom-3.5 right-3.5 bg-[#181917]/80 backdrop-blur-sm text-[#faf8f4] px-3 py-1 rounded-[8px] font-mono text-[11px] tabular-nums">
                LAT {place.accessPoint.lat.toFixed(4)}° N · LON {place.accessPoint.lon.toFixed(4)}° E
              </div>
            )}
          </div>
          {heroImage && (
            <p className="font-mono text-[11px] text-[#7d8179]">
              Photo: {heroImage.attribution} · {heroImage.license}
            </p>
          )}
        </section>

        {/* SECTION 4: ACTION BAR + 3-SLOT STAT ROW */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {mapsUrl ? (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[44px] px-5 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12.5px] font-semibold tracking-[0.02em] inline-flex items-center gap-2 no-underline transition-all duration-200 atlas-ease atlas-shadow-sm"
              >
                <span>{language === 'ta' ? 'வரைபடத்தில் திற' : 'Open in Maps'}</span>
              </a>
            ) : (
              <span className="h-[44px] px-5 rounded-[10px] bg-[#eae6de] text-[#525650] text-[12px] font-mono uppercase inline-flex items-center">
                RESTRICTED — NO PUBLIC ROUTE
              </span>
            )}

            <button
              type="button"
              onClick={handleToggleSave}
              className={`h-[44px] px-4.5 rounded-[10px] border text-[12.5px] font-semibold cursor-pointer transition-all duration-200 atlas-ease ${
                saved
                  ? 'bg-[#e1ede7] border-[#153e31] text-[#153e31]'
                  : 'bg-white border-[#e6e1d8] text-[#181917] hover:bg-[#f2efe9]'
              }`}
            >
              {saved ? (language === 'ta' ? 'சேமிக்கப்பட்டது' : 'Saved') : language === 'ta' ? 'சேமி' : 'Save'}
            </button>

            <button
              type="button"
              onClick={() => setIsShareCardOpen(true)}
              className="h-[44px] px-4.5 rounded-[10px] border border-[#e6e1d8] bg-white hover:bg-[#f2efe9] text-[#181917] text-[12.5px] font-semibold cursor-pointer transition-all duration-200 atlas-ease"
            >
              {language === 'ta' ? 'பகிர் அட்டை' : 'Share card'}
            </button>

            {prefs?.telegram.linked && liveUserLocation && (
              <button
                type="button"
                onClick={handleCheckIn}
                disabled={isCheckingIn}
                className={`h-[44px] px-4.5 rounded-[10px] border text-[12.5px] font-semibold cursor-pointer transition-all duration-200 atlas-ease ${
                  isCheckingIn
                    ? 'bg-[#eae6de] border-[#e6e1d8] text-[#525650] cursor-wait'
                    : 'bg-[#153e31] border-[#153e31] text-[#faf8f4] hover:bg-[#0e2c22] atlas-shadow-sm'
                }`}
              >
                {isCheckingIn
                  ? (language === 'ta' ? 'அனுப்புகிறது…' : 'Sending…')
                  : language === 'ta'
                    ? 'வருகை பகிர்'
                    : 'Share Arrival'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCorrectionOpen(true)}
              className="h-[44px] px-4.5 rounded-[10px] border border-[#f2c6bc] bg-[#fbe9e5]/55 hover:bg-[#fbe9e5] text-[#8e2c1b] text-[12.5px] font-semibold cursor-pointer ml-auto transition-all duration-200 atlas-ease"
            >
              {language === 'ta' ? 'இது தவறு' : 'This is wrong'}
            </button>
          </div>

          <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] px-4 py-2.5 text-[12px] text-[#525650]">
            {language === 'ta'
              ? 'தூரம் நகர மையத்திலிருந்து அணுகல் புள்ளி வரை. நேரம் ஓட்டும் நேரம் மட்டும்.'
              : 'Distance is town centre to access point. Times are driving only.'}
          </div>

          {/* 3-Slot Stat Row (always 3 slots; UNKNOWN in grey when missing) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179] mb-1">
                {primaryTown ? `${primaryTown.name[language]} → ACCESS` : 'TOWN → ACCESS'}
              </p>
              <p
                className={`text-[20px] font-semibold tabular-nums ${
                  primaryTown ? 'text-[#181917]' : 'text-[#7d8179] font-mono text-[16px]'
                }`}
              >
                {primaryTown ? `${primaryTown.roadKm} km` : 'UNKNOWN'}
              </p>
            </div>

            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179] mb-1">
                {language === 'ta' ? 'பயண நேரம்' : 'DRIVE TIME'}
              </p>
              <p
                className={`text-[20px] font-semibold tabular-nums ${
                  primaryTown ? 'text-[#181917]' : 'text-[#7d8179] font-mono text-[16px]'
                }`}
              >
                {primaryTown ? `${primaryTown.driveMinutes} min` : 'UNKNOWN'}
              </p>
            </div>

            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179] mb-1">
                {language === 'ta' ? 'கடைசி மைல்' : 'LAST MILE'}
              </p>
              <p
                className={`text-[20px] font-semibold tabular-nums ${
                  place.lastMile.km !== null || lastMileSurfaceLabel
                    ? 'text-[#181917]'
                    : 'text-[#7d8179] font-mono text-[16px]'
                }`}
              >
                {place.lastMile.km !== null
                  ? `${place.lastMile.km} km${lastMileSurfaceLabel ? ` · ${lastMileSurfaceLabel}` : ''}`
                  : lastMileSurfaceLabel ?? 'UNKNOWN'}
              </p>
            </div>
          </div>
        </section>

        <PlaceSafetyPanel
          lat={place.accessPoint.lat}
          lon={place.accessPoint.lon}
          language={language}
          origin={liveUserLocation}
        />

        <ArrivalPanel
          place={place}
          language={language}
          prefs={prefs}
          onToast={showToast}
        />

        {/* SECTION 5: THE STORY */}
        <section className="space-y-2.5 max-w-[686px]">
          <h2 className="font-display text-[22px] font-semibold text-[#181917]">
            {language === 'ta' ? 'பின்னணி கதை' : 'The Story'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#525650] ml-1">
                / பின்னணி கதை
              </span>
            )}
          </h2>
          <p className={`text-[15.5px] leading-[1.75] text-[#181917] ${language === 'ta' ? 'font-tamil' : ''}`}>
            {place.story[language] || place.story.en || 'No summary story recorded yet.'}
          </p>
        </section>

        {/* SECTION 6: WHAT IS DOCUMENTED (claims with source + grade chip) */}
        <section className="space-y-3.5">
          <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2.5">
            <h2 className="font-display text-[22px] font-semibold text-[#181917]">
              {language === 'ta' ? 'ஆவணப்படுத்தப்பட்டவை' : 'What is documented'}{' '}
              {language === 'en' && (
                <span className="font-tamil text-[15px] font-normal text-[#525650] ml-1">
                  / ஆவணப்படுத்தப்பட்டவை
                </span>
              )}
            </h2>
            <span className="font-mono text-[10.5px] uppercase text-[#7d8179]">
              RECORD ACCREDITATION
            </span>
          </div>

          {place.body.documented?.[language] && (
            <p className={`text-[15px] leading-[1.75] text-[#41453f] max-w-[686px] ${language === 'ta' ? 'font-tamil' : ''}`}>
              {place.body.documented[language]}
            </p>
          )}

          {documentedClaims.length > 0 ? (
            <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm divide-y divide-[#e6e1d8] overflow-hidden">
              {documentedClaims.map((claim) => {
                const src = claim.sourceId ? sourceById.get(claim.sourceId) : null;
                if (!src) return null;
                return (
                  <div key={claim.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#7d8179]">
                        {src.kind} · {src.title}
                      </p>
                      <p className={`text-[14.5px] leading-[1.7] text-[#181917] ${language === 'ta' ? 'font-tamil' : ''}`}>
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
              <p className="font-mono text-[12px] text-[#7d8179]">
                UNKNOWN — No source-attributed claims recorded.
              </p>
            )
          )}
        </section>

        {/* SECTION 7: WHAT IS TOLD (Lore, tinted block, always attributed) */}
        {(loreClaims.length > 0 || place.body.lore?.[language]) && (
          <section className="bg-[#e1ede7]/65 border-l-4 border-[#153e31] rounded-r-[12px] p-5 sm:p-6 space-y-2.5">
            <h2 className="font-display italic text-[18px] font-semibold text-[#181917]">
              {language === 'ta' ? 'கூறப்படுபவை' : 'What is told'}{' '}
              {language === 'en' && (
                <span className="font-tamil not-italic text-[14px] font-normal text-[#525650] ml-1">
                  / கூறப்படுபவை
                </span>
              )}
            </h2>
            {place.body.lore?.[language] && (
              <p className={`text-[14.5px] leading-[1.75] text-[#181917] ${language === 'ta' ? 'font-tamil' : ''}`}>
                {place.body.lore[language]}
              </p>
            )}
            {loreClaims.map((claim) => {
              const src = claim.sourceId ? sourceById.get(claim.sourceId) : null;
              if (!src) return null;
              return (
                <div key={claim.id} className="space-y-1 pt-1">
                  <p className={`text-[14.5px] leading-[1.75] text-[#181917] ${language === 'ta' ? 'font-tamil' : ''}`}>
                    {claim.statement[language] || claim.statement.en}
                  </p>
                  <p className="font-mono text-[11px] text-[#525650]">
                    Source: {src.title} (Grade {src.grade})
                  </p>
                </div>
              );
            })}
          </section>
        )}

        {/* SECTION 8: GETTING THERE */}
        <section className="space-y-3.5">
          <h2 className="font-display text-[22px] font-semibold text-[#181917]">
            {language === 'ta' ? 'அங்கு செல்வது எப்படி' : 'Getting there'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#525650] ml-1">
                / அங்கு செல்வது எப்படி
              </span>
            )}
          </h2>
          <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-5 sm:p-6 space-y-4 text-[14.5px]">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179] mb-1">
                ROUTE &amp; ACCESS POINT
              </p>
              <p className={`text-[#181917] leading-[1.7] ${language === 'ta' ? 'font-tamil' : ''}`}>
                {place.body.gettingThere?.[language] ||
                  place.accessPointLabel[language] ||
                  'UNKNOWN'}
              </p>
            </div>
            <div className="pt-3 border-t border-[#e6e1d8]">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179] mb-1">
                LAST MILE
              </p>
              <p className={`text-[#181917] leading-[1.7] ${language === 'ta' ? 'font-tamil' : ''}`}>
                {place.lastMile.note?.[language] ||
                  (place.lastMile.km !== null
                    ? `${place.lastMile.km} km ${lastMileSurfaceLabel ?? ''} (${place.lastMile.minutes ?? '?'} min)`
                    : 'UNKNOWN')}
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 9: WHERE TO BASE YOURSELF */}
        <section className="space-y-3.5">
          <h2 className="font-display text-[22px] font-semibold text-[#181917]">
            {language === 'ta' ? 'எங்கு தங்கலாம்' : 'Where to base yourself'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#525650] ml-1">
                / எங்கு தங்கலாம்
              </span>
            )}
          </h2>

          {place.baseTowns.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {place.baseTowns.slice(0, 3).map((town) => (
                <div
                  key={town.slug}
                  className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm p-4.5 space-y-2"
                >
                  <div className="flex items-center gap-1.5 font-display font-semibold text-[16px] text-[#181917]">
                    <img src="/assets/figma/v2/s6-imgContainer3.svg" alt="" width={11} height={13} />
                    <span>{town.name[language] || town.name.en}</span>
                  </div>
                  <p className="font-mono text-[12px] text-[#153e31] font-medium tabular-nums">
                    {town.roadKm} km · {town.driveMinutes} min
                  </p>
                  <p className="text-[13px] text-[#41453f] leading-[1.55] font-tamil">
                    {town.character[language] || town.character.en}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {town.services.slice(0, 4).map((svc) => (
                      <span
                        key={svc}
                        className="px-2 py-0.5 rounded-[6px] bg-[#f2efe9] border border-[#e6e1d8] font-mono text-[10px] text-[#525650]"
                      >
                        {SERVICE_META[svc]?.[language] ?? svc}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-mono text-[12px] text-[#7d8179]">
              UNKNOWN — No eligible base towns matched in matrix.
            </p>
          )}
        </section>

        {/* SECTION 10: PRACTICAL */}
        <section className="space-y-3.5">
          <h2 className="font-display text-[22px] font-semibold text-[#181917]">
            {language === 'ta' ? 'நடைமுறை தகவல்' : 'Practical'}{' '}
            {language === 'en' && (
              <span className="font-tamil text-[15px] font-normal text-[#525650] ml-1">
                / நடைமுறை தகவல்
              </span>
            )}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4.5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179]">HOURS</p>
              <p className={`text-[15.5px] font-semibold ${hoursText === 'UNKNOWN' ? 'text-[#7d8179] font-mono' : 'text-[#181917]'}`}>
                {hoursText}
              </p>
              {place.accessWindow.closedDays && (
                <p className="text-[12.5px] text-[#525650]">Closed: {place.accessWindow.closedDays}</p>
              )}
            </div>

            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4.5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179]">
                ENTRY &amp; PERMIT
              </p>
              <p className="text-[15.5px] font-semibold text-[#181917]">
                {place.accessWindow.permitRequired
                  ? language === 'ta'
                    ? 'அனுமதி தேவை'
                    : 'Permit Required'
                  : language === 'ta'
                    ? 'பொது அனுமதி'
                    : 'No Prior Permit Listed'}
              </p>
              {place.accessWindow.permitNote?.[language] && (
                <p className="text-[12.5px] text-[#525650] font-tamil">
                  {place.accessWindow.permitNote[language]}
                </p>
              )}
            </div>

            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4.5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179]">SEASON</p>
              <p className={`text-[15.5px] font-semibold ${seasonText === 'UNKNOWN' ? 'text-[#7d8179] font-mono' : 'text-[#181917]'}`}>
                {seasonText}
              </p>
            </div>

            <div className="bg-white border border-[#e6e1d8] rounded-[12px] atlas-shadow-sm p-4.5 space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#7d8179]">
                NIGHT TRANSIT &amp; NOTES
              </p>
              <p className="text-[15px] font-semibold text-[#181917]">
                {place.accessWindow.nightDrivingBanned
                  ? language === 'ta'
                    ? 'இரவுப் பயணம் தடை'
                    : 'Night Driving Banned'
                  : language === 'ta'
                    ? 'நடைமுறை வழிகாட்டி'
                    : 'Standard Ghat Caution'}
              </p>
              {place.body.practical?.[language] && (
                <p className="text-[12.5px] text-[#525650] font-tamil">
                  {place.body.practical[language]}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* SECTION 11: SENSITIVITY NOTE (required when culturalStatus != SECULAR or carryingCapacityNote set) */}
        {(place.culturalStatus !== 'SECULAR' || place.carryingCapacityNote) && (
          <section className="bg-[#fbf1dc]/80 border border-[#f0dba8] rounded-[12px] p-4.5 space-y-1.5">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.04em] text-[#855108]">
              SENSITIVITY &amp; ECOLOGICAL PROTOCOL · {place.culturalStatus}
            </p>
            <p className="text-[13.5px] leading-[1.65] text-[#181917] font-tamil">
              {place.carryingCapacityNote?.[language] ||
                (language === 'ta'
                  ? 'இது பண்பாட்டு / சுற்றுச்சூழல் முக்கியத்துவம் வாய்ந்த இடம். உள்ளூர் விதிகளை மதிக்கவும்.'
                  : 'Culturally or ecologically sensitive corridor. Follow posted forest and local community rules.')}
            </p>
          </section>
        )}

        {/* SECTION 12: ARCHIVAL SOURCES & VERIFICATION */}
        <section className="space-y-4 pt-2">
          <div className="flex items-baseline justify-between border-b border-[#e6e1d8] pb-2.5">
            <h2 className="font-display text-[22px] font-semibold text-[#181917]">
              {language === 'ta' ? 'மூல ஆவணங்கள்' : 'Archival Sources & Verification'}
            </h2>
            <span className="font-mono text-[10.5px] uppercase text-[#7d8179]">SOURCED RECORD</span>
          </div>

          <div className="bg-white border border-[#e6e1d8] rounded-[14px] atlas-shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13.5px]">
              <thead>
                <tr className="bg-[#f2efe9] border-b border-[#e6e1d8] font-mono text-[10.5px] uppercase text-[#525650]">
                  <th className="py-3 px-4">Citation Document</th>
                  <th className="py-3 px-4">Authority / Kind</th>
                  <th className="py-3 px-4 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6e1d8]">
                {place.sources.length > 0 ? (
                  place.sources.map((src) => (
                    <tr key={src.id} className="hover:bg-[#faf8f4] transition-colors">
                      <td className="py-3.5 px-4 font-medium text-[#181917]">
                        {src.url ? (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#153e31] hover:underline"
                          >
                            {src.title}
                          </a>
                        ) : (
                          src.title
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#525650]">{src.kind}</td>
                      <td className="py-3.5 px-4 text-right">
                        <GradeBadge grade={src.grade} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-4 px-4 font-mono text-[12px] text-[#7d8179]">
                      UNKNOWN — No archival citations listed.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[12px] text-[#525650]">
            <span className="tabular-nums">
              Last source review {verifiedDate} by {place.verifiedBy} · desk review, not an
              independent field audit.{' '}
              <span className="font-tamil">
                கடைசி ஆதார மதிப்பாய்வு {verifiedDate} — {place.verifiedBy}; தனிப்பட்ட கள ஆய்வு அல்ல.
              </span>
            </span>
            <div className="flex items-center gap-4">
              <Link href="/method" className="text-[#153e31] font-medium underline">
                {language === 'ta' ? 'ஆய்வு முறை' : 'How we verify'}
              </Link>
              <button
                type="button"
                onClick={() => setIsCorrectionOpen(true)}
                className="text-[#8e2c1b] font-semibold underline cursor-pointer"
              >
                This is wrong / இது தவறு
              </button>
            </div>
          </div>
        </section>
      </article>

      {/* Mobile Sticky Action Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#faf8f4]/95 backdrop-blur-md border-t border-[#e6e1d8] px-3 py-2.5 flex items-center gap-2">
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 h-[42px] rounded-[10px] bg-[#153e31] text-[#faf8f4] text-[12px] font-semibold flex items-center justify-center no-underline"
          >
            Open in maps
          </a>
        )}
        <button
          type="button"
          onClick={handleToggleSave}
          className="h-[42px] px-3.5 rounded-[10px] border border-[#e6e1d8] bg-white text-[12px] font-semibold"
        >
          {saved ? 'Saved' : 'Save'}
        </button>
        <button
          type="button"
          onClick={() => setIsShareCardOpen(true)}
          className="h-[42px] px-3.5 rounded-[10px] border border-[#e6e1d8] bg-white text-[12px] font-semibold"
        >
          Share
        </button>
        <button
          type="button"
          onClick={() => setIsCorrectionOpen(true)}
          className="h-[42px] px-3.5 rounded-[10px] border border-[#f2c6bc] bg-[#fbe9e5]/60 text-[#8e2c1b] text-[12px] font-semibold"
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

      <ShareCardModal
        isOpen={isShareCardOpen}
        onClose={() => setIsShareCardOpen(false)}
        place={place}
        language={language}
        distanceLabel={distanceLabel}
      />
    </AppShell>
  );
}
