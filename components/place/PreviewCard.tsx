'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
import { HiddenSpotsFinder } from '@/components/place/HiddenSpotsFinder';
import { PlaceThumbnail } from '@/components/place/PlaceThumbnail';
import { isPlaceSaved, toggleSavedPlace } from '@/lib/saved';
import type { HiddenSpotMediaDto, Language, PlaceCard } from '@/lib/store';

interface PreviewCardProps {
  place: PlaceCard;
  language: Language;
  onDismiss: () => void;
}

export function PreviewCard({ place, language, onDismiss }: PreviewCardProps) {
  const [saved, setSaved] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [crawledHiddenVideos, setCrawledHiddenVideos] = useState<HiddenSpotMediaDto[]>([]);

  useEffect(() => {
    setSaved(isPlaceSaved(place.slug));
    setCrawledHiddenVideos([]);
  }, [place.slug]);

  const handleHiddenVideosLoaded = useCallback((videos: HiddenSpotMediaDto[]) => {
    setCrawledHiddenVideos(videos);
  }, []);

  // Preview rule: if hidden-gem tagged video(s) are present, show ONLY the hidden-gem tagged video(s);
  // otherwise render the verified place details.
  const hiddenGemVideos = useMemo(() => {
    const out: Array<{
      url: string;
      title: string;
      platform: 'YOUTUBE' | 'INSTAGRAM' | 'FACEBOOK' | 'TIKTOK';
      thumbnailUrl: string | null;
      author: string | null;
    }> = [];
    const seen = new Set<string>();

    const isHiddenGemTag =
      (place.hiddenGemScore ?? 0) >= 50 ||
      /hidden|secret|offbeat|unexplored|local/i.test(
        `${place.summary.en} ${(place.sourceLinks ?? []).map((l) => l.title).join(' ')}`,
      );

    if (isHiddenGemTag && place.sourceLinks) {
      for (const link of place.sourceLinks) {
        if (seen.has(link.url)) continue;
        seen.add(link.url);
        out.push({
          url: link.url,
          title: link.title,
          platform: link.platform,
          thumbnailUrl: link.thumbnailUrl ?? null,
          author: link.channelOrHandle ?? null,
        });
      }
    }

    for (const vid of crawledHiddenVideos) {
      if (seen.has(vid.url)) continue;
      seen.add(vid.url);
      out.push({
        url: vid.url,
        title: vid.title ?? `${place.name.en} hidden gem`,
        platform: vid.platform,
        thumbnailUrl: vid.thumbnailUrl,
        author: vid.authorHandle,
      });
    }

    return out.slice(0, 4);
  }, [place, crawledHiddenVideos]);

  const handleToggleSave = () => {
    const res = toggleSavedPlace(place);
    setSaved(res.saved);
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/place/${place.slug}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: place.name[language] || place.name.en,
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareNote(language === 'ta' ? 'இணைப்பு நகலெடுக்கப்பட்டது' : 'Link copied');
        setTimeout(() => setShareNote(null), 2000);
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const isEstimate = place.distance?.kind === 'ROAD' && place.distance.engine === 'seed-haversine-v1';
  const distancePrimary = (() => {
    if (!place.distance || place.distance.kind === 'UNKNOWN') {
      return language === 'ta' ? 'பயண நேரம் சரிபார்க்கப்படவில்லை' : 'Drive time not verified';
    }
    if (place.distance.kind === 'CROW') {
      const km = (place.distance.crowM / 1000).toFixed(1);
      return language === 'ta' ? `${km} கி.மீ · நேர் தூரம்` : `${km} km · Straight-line distance`;
    }
    const hrs = Math.floor(place.distance.driveMinutes / 60);
    const mins = place.distance.driveMinutes % 60;
    const dur = hrs > 0 ? `${hrs} h ${mins} m` : `${mins} min`;
    return `${isEstimate ? 'est. ' : ''}${place.distance.roadKm} km · ${dur} from ${place.distance.fromTown}`;
  })();

  const distanceSecondaryTa = (() => {
    if (!place.distance || place.distance.kind !== 'ROAD') return null;
    const hrs = Math.floor(place.distance.driveMinutes / 60);
    const mins = place.distance.driveMinutes % 60;
    const durTa = hrs > 0 ? `${hrs} மணி ${mins} நிமிடம்` : `${mins} நிமிடம்`;
    return `${place.distance.fromTown} இலிருந்து ${isEstimate ? 'துமன் ' : ''}${place.distance.roadKm} கி.மீ · ${durTa}`;
  })();

  const verifiedDate = place.lastVerifiedAt
    ? new Date(place.lastVerifiedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'UNKNOWN';

  return (
    <div
      role="region"
      aria-label={place.name.en}
      className="bg-white/98 backdrop-blur-md rounded-[16px] border border-[#e6e1d8] atlas-shadow-float p-5 w-full max-w-[min(92vw,440px)] max-h-[calc(100dvh-2rem)] overflow-y-auto atlas-scroll"
    >
      {/* Top Registry Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e6e1d8]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-[6px] rounded-full bg-[#153e31] shrink-0" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.04em] text-[#525650] truncate">
            ARCHIVAL REGISTRY · {place.accessPointLabel.en || 'COIMBATORE SECTOR'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss preview"
          title="Close"
          className="size-[30px] rounded-[8px] border border-[#e6e1d8] bg-[#faf8f4] flex items-center justify-center hover:bg-[#f2efe9] text-[#525650] hover:text-[#181917] cursor-pointer shrink-0 transition-colors"
        >
          <X className="size-4" strokeWidth={2.2} />
        </button>
      </div>

      {/* Main Identity / Verified View OR Hidden-Gem Video-Only Preview */}
      {hiddenGemVideos.length > 0 ? (
        <div className="py-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8d5a8] bg-[#fbf5e6] px-2.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.04em] text-[#7c530e]">
              {language === 'ta' ? 'மறைவான இட வீடியோ' : 'HIDDEN GEM VIDEO'}
            </span>
            <span className="font-mono text-[10px] text-[#525650] truncate">
              {place.name[language] || place.name.en}
            </span>
          </div>

          <div className="space-y-2">
            {hiddenGemVideos.map((vid) => (
              <a
                key={vid.url}
                href={vid.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex gap-3 rounded-[10px] border border-[#e6e1d8] bg-[#faf8f4] hover:border-[#153e31] p-2.5 no-underline transition-colors"
              >
                <div className="relative size-[68px] shrink-0 overflow-hidden rounded-[8px] bg-[#153e31]">
                  <PlaceThumbnail
                    src={vid.thumbnailUrl}
                    slug={place.slug}
                    name={place.name.en}
                    lat={place.accessPoint.lat}
                    lon={place.accessPoint.lon}
                    facets={place.facets}
                    alt={vid.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute left-1 top-1 rounded-[4px] bg-[#153e31] px-1 py-0.5 font-mono text-[7px] font-bold text-white uppercase">
                    {vid.platform}
                  </span>
                </div>
                <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
                  <p className="text-[12.5px] font-semibold text-[#181917] leading-[1.3] line-clamp-2 group-hover:text-[#153e31]">
                    {vid.title}
                  </p>
                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] text-[#525650]">
                    <span className="truncate">{vid.author ? `@${vid.author}` : vid.platform}</span>
                    <span className="font-semibold text-[#153e31] shrink-0">WATCH ↗</span>
                  </div>
                </div>
              </a>
            ))}
          </div>

          <div className="pt-1 flex items-center justify-between">
            <Link
              href={`/place/${place.slug}`}
              className="font-mono text-[10.5px] font-semibold text-[#153e31] hover:underline no-underline"
            >
              {language === 'ta' ? 'முழு விவரம் திறக்கவும் →' : 'Open Place Dossier →'}
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Main Identity Row */}
          <div className="flex items-start gap-4 py-4">
            <div className="size-[80px] rounded-[10px] bg-[#eae6de] border border-[#e6e1d8] overflow-hidden shrink-0 flex items-center justify-center">
              <PlaceThumbnail
                src={place.thumbnailUrl}
                slug={place.slug}
                name={place.name.en}
                lat={place.accessPoint.lat}
                lon={place.accessPoint.lon}
                facets={place.facets}
                alt={place.name[language] || place.name.en}
              />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className={`font-semibold text-[20px] leading-[1.25] tracking-[-0.015em] text-[#181917] truncate ${language === 'ta' ? 'font-tamil' : 'font-display'}`}>
                {language === 'ta' ? place.name.ta : place.name.en}
              </h3>
              <p className={`text-[13.5px] text-[#525650] truncate mt-0.5 ${language === 'ta' ? '' : 'font-tamil'}`}>
                {language === 'ta' ? place.name.en : place.name.ta}
              </p>
              {place.accessStatus !== 'RESTRICTED' && place.accessPointLabel[language] && (
                <p className="font-mono text-[11px] text-[#7d8179] mt-1.5 truncate">
                  {place.accessPointLabel[language]}
                </p>
              )}
            </div>
          </div>

          {/* Facets + Access Badge */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {place.facets.slice(0, 2).map((facet) => (
                <FacetBadge key={facet} facet={facet} lang={language} showDot />
              ))}
              {place.facets.length > 2 && (
                <span className="px-2 py-0.5 rounded-[6px] bg-[#f2efe9] font-mono text-[10px] text-[#525650]">
                  +{place.facets.length - 2}
                </span>
              )}
            </div>
            <AccessBadge status={place.accessStatus} lang={language} size="sm" />
          </div>

          {/* Distance & Access Box */}
          <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[10px] p-3.5 space-y-2 mb-3.5">
            <div className="flex items-start gap-2.5">
              <img
                src="/assets/figma/v2/s5-imgMargin.svg"
                alt=""
                width={14}
                height={13}
                className="mt-1 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[13.5px] font-semibold tabular-nums">{distancePrimary}</p>
                  {isEstimate && (
                    <span className="text-[10px] text-[#8e2c1b] font-medium px-1.5 py-0.5 rounded bg-[#fbe9e5] border border-[#f2c6bc]">
                      ESTIMATE
                    </span>
                  )}
                </div>
                {distanceSecondaryTa && (
                  <p className="font-tamil text-[12px] text-[#525650] mt-0.5">{distanceSecondaryTa}</p>
                )}
              </div>
            </div>
            {place.summary[language] && (
              <div className="pt-2 border-t border-[#e6e1d8] text-[12.5px] leading-[1.5] text-[#41453f] line-clamp-2">
                {place.summary[language]}
              </div>
            )}
          </div>

          {/* Hidden spots near this place, with tourism-only social posts */}
          <div className="mb-3.5">
            <HiddenSpotsFinder
              slug={place.slug}
              name={place.name.en}
              lat={place.accessPoint.lat}
              lon={place.accessPoint.lon}
              language={language}
              onVideosLoaded={handleHiddenVideosLoaded}
            />
          </div>

          {/* Verified Line */}
          <div className="flex items-center justify-between gap-2 pb-4 text-[11.5px]">
            <span className="flex items-center gap-1.5 tabular-nums">
              {place.verificationStatus === 'VERIFIED' ? (
                <>
                  <img src="/assets/figma/v2/s5-imgContainer5.svg" alt="" width={13} height={13} />
                  <span className="text-[#1d7a4c]">
                    {language === 'ta' ? `சரிபார்ப்பு ${verifiedDate}` : `Verified ${verifiedDate}`}
                  </span>
                </>
              ) : place.verificationStatus === 'PARTIAL' ? (
                <>
                  <svg className="w-3.5 h-3.5 text-[#8e2c1b]" fill="none" stroke="currentColor" viewBox="0 0 20 20">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 001.414-1.414L10 8.586 8.707 7.293z" />
                  </svg>
                  <span className="text-[#8e2c1b]">
                    {language === 'ta' ? 'முறைகளில் சரிபார்க்கப்பட்டது' : 'Partially verified'}
                  </span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-[#8e2c1b]" fill="none" stroke="currentColor" viewBox="0 0 20 20">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 001.414-1.414L10 8.586 8.707 7.293z" />
                  </svg>
                  <span className="text-[#8e2c1b]">
                    {language === 'ta' ? 'சரிபார்க்கப்படாத வழிகாட்டி' : 'Unverified lead'}
                  </span>
                </>
              )}
            </span>
            {shareNote && <span className="text-[#153e31] font-semibold">{shareNote}</span>}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <Link
              href={`/place/${place.slug}`}
              className="flex-1 h-[44px] rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] font-semibold text-[12.5px] tracking-[0.02em] flex items-center justify-center gap-2 no-underline transition-all duration-200 atlas-ease atlas-shadow-sm"
            >
              <span>{language === 'ta' ? 'முழு விவரம்' : 'Open Dossier / முழு விவரம்'}</span>
              <img src="/assets/figma/v2/s5-imgContainer6.svg" alt="" width={11} height={11} />
            </Link>
            <button
              type="button"
              onClick={handleToggleSave}
              aria-pressed={saved}
              title={saved ? 'Remove from saved' : 'Save place'}
              className={`size-[44px] rounded-[10px] border flex items-center justify-center cursor-pointer transition-all duration-200 atlas-ease ${
                saved
                  ? 'bg-[#e1ede7] border-[#153e31]'
                  : 'bg-white border-[#e6e1d8] hover:bg-[#f2efe9]'
              }`}
            >
              <img src="/assets/figma/v2/s5-imgContainer7.svg" alt="" width={12} height={15} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              title="Share dossier"
              aria-label="Share dossier"
              className="size-[44px] rounded-[10px] border border-[#e6e1d8] bg-white hover:bg-[#f2efe9] flex items-center justify-center cursor-pointer transition-all duration-200 atlas-ease"
            >
              <img src="/assets/figma/v2/s5-imgContainer8.svg" alt="" width={15} height={16} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
