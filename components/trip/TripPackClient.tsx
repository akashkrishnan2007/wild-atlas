'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { api } from '@/lib/api-client';
import { CORRIDORS } from '@/lib/taxonomy';
import {
  getCachedPack,
  removeCachedPack,
  saveCachedPack,
  type CachedCorridorPack,
} from '@/lib/offline-pack';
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
      } catch {
        // Proceed with manifest download if trip already declared with overlapping dates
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

      const pack: CachedCorridorPack = {
        corridor,
        tripId,
        startsAt: startIso,
        endsAt: endIso,
        syncedAt: new Date().toISOString(),
        bytes: totalBytes,
        manifest: m,
        dossiers,
      };

      saveCachedPack(pack);
      setCachedPack(pack);
      setProgressPct(100);
      setProgressLabel('Pack cached for offline use.');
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
        <div className="atlas-container py-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase text-[#5c5f5a]">
                <span>S18</span>
                <span>/</span>
                <span>LOCAL CACHE MANIFEST</span>
                <span>/</span>
                <span>GEOID: IN-TN-CBE</span>
              </div>
              <h1 className="text-[28px] md:text-[32px] font-semibold tracking-[-0.6px] text-[#1c1c1a]">
                Offline Field Pack <span className="text-[#5c5f5a] font-normal">/</span>{' '}
                <span className="font-tamil text-[22px]">ஆஃப்லைன் களத் தொகுப்பு</span>
              </h1>
              <p className="text-[14px] text-[#404945] max-w-[680px]">
                You are outside cellular coverage. All downloaded dossiers and precomputed drive
                times remain fully functional.
              </p>
            </div>
            <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-3 py-1.5 font-mono text-[11px] uppercase text-[#1e4e3f]">
              LOCAL CACHE: {cachedPack ? 'ACTIVE' : 'EMPTY'}
            </div>
          </div>

          {cachedPack ? (
            <>
              {/* Active Local Archive Summary */}
              <div className="bg-white border border-[#e5e2de] rounded-[8px] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">
                      ACTIVE LOCAL ARCHIVE
                    </p>
                    <h2 className="text-[20px] font-semibold text-[#1c1c1a]">
                      {activeCorridorObj.label[language]}
                    </h2>
                  </div>
                  <span className="bg-[#bbedd9] text-[#003729] px-2.5 py-1 rounded-[2px] font-mono text-[11px] font-bold uppercase">
                    CACHED · {cachedDossierList.length} DOSSIERS
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-4 bg-[#f6f3ef] rounded-[4px] p-4">
                  <div>
                    <p className="text-[22px] font-semibold text-[#1c1c1a]">
                      {cachedDossierList.length}
                    </p>
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">
                      DOSSIERS AVAILABLE
                    </p>
                  </div>
                  <div>
                    <p className="text-[22px] font-semibold text-[#1c1c1a]">
                      {formatMb(cachedPack.bytes)}
                    </p>
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">LOCAL STORAGE</p>
                  </div>
                  <div>
                    <p className="text-[22px] font-semibold text-[#1c1c1a]">0 KB</p>
                    <p className="font-mono text-[10px] uppercase text-[#5c5f5a]">
                      NETWORK REQUIRED
                    </p>
                  </div>
                </div>

                {/* Corridor Elevation Profile Visual */}
                <div className="relative pt-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#5c5f5a] mb-2">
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
                <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#5c5f5a]">
                  <span>AVAILABLE OFFLINE DOSSIERS · {cachedDossierList.length} VERIFIED PLACES</span>
                  <span>PRECOMPUTED DRIVE TIMES</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {cachedDossierList.map((d) => {
                    const primaryTown = d.baseTowns[0];
                    return (
                      <Link
                        key={d.slug}
                        href={`/place/${d.slug}`}
                        className="bg-white border border-[#e5e2de] hover:border-[#003729] rounded-[6px] p-4 space-y-3 no-underline transition-colors"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="px-2 py-0.5 rounded-[2px] bg-[#bbedd9] text-[#003729] font-bold">
                            {d.accessStatus}
                          </span>
                          <span className="text-[#5c5f5a]">{d.confidence}</span>
                        </div>
                        <div>
                          <h3 className="text-[16px] font-semibold text-[#1c1c1a]">{d.name.en}</h3>
                          <p className="font-tamil text-[13px] text-[#5c5f5a]">{d.name.ta}</p>
                        </div>
                        <div className="pt-2 border-t border-[#e5e2de] flex items-center justify-between font-mono text-[11px] text-[#404945]">
                          <span>
                            {primaryTown
                              ? `${primaryTown.roadKm} km · ${primaryTown.driveMinutes} min`
                              : 'Offline copy'}
                          </span>
                          <span className="text-[#003729] font-bold">OPEN DOSSIER →</span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#e5e2de] rounded-[8px] p-8 text-center space-y-2">
              <p className="text-[16px] font-semibold text-[#1c1c1a]">
                No Trip Pack cached for {activeCorridorObj.label.en}.
              </p>
              <p className="text-[13px] text-[#5c5f5a]">
                Reconnect to wifi to download offline dossiers for this corridor.
              </p>
            </div>
          )}

          {/* Unavailable While Offline Notice */}
          <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[8px] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-[480px]">
              <h2 className="text-[15px] font-semibold text-[#1c1c1a]">Unavailable While Offline</h2>
              <p className="text-[13px] text-[#5c5f5a] mt-1">
                Live Telegram arrival alerts, new search queries outside this pack, and submitting
                field corrections require a connection.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-[42px] px-4 rounded-[4px] bg-[#003729] text-white text-[12px] font-semibold uppercase tracking-[0.5px] cursor-pointer"
              >
                RETRY CONNECTION / மீண்டும் முயற்சி
              </button>
              <Link
                href="/saved"
                className="h-[42px] px-4 rounded-[4px] bg-white border border-[#e5e2de] text-[#1c1c1a] text-[12px] font-semibold uppercase tracking-[0.5px] inline-flex items-center no-underline"
              >
                VIEW SAVED PLACES / சேமித்தவை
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
      <div className="max-w-[780px] mx-auto px-4 md:px-8 py-10 space-y-6">
        {/* Header Navigation & Title */}
        <div className="space-y-2">
          <Link
            href="/saved"
            className="inline-flex items-center gap-1.5 font-mono text-[12px] tracking-[0.6px] uppercase text-[#5c5f5a] hover:text-[#1c1c1a] no-underline"
          >
            <img src="/assets/figma/v2/s17-imgContainer.svg" alt="" width={11} height={11} />
            <span>SAVED DOSSIERS / சேமிக்கப்பட்டவை</span>
          </Link>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-[32px] font-semibold tracking-[-0.8px] text-[#1c1c1a]">Trip Pack</h1>
            <span className="font-tamil text-[18px] font-semibold text-[#5c5f5a]">
              பயணத் தொகுப்பு
            </span>
          </div>

          <p className="font-mono text-[11px] tracking-[1px] uppercase text-[#717974]">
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
                className={`px-3.5 py-2 rounded-[4px] text-[12px] font-semibold border no-underline transition-colors ${
                  active
                    ? 'bg-[#003729] text-white border-[#003729]'
                    : 'bg-white text-[#404945] border-[#e5e2de] hover:border-[#003729]'
                }`}
              >
                {c.label[language]}
              </Link>
            );
          })}
        </div>

        {/* Corridor Banner Card */}
        <div className="bg-white rounded-[8px] border border-[#e5e2de] shadow-sm p-6 md:p-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-[#bbedd9] text-[#1f4f40] px-2 py-0.5 rounded-[2px] font-mono text-[10px] font-bold uppercase">
              CORRIDOR TRANSECT
            </span>
            <span className="bg-[#ebe8e4] text-[#5c5f5a] px-2 py-0.5 rounded-[2px] font-mono text-[10px] uppercase">
              PRECOMPUTED DRIVE MATRIX
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="text-[22px] font-semibold text-[#1c1c1a]">
              {activeCorridorObj.label.en} Corridor
            </h2>
            <p className="text-[14px] text-[#404945] leading-[22px]">
              Download before you drive.{' '}
              <span className="font-tamil text-[#5c5f5a]">புறப்படும் முன் பதிவிறக்குங்கள்.</span>{' '}
              Cellular dead zones occur along ghat sections; cached dossiers and distances stay
              readable offline.
            </p>
          </div>

          {/* Transect Vector */}
          <div className="bg-[#f6f3ef] rounded-[4px] p-4 border border-[#e5e2de] space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px] text-[#404945]">
              <span>● Coimbatore Origin</span>
              <span>Ghat Checkpost</span>
              <span>{activeCorridorObj.label.en.split('→')[1]?.trim()} ●</span>
            </div>
            <img
              src="/assets/figma/v2/s17-imgVector.svg"
              alt=""
              className="w-full h-[28px] object-contain"
            />
            <div className="flex items-center justify-between font-mono text-[10px] text-[#5c5f5a]">
              <span>LOWLAND APPROACH</span>
              <span className="text-[#93000a] font-bold">SIGNAL DROP ZONE</span>
              <span>CORRIDOR TERMINUS</span>
            </div>
          </div>
        </div>

        {/* Dates Card */}
        <div className="bg-white rounded-[8px] border border-[#e5e2de] shadow-sm p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-[260px]">
            <p className="font-mono text-[11px] uppercase text-[#5c5f5a]">
              DATES / <span className="font-tamil">தேதிகள்</span> (OPTIONAL)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                aria-label="Trip start date"
                className="h-[40px] bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-3 font-mono text-[13px] text-[#1c1c1a]"
              />
              <span className="text-[#5c5f5a]">→</span>
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                aria-label="Trip end date"
                className="h-[40px] bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-3 font-mono text-[13px] text-[#1c1c1a]"
              />
            </div>
            <p className="font-mono text-[11px] text-[#5c5f5a]">
              Optional but recommended for seasonal permit validation &amp; nocturnal ghat closure
              alerts.
            </p>
          </div>
          <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-4 py-2.5">
            <p className="font-mono text-[10px] uppercase text-[#5c5f5a] mb-0.5">GHAT GATE HOURS</p>
            <p className="font-mono text-[13px] font-bold text-[#1c1c1a]">06:00 – 18:00 IST</p>
          </div>
        </div>

        {/* Pack Summary & Download */}
        <div className="bg-[#f6f3ef] rounded-[8px] border border-[#e5e2de] p-6 text-center space-y-1">
          <div className="flex items-center justify-center gap-2 text-[18px] font-semibold text-[#1c1c1a]">
            <img src="/assets/figma/v2/s17-imgContainer2.svg" alt="" width={15} height={16} />
            <span>
              {isLoading
                ? 'Checking corridor manifest…'
                : manifest
                  ? `${dossierCount} dossiers · ${formatMb(totalBytes)} map · 22 towns`
                  : 'Pack manifest not built yet'}
            </span>
          </div>
          <p className="font-tamil text-[14px] text-[#5c5f5a]">
            {dossierCount} விவரங்கள் · {formatMb(totalBytes)} வரைபடம் · 22 நகரங்கள்
          </p>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-[4px] bg-[#ffdad6]/60 text-[#93000a] text-[13px]">
            {errorMsg}
          </div>
        )}

        {/* Download Button & Progress */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={downloading || isLoading || !manifest}
            onClick={handleDownloadPack}
            className="w-full h-[50px] rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] disabled:opacity-50 text-white font-semibold text-[13px] uppercase tracking-[0.6px] flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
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
                ? `DOWNLOADING… ${progressPct}%`
                : cachedPack
                  ? 'RE-SYNC TRIP PACK / மீண்டும் பதிவிறக்கு'
                  : 'DOWNLOAD PACK / தொகுப்பைப் பதிவிறக்கு'}
            </span>
          </button>

          {downloading && (
            <div className="bg-white border border-[#e5e2de] rounded-[6px] p-4 space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-mono text-[#1c1c1a]">{progressLabel}</span>
                <button
                  type="button"
                  onClick={handleCancelDownload}
                  className="font-mono text-[11px] font-bold uppercase text-[#93000a] cursor-pointer"
                >
                  CANCEL
                </button>
              </div>
              <div className="w-full h-2 bg-[#ebe8e4] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1e4e3f] transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#5c5f5a]">
            <span>
              Uses about {formatMb(totalBytes || 40 * 1024 * 1024)}. {storageFreeLabel ?? ''}
            </span>
            {cachedPack && (
              <button
                type="button"
                onClick={handleDeletePack}
                className="font-mono text-[11px] font-bold uppercase text-[#93000a] hover:underline cursor-pointer"
              >
                DELETE PACK / தொகுப்பை நீக்கு
              </button>
            )}
          </div>
        </div>

        {/* Airplane Mode Note */}
        <div className="bg-[#e4eee9]/70 border border-[#bbedd9] rounded-[8px] p-5 flex items-start gap-3">
          <img src="/assets/figma/v2/s17-imgMargin.svg" alt="" width={20} height={20} className="mt-0.5 shrink-0" />
          <div className="space-y-1">
            <p className="text-[14px] font-semibold text-[#1c1c1a]">
              Works in airplane mode. Distances and drive times are precomputed. No cellular
              connection required once downloaded.
            </p>
            <p className="font-tamil text-[13px] text-[#5c5f5a]">
              விமானப் பயன்முறையிலும் வேலை செய்யும். பதிவிறக்கியவுடன் இணையத் தொடர்பு தேவையில்லை.
            </p>
          </div>
        </div>

        {/* Included Dossiers */}
        {manifest && manifest.dossiers.length > 0 && (
          <div className="bg-white rounded-[8px] border border-[#e5e2de] p-6 space-y-3">
            <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[#5c5f5a]">
              <span>DOSSIERS INCLUDED ({manifest.dossiers.length})</span>
              <span>VERSION {manifest.version}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {manifest.dossiers.map((d) => (
                <Link
                  key={d.slug}
                  href={`/place/${d.slug}`}
                  className="bg-[#f6f3ef] hover:bg-[#ebe8e4] rounded-[4px] px-4 py-3 flex items-center justify-between no-underline transition-colors"
                >
                  <span className="text-[14px] font-semibold text-[#1c1c1a] capitalize">
                    {d.slug.replace(/-/g, ' ')}
                  </span>
                  <span className="font-mono text-[11px] text-[#5c5f5a]">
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
