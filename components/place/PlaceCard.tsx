'use client';

import { type PlaceCard, type Distance } from '@/lib/store';
import { StatusBadge, FacetChip } from '@/components/ui/Button';
import { PlaceThumbnail } from '@/components/place/PlaceThumbnail';
import type { RoadDistance } from '@/lib/types';

interface PlaceCardProps {
  place: PlaceCard;
  onClick?: () => void;
  selected?: boolean;
  showDistance?: boolean;
}

export function PlaceCardComponent({ place, onClick, selected, showDistance = true }: PlaceCardProps) {
  const distanceLabel = (distance: Distance | null): { label: string; isEstimate: boolean } => {
    if (!distance) return { label: 'Distance not verified', isEstimate: false };
    if (distance.kind === 'ROAD') {
      const isSeed = distance.engine === 'seed-haversine-v1';
      const prefix = isSeed ? 'est. ' : '';
      return {
        label: `${prefix}${distance.roadKm} km · ${distance.driveMinutes} min from ${distance.fromTown}`,
        isEstimate: isSeed,
      };
    }
    if (distance.kind === 'CROW') {
      return { label: `${Math.round(distance.crowM / 1000)} km (straight line)`, isEstimate: true };
    }
    return { label: 'Distance not verified', isEstimate: false };
  };

  const verificationLabel = (status?: 'VERIFIED' | 'PARTIAL' | 'UNVERIFIED', lastVerifiedAt?: string): string => {
    if (!status || status === 'UNVERIFIED') {
      return 'Unverified lead';
    }
    if (status === 'PARTIAL') {
      return `Partially verified ${lastVerifiedAt ? new Date(lastVerifiedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}`;
    }
    // VERIFIED
    return `Verified ${lastVerifiedAt ? new Date(lastVerifiedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}`;
  };

  const distanceInfo = distanceLabel(place.distance);
  const verifiedInfo = verificationLabel(place.verificationStatus, place.lastVerifiedAt);
  const isVerified = place.verificationStatus === 'VERIFIED';

  return (
    <article
      className={`group relative w-full overflow-hidden rounded-[14px] border transition-all duration-200 atlas-ease ${
        selected
          ? 'border-[#153e31] ring-1 ring-[#153e31]/25 bg-gradient-to-br from-white to-[#f2efe9]/60 atlas-shadow-card'
          : 'border-[#e6e1d8] bg-white hover:border-[#cfc9bd] hover:-translate-y-[1px] hover:shadow-[0_8px_22px_-6px_rgba(21,62,49,0.10)] atlas-shadow-sm'
      }`}
      onClick={onClick}
      style={{ cursor: onClick ? 'pointer' : 'default' }}
    >
      <div className="flex gap-4 p-4 sm:p-5">
        {/* Thumbnail */}
        <div className="relative shrink-0 overflow-hidden rounded-[10px] bg-[#eae6de] border border-[#e6e1d8] flex items-center justify-center" style={{ width: '96px', height: '96px' }}>
          <PlaceThumbnail
            src={place.thumbnailUrl}
            slug={place.slug}
            name={place.name.en}
            lat={place.accessPoint.lat}
            lon={place.accessPoint.lon}
            facets={place.facets}
            alt={place.name.en}
            className="w-full h-full object-cover transition-transform duration-300 atlas-ease group-hover:scale-[1.04]"
          />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          {/* Header */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex-1 min-w-0">
              <h3 className="font-display font-semibold text-[#181917] text-[18px] leading-[1.25] tracking-[-0.015em] truncate">
                {place.name.en}
              </h3>
              <p className="text-[#525650] text-[13px] leading-[1.5] mt-0.5 font-tamil">
                {place.name.ta}
              </p>
            </div>
            <StatusBadge status={place.accessStatus} size="sm" />
          </div>

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-1.5 mt-2.5 text-[#525650] text-[12px]">
            {place.facets.slice(0, 3).map((facet) => (
              <FacetChip key={facet} facet={facet} />
            ))}
            {place.facets.length > 3 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#eae6de] text-[#525650] font-medium">
                +{place.facets.length - 3}
              </span>
            )}
          </div>

          {/* Summary */}
          <p className="text-[#41453f] text-[13.5px] leading-[1.55] mt-2.5 line-clamp-2 flex-1">
            {place.summary.en}
          </p>

          {/* Distance */}
          {showDistance && place.distance && (
            <div className="mt-3 pt-3 border-t border-[#e6e1d8] flex items-center gap-2">
              <svg className="w-4 h-4 text-[#153e31] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 2-5 2-5s2 3 2 5c0 2-2 5-2 5" />
              </svg>
              <span className={`text-[13px] font-medium tabular-nums ${distanceInfo.isEstimate ? 'text-[#8e2c1b]' : 'text-[#181917]'}`}>
                {distanceInfo.label}
              </span>
              {distanceInfo.isEstimate && (
                <span className="text-[10px] text-[#8e2c1b] font-medium px-1.5 py-0.5 rounded bg-[#fbe9e5] border border-[#f2c6bc]">
                  ESTIMATE
                </span>
              )}
            </div>
          )}

          {/* Verification status */}
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px]">
            {isVerified ? (
              <svg className="w-3.5 h-3.5 text-[#1d7a4c]" fill="none" stroke="currentColor" viewBox="0 0 20 20">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.177-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.147-3.285z" />
              </svg>
            ) : (
              <svg className="w-3.5 h-3.5 text-[#8e2c1b]" fill="none" stroke="currentColor" viewBox="0 0 20 20">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" />
              </svg>
            )}
            <span className={isVerified ? 'text-[#1d7a4c]' : 'text-[#8e2c1b]'} tabular-nums>
              {verifiedInfo}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}