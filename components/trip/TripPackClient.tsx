'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { api, ApiError } from '@/lib/api-client';
import { CORRIDORS } from '@/lib/taxonomy';
import {
  getCachedPack,
  removeCachedPack,
  saveCachedPack,
  type CachedCorridorPack,
} from '@/lib/offline-pack';
import { cacheTripPackPages, evictTripPackPages } from '@/lib/offline-cache';
import { useAppStore, type Dossier, type PackManifest } from '@/lib/store';

interface TripPackClientProps {
  initialCorridor?: string;
}

function formatMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TripPackClient({ initialCorridor = 'coimbatore-valparai' }: TripPackClientProps) {
  const { language } = useAppStore();
  const validInitial = CORRIDORS.some((c) => c.slug === initialCorridor)
    ? initialCorridor
    : CORRIDORS[0].slug;

  const [corridor, setCorridor] = useState(validInitial);
  const [manifest, setManifest] = useState<PackManifest | null>(null);
  const [cachedPack, setCachedPack] = useState<CachedCorridorPack | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);

  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState(() =>
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

  const [downloading, setDownloading] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [storageFreeLabel, setStorageFreeLabel] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(window.navigator.onLine);
    const onOffline = () => setIsOnline(false);
    const onOnline = () => setIsOnline(true);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (est.quota && est.usage !== undefined) {
            const freeGb = ((est.quota - est.usage) / (1024 * 1024 * 1024)).toFixed(1);
            setStorageFreeLabel(`${freeGb} GB free on this device.`);
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const loadCorridor = useCallback(async (slug: string) => {
    setIsLoading(true);
    setErrorMsg(null);
    const local = getCachedPack(slug);
    setCachedPack(local);

    if (typeof window !== 'undefined' && !window.navigator.onLine) {
      setManifest(local?.manifest ?? null);
      setIsLoading(false);
      return;
    }

    try {
      const m = await api.packManifest(slug);
      setManifest(m);
    } catch {
      setManifest(local?.manifest ?? null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCorridor(corridor);
  }, [corridor, loadCorridor]);

  const activeCorridorObj = CORRIDORS.find((c) => c.slug === corridor) ?? CORRIDORS[0];

  const handleDownloadPack = async () => {
    setErrorMsg(null);
    setDownloading(true);
    setProgressPct(5);
    setProgressLabel('Declaring trip window…');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // 1. Declare trip on backend (POST /api/trips)
      let tripId: string | null = null;
      const startIso = new Date(`${startsAt}T06:00:00+05:30`).toISOString();
      const endIso = new Date(`${endsAt}T20:00:00+05:30`).toISOString();
      try {
        const tripRes = await api.createTrip({
          corridor,
          startsAt: startIso,
          endsAt: endIso,
        });
        tripId = tripRes.tripId;
      } catch (err) {
        // A 409 means this device already has a PLANNED trip for the corridor
        // with different dates. The pack itself is still valid, so download it.
        // Other failures (a broken database, rate limit) must not be hidden.
        if (!(err instanceof ApiError) || err.status !== 409) throw err;
      }

      if (controller.signal.aborted) return;

      // 2. Fetch pack manifest
      setProgressPct(15);
      setProgressLabel('Fetching corridor manifest…');
      const m = manifest ?? (await api.packManifest(corridor));
      setManifest(m);

      // 3. Download every dossier in the pack
      const dossiers: Record<string, Dossier> = {};
      const slugs = m.places;
      for (let i = 0; i < slugs.length; i += 1) {
        if (controller.signal.aborted) return;
        const slug = slugs[i];
        setProgressLabel(`PACKET ${i + 1} OF ${slugs.length}: ${slug.toUpperCase()}`);
        try {
          const res = await api.place(slug, language);
          dossiers[slug] = res.place;
        } catch {
          // Skip failed individual fetch while continuing pack
        }
        setProgressPct(20 + Math.round(((i + 1) / Math.max(1, slugs.length)) * 75));
      }

      const totalBytes =
        m.dossiers.reduce((sum, d) => sum + d.bytes, 0) + m.tiles.bytes + m.matrix.bytes;

      // 4. Ask the service worker to cache the HTML shell, dossier pages and
      //    their JS chunks so the pack reopens after a cold start, not only in
      //    the tab that downloaded it.
      setProgressPct(96);
      setProgressLabel('Caching dossier pages for cold start…');
      const offlineCache = await cacheTripPackPages([
        '/trip-pack',
        '/saved',
        '/method',
        '/offline',
        ...m.places.map((slug) => `/place/${slug}`),
      ]);

      const pack: CachedCorridorPack = {
        corridor,
        tripId,
        startsAt: startIso,
        endsAt: endIso,
        syncedAt: new Date().toISOString(),
        bytes: totalBytes,
        manifest: m,
        dossiers,
        offlineReady: offlineCache.supported && offlineCache.cached > 0,
      };

      saveCachedPack(pack);
      setCachedPack(pack);
      setProgressPct(100);
      setProgressLabel(
        pack.offlineReady
          ? 'Pack cached. Dossiers reopen offline.'
          : 'Pack cached in this tab. Cold-start cache needs the production build.',
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to download trip pack.');
      }
    } finally {
      setDownloading(false);
      abortRef.current = null;
    }
  };

  const handleCancelDownload = () => {
    abortRef.current?.abort();
    setDownloading(false);
    setProgressPct(0);
    setProgressLabel('');
  };

  const handleDeletePack = async () => {
    if (cachedPack?.tripId && isOnline) {
      await api.cancelTrip(cachedPack.tripId).catch(() => {});
    }
    if (cachedPack) {
      await evictTripPackPages(cachedPack.manifest.places.map((slug) => `/place/${slug}`));
    }
    removeCachedPack(corridor);
    setCachedPack(null);
  };

  const totalBytes = manifest
    ? manifest.dossiers.reduce((s, d) => s + d.bytes, 0) + manifest.tiles.bytes + manifest.matrix.bytes
    : cachedPack?.bytes ?? 0;
  const dossierCount = manifest?.places.length ?? cachedPack?.manifest.places.length ?? 0;

  // S18 Offline State View
  if (!isOnline) {
    const cachedDossierList = cachedPack ? Object.values(cachedPack.dossiers) : [];
    const syncedDate = cachedPack
      ? new Date(cachedPack.syncedAt).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '—';

    return (
      <AppShell
        activeNav="trip-pack"
        showOfflineBanner
        offlineBannerSubtitle={
          cachedPack
            ? `Showing cached ${activeCorridorObj.label.en} Trip Pack (${formatMb(cachedPack.bytes)}) · Last synced ${syncedDate}`
            : undefined
        }
      >
        <div className="atlas-container py-10 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase text-[#525650]">
                <span>S18</span>
                <span>/</span>
                <span>LOCAL CACHE MANIFEST</span>
                <span>/</span>
                <span>GEOID: IN-TN-CBE</span>
              </div>
              <h1 className="font-display text-[30px] md:text-[34px] font-semibold tracking-[-0.02em] text-[#181917]">
                Offline Field Pack <span className="text-[#525650] font-normal">/</span>{' '}
                <span className="font-tamil text-[22px]">ஆஃப்லைன் களத் தொகுப்பு</span>
              </h1>
              <p className="text-[14.5px] text-[#41453f] max-w-[680px]">
                You are offline. Downloaded dossiers and precomputed drive times reopen from this
                device, including after a cold start when the pack finished caching. Map tiles show
                only the areas you already viewed online.
              </p>
            </div>
            <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-full px-3.5 py-1.5 font-mono text-[11px] uppercase text-[#153e31] font-semibold">
              LOCAL CACHE: {cachedPack ? 'ACTIVE' : 'EMPTY'}
            </div>
          </div>

          {cachedPack ? (
            <>
              {/* Active Local Archive Summary */}
              <div className="bg-white border border-[#e6e1d8] rounded-[16px] atlas-shadow-card p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-[#7d8179]">
                      ACTIVE LOCAL ARCHIVE
                    </p>
                    <h2 className="font-display text-[22px] font-semibold text-[#181917]">
                      {activeCorridorObj.label[language]}
                    </h2>
                  </div>
                  <span className="bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] px-3 py-1 rounded-full font-mono text-[11px] font-semibold uppercase">
                    CACHED · {cachedDossierList.length} DOSSIERS
                    {cachedPack.offlineReady ? ' · COLD START READY' : ' · TAB ONLY'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-4 bg-[#f2efe9] border border-[#e6e1d8] rounded-[12px] p-4">
                  <div>
                    <p className="text-[22px] font-semibold text-[#181917] tabular-nums">
                      {cachedDossierList.length}
                    </p>
                    <p className="font-mono text-[10px] uppercase text-[#525650]">
                      DOSSIERS AVAILABLE
                    </p>
                  </div>
                  <div>
                    <p className="text-[22px] font-semibold text-[#181917] tabular-nums">
                      {formatMb(cachedPack.bytes)}
                    </p>
                    <p className="font-mono text-[10px] uppercase text-[#525650]">LOCAL STORAGE</p>
                  </div>
                  <div>
                    <p className="text-[22px] font-semibold text-[#181917] uppercase">
                      {cachedPack.offlineReady ? 'Ready' : 'Tab'}
                    </p>
                    <p className="font-mono text-[10px] uppercase text-[#525650]">
                      COLD-START CACHE
                    </p>
                  </div>
                </div>

                {/* Corridor Elevation Profile Visual */}
                <div className="relative pt-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#525650] mb-2">
                    <span>CORRIDOR ELEVATION PROFILE</span>
                    <span>CACHED {syncedDate}</span>
                  </div>
                  <img
                    src="/assets/figma/v2/s18-imgVector.svg"
                    alt=""
                    className="w-full h-[36px] object-contain"
                  />
                </div>
              </div>

              {/* Cached Dossiers Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#525650]">
                  <span>AVAILABLE OFFLINE DOSSIERS · {cachedDossierList.length} SOURCED RECORDS</span>
                  <span>PRECOMPUTED DRIVE TIMES</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {cachedDossierList.map((d) => {
                    const primaryTown = d.baseTowns[0];
                    return (
                      <Link
                        key={d.slug}
                        href={`/place/${d.slug}`}
                        className="bg-white border border-[#e6e1d8] hover:border-[#153e31] rounded-[14px] atlas-shadow-sm hover:shadow-[0_8px_20px_-6px_rgba(21,62,49,0.12)] p-4.5 space-y-3 no-underline transition-all duration-200 atlas-ease"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] font-semibold">
                            {d.accessStatus}
                          </span>
                          <span className="text-[#525650]">{d.confidence}</span>
                        </div>
                        <div>
                          <h3 className="font-display text-[17px] font-semibold text-[#181917]">{d.name.en}</h3>
                          <p className="font-tamil text-[13px] text-[#525650] mt-0.5">{d.name.ta}</p>
                        </div>
                        <div className="pt-2.5 border-t border-[#e6e1d8] flex items-center justify-between font-mono text-[11px] text-[#41453f] tabular-nums">
                          <span>
                            {primaryTown
                              ? `${primaryTown.roadKm} km · ${primaryTown.driveMinutes} min`
                              : 'Offline copy'}
                          </span>
                          <span className="text-[#153e31] font-semibold">OPEN DOSSIER →</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#e6e1d8] rounded-[16px] atlas-shadow-sm p-8 text-center space-y-2">
              <p className="font-display text-[18px] font-semibold text-[#181917]">
                No Trip Pack cached for {activeCorridorObj.label.en}.
              </p>
              <p className="text-[13.5px] text-[#525650]">
                Reconnect to wifi to download offline dossiers for this corridor.
              </p>
            </div>
          )}

          {/* Unavailable While Offline Notice */}
          <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[16px] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-[480px]">
              <h2 className="font-display text-[16px] font-semibold text-[#181917]">Unavailable While Offline</h2>
              <p className="text-[13px] text-[#525650] mt-1">
                Live Telegram arrival alerts, new search queries outside this pack, and submitting
                field corrections require a connection.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-[44px] px-4 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12.5px] font-semibold cursor-pointer transition-colors"
              >
                Retry Connection / மீண்டும் முயற்சி
              </button>
              <Link
                href="/saved"
                className="h-[44px] px-4 rounded-[10px] bg-white border border-[#e6e1d8] hover:bg-[#faf8f4] text-[#181917] text-[12.5px] font-semibold inline-flex items-center no-underline transition-colors"
              >
                View Saved Places / சேமித்தவை
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  // S17 Online Trip Declaration & Pack Download
  return (
    <AppShell activeNav="trip-pack">
      <div className="max-w-[800px] mx-auto px-4 md:px-8 py-10 space-y-6">
        {/* Header Navigation & Title */}
        <div className="space-y-2">
          <Link
            href="/saved"
            className="inline-flex items-center gap-1.5 font-mono text-[11.5px] tracking-[0.04em] uppercase text-[#525650] hover:text-[#153e31] no-underline transition-colors"
          >
            <img src="/assets/figma/v2/s17-imgContainer.svg" alt="" width={11} height={11} />
            <span>SAVED DOSSIERS / சேமிக்கப்பட்டவை</span>
          </Link>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] text-[#181917]">Trip Pack</h1>
            <span className="font-tamil text-[18px] font-semibold text-[#525650]">
              பயணத் தொகுப்பு
            </span>
          </div>

          <p className="font-mono text-[11px] tracking-[0.06em] uppercase text-[#7d8179]">
            ARCHIVAL EXPEDITION PACKET • REF: {corridor.toUpperCase()} • STATUS:{' '}
            {cachedPack ? 'CACHED LOCALLY' : manifest ? 'CACHING READY' : 'UNBUILT'}
          </p>
        </div>

        {/* Corridor Selector Tabs */}
        <div className="flex flex-wrap gap-2">
          {CORRIDORS.map((c) => {
            const active = c.slug === corridor;
            return (
              <Link
                key={c.slug}
                href={`/trip/${c.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  setCorridor(c.slug);
                }}
                className={`px-4 py-2 rounded-full text-[12.5px] font-semibold border no-underline transition-all duration-200 atlas-ease ${
                  active
                    ? 'bg-[#153e31] text-[#faf8f4] border-[#153e31] atlas-shadow-sm'
                    : 'bg-white text-[#41453f] border-[#e6e1d8] hover:border-[#153e31]/40'
                }`}
              >
                {c.label[language]}
              </Link>
            );
          })}
        </div>

        {/* Corridor Banner Card */}
        <div className="bg-white rounded-[16px] border border-[#e6e1d8] atlas-shadow-card p-6 md:p-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold uppercase">
              CORRIDOR TRANSECT
            </span>
            <span className="bg-[#eae6de] text-[#525650] px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase">
              PRECOMPUTED DRIVE MATRIX
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-[23px] font-semibold text-[#181917]">
              {activeCorridorObj.label.en} Corridor
            </h2>
            <p className="text-[14.5px] text-[#41453f] leading-[1.6]">
              Download before you drive.{' '}
              <span className="font-tamil text-[#525650]">புறப்படும் முன் பதிவிறக்குங்கள்.</span>{' '}
              Cellular dead zones occur along ghat sections; downloaded dossiers and precomputed
              distances reopen offline, including after a cold start. Map tiles cache only as you
              pan the map online.
            </p>
          </div>

          {/* Transect Vector */}
          <div className="bg-[#f2efe9] rounded-[12px] p-4 border border-[#e6e1d8] space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px] text-[#41453f]">
              <span>● Coimbatore Origin</span>
              <span>Ghat Checkpost</span>
              <span>{activeCorridorObj.label.en.split('→')[1]?.trim()} ●</span>
            </div>
            <img
              src="/assets/figma/v2/s17-imgVector.svg"
              alt=""
              className="w-full h-[28px] object-contain"
            />
            <div className="flex items-center justify-between font-mono text-[10px] text-[#525650]">
              <span>LOWLAND APPROACH</span>
              <span className="text-[#8e2c1b] font-semibold">SIGNAL DROP ZONE</span>
              <span>CORRIDOR TERMINUS</span>
            </div>
          </div>
        </div>

        {/* Dates Card */}
        <div className="bg-white rounded-[14px] border border-[#e6e1d8] atlas-shadow-sm p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-[260px]">
            <p className="font-mono text-[11px] uppercase text-[#525650]">
              DATES / <span className="font-tamil">தேதிகள்</span> (OPTIONAL)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                aria-label="Trip start date"
                className="h-[42px] bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] px-3 font-mono text-[13px] text-[#181917]"
              />
              <span className="text-[#525650]">→</span>
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                aria-label="Trip end date"
                className="h-[42px] bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] px-3 font-mono text-[13px] text-[#181917]"
              />
            </div>
            <p className="font-mono text-[11px] text-[#7d8179]">
              Optional. Dates are stored with the local pack; they do not trigger alerts.
            </p>
          </div>
          <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] px-4 py-2.5">
            <p className="font-mono text-[10px] uppercase text-[#7d8179] mb-0.5">GATE WINDOW</p>
            <p className="font-mono text-[13px] font-semibold text-[#181917]">Check the source</p>
          </div>
        </div>

        {/* Pack Summary & Download */}
        <div className="bg-[#f2efe9] rounded-[14px] border border-[#e6e1d8] p-6 text-center space-y-1">
          <div className="flex items-center justify-center gap-2 font-display text-[19px] font-semibold text-[#181917] tabular-nums">
            <img src="/assets/figma/v2/s17-imgContainer2.svg" alt="" width={15} height={16} />
            <span>
              {isLoading
                ? 'Checking corridor manifest…'
                : manifest
                  ? `${dossierCount} dossiers · ${formatMb(totalBytes)} packet data · ${manifest.matrix.towns} base towns`
                  : 'Pack manifest not built yet'}
            </span>
          </div>
          <p className="font-tamil text-[14px] text-[#525650] tabular-nums">
            {dossierCount} விவரங்கள் · {formatMb(totalBytes)} தொகுப்பு ·{' '}
            {manifest?.matrix.towns ?? 0} நகரங்கள்
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#525650]">
            <span>Free during beta</span>
            <span aria-hidden="true">·</span>
            <span>Planned ₹399 / year</span>
            <span aria-hidden="true">·</span>
            <Link href="/plans" className="text-[#153e31] underline underline-offset-2">
              Plans &amp; licensing
            </Link>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-[10px] bg-[#fbe9e5] border border-[#f2c6bc] text-[#8e2c1b] text-[13px]">
            {errorMsg}
          </div>
        )}

        {/* Download Button & Progress */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={downloading || isLoading || !manifest}
            onClick={handleDownloadPack}
            className="w-full h-[50px] rounded-[12px] bg-[#153e31] hover:bg-[#0e2c22] disabled:opacity-50 text-[#faf8f4] font-semibold text-[13.5px] tracking-[0.02em] flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-200 atlas-ease atlas-shadow-sm"
          >
            <img
              src="/assets/figma/v2/s17-imgContainer3.svg"
              alt=""
              width={13}
              height={13}
              className="brightness-0 invert"
            />
            <span>
              {downloading
                ? `Downloading… ${progressPct}%`
                : cachedPack
                  ? 'Re-sync Trip Pack / மீண்டும் பதிவிறக்கு'
                  : 'Download Pack / தொகுப்பைப் பதிவிறக்கு'}
            </span>
          </button>

          {downloading && (
            <div className="bg-white border border-[#e6e1d8] rounded-[12px] p-4 space-y-2 atlas-shadow-sm">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-mono text-[#181917]">{progressLabel}</span>
                <button
                  type="button"
                  onClick={handleCancelDownload}
                  className="font-mono text-[11px] font-semibold uppercase text-[#8e2c1b] cursor-pointer"
                >
                  CANCEL
                </button>
              </div>
              <div className="w-full h-2 bg-[#eae6de] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#153e31] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#525650]">
            <span>
              Uses about {formatMb(totalBytes || 40 * 1024 * 1024)}. {storageFreeLabel ?? ''}
            </span>
            {cachedPack && (
              <button
                type="button"
                onClick={handleDeletePack}
                className="font-mono text-[11px] font-semibold uppercase text-[#8e2c1b] hover:underline cursor-pointer"
              >
                DELETE PACK / தொகுப்பை நீக்கு
              </button>
            )}
          </div>
        </div>

        {/* Offline scope note */}
        <div className="bg-[#e1ede7]/70 border border-[#b9d6c8] rounded-[14px] p-5 flex items-start gap-3">
          <img src="/assets/figma/v2/s17-imgMargin.svg" alt="" width={20} height={20} className="mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="text-[14px] font-semibold text-[#181917]">
              Downloaded dossiers and drive times reopen offline after a cold start when the pack
              reports “cold start ready”. Map tiles are cached only for areas viewed online; search,
              Telegram alerts and corrections still need a connection.
            </p>
            <p className="font-tamil text-[13px] text-[#525650]">
              பதிவிறக்கிய ஆவணங்களும் பயண நேரங்களும் இணையமின்றி மீண்டும் திறக்கும். நீங்கள் ஆன்லைனில்
              பார்த்த வரைபடப் பகுதிகள் மட்டுமே சேமிக்கப்படும்; தேடல், டெலிகிராம் அறிவிப்புகள்,
              திருத்தங்கள் ஆகியவற்றுக்கு இணையம் தேவை.
            </p>
          </div>
        </div>

        {/* Included Dossiers */}
        {manifest && manifest.dossiers.length > 0 && (
          <div className="bg-white rounded-[14px] border border-[#e6e1d8] atlas-shadow-sm p-6 space-y-3">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#525650]">
              <span>DOSSIERS INCLUDED ({manifest.dossiers.length})</span>
              <span>VERSION {manifest.version}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {manifest.dossiers.map((d) => (
                <Link
                  key={d.slug}
                  href={`/place/${d.slug}`}
                  className="bg-[#f2efe9] hover:bg-[#eae6de] border border-[#e6e1d8] rounded-[10px] px-4 py-3 flex items-center justify-between no-underline transition-colors"
                >
                  <span className="text-[14px] font-semibold text-[#181917] capitalize">
                    {d.slug.replace(/-/g, ' ')}
                  </span>
                  <span className="font-mono text-[11px] text-[#525650] tabular-nums">
                    {Math.max(1, Math.round(d.bytes / 1024))} KB
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
