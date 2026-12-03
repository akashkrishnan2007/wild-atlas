'use client';

import { type PlaceCard, type Distance } from '@/lib/store';
import { StatusBadge, FacetChip } from '@/components/ui/Button';

interface PlaceCardProps {
  place: PlaceCard;
  onClick?: () => void;
  selected?: boolean;
  showDistance?: boolean;
}

export function PlaceCardComponent({ place, onClick, selected, showDistance = true }: PlaceCardProps) {
  const distanceLabel = (distance: Distance | null): string => {
    if (!distance) return 'Distance not verified';
    if (distance.kind === 'ROAD') {
      return `${distance.roadKm} km · ${distance.driveMinutes} min from ${distance.fromTown}`;
    }
    if (distance.kind === 'CROW') {
      return `${Math.round(distance.crowM / 1000)} km (straight line)`;
    }
    return 'Distance not verified';
  };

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
        <div className="relative shrink-0 overflow-hidden rounded-[10px] bg-[#eae6de] border border-[#e6e1d8]" style={{ width: '96px', height: '96px' }}>
          {place.thumbnailUrl ? (
            <img
              src={place.thumbnailUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 atlas-ease group-hover:scale-[1.04]"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[#b9b2a5]">
              <svg className="w-9 h-9" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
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
              <span className="text-[13px] font-medium text-[#181917] tabular-nums">
                {distanceLabel(place.distance)}
              </span>
            </div>
          )}

          {/* Verified badge */}
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px]">
            <svg className="w-3.5 h-3.5 text-[#1d7a4c]" fill="none" stroke="currentColor" viewBox="0 0 20 20">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.177-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.147-3.285z" />
            </svg>
            <span className="text-[#525650] tabular-nums">
              Verified {new Date(place.lastVerifiedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}