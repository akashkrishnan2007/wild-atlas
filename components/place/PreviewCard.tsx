'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
import { isPlaceSaved, toggleSavedPlace } from '@/lib/saved';
import type { Language, PlaceCard } from '@/lib/store';

interface PreviewCardProps {
  place: PlaceCard;
  language: Language;
  onDismiss: () => void;
}

export function PreviewCard({ place, language, onDismiss }: PreviewCardProps) {
  const [saved, setSaved] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    setSaved(isPlaceSaved(place.slug));
  }, [place.slug]);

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
    return `${place.distance.roadKm} km · ${dur} from ${place.distance.fromTown}`;
  })();

  const distanceSecondaryTa = (() => {
    if (!place.distance || place.distance.kind !== 'ROAD') return null;
    const hrs = Math.floor(place.distance.driveMinutes / 60);
    const mins = place.distance.driveMinutes % 60;
    const durTa = hrs > 0 ? `${hrs} மணி ${mins} நிமிடம்` : `${mins} நிமிடம்`;
    return `${place.distance.fromTown} இலிருந்து ${place.distance.roadKm} கி.மீ · ${durTa}`;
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
      className="bg-white rounded-[8px] border border-[#e5e2de] shadow-2xl p-5 w-full max-w-[min(92vw,440px)] max-h-[calc(100dvh-2rem)] overflow-y-auto"
    >
      {/* Top Registry Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#e5e2de]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-[6px] rounded-full bg-[#003729] shrink-0" />
          <span className="font-mono text-[11px] uppercase tracking-[0.6px] text-[#5c5f5a] truncate">
            ARCHIVAL REGISTRY · {place.accessPointLabel.en || 'COIMBATORE SECTOR'}
          </span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss preview"
          className="size-[28px] rounded-[2px] flex items-center justify-center hover:bg-[#f6f3ef] cursor-pointer shrink-0"
        >
          <img
            src="/assets/figma/v2/s5-imgButtonDismissPanel.svg"
            alt=""
            width={10}
            height={10}
          />
        </button>
      </div>

      {/* Main Identity Row */}
      <div className="flex items-start gap-3.5 py-4">
        <div className="size-[72px] rounded-[4px] bg-[#ebe8e4] overflow-hidden shrink-0 flex items-center justify-center">
          {place.thumbnailUrl ? (
            <img
              src={place.thumbnailUrl}
              alt={place.name[language] || place.name.en}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="font-mono text-[10px] text-[#5c5f5a] uppercase">NO IMG</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-tamil font-semibold text-[18px] leading-[24px] text-[#1c1c1a] truncate">
            {language === 'ta' ? place.name.ta : place.name.en}
          </h3>
          <p className="text-[14px] text-[#5c5f5a] truncate">
            {language === 'ta' ? place.name.en : place.name.ta}
          </p>
          {place.accessStatus !== 'RESTRICTED' && place.accessPointLabel[language] && (
            <p className="font-mono text-[11px] text-[#5c5f5a] mt-1 truncate">
              {place.accessPointLabel[language]}
            </p>
          )}
        </div>
      </div>

      {/* Facets + Access Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {place.facets.slice(0, 2).map((facet) => (
            <FacetBadge key={facet} facet={facet} lang={language} showDot />
          ))}
          {place.facets.length > 2 && (
            <span className="px-2 py-0.5 rounded-[4px] bg-[#f0edea] font-mono text-[10px] text-[#5c5f5a]">
              +{place.facets.length - 2}
            </span>
          )}
        </div>
        <AccessBadge status={place.accessStatus} lang={language} size="sm" />
      </div>

      {/* Distance & Access Box */}
      <div className="bg-[#f6f3ef] rounded-[4px] p-3 space-y-2 mb-3">
        <div className="flex items-start gap-2.5">
          <img
            src="/assets/figma/v2/s5-imgMargin.svg"
            alt=""
            width={14}
            height={13}
            className="mt-1 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#1c1c1a]">{distancePrimary}</p>
            {distanceSecondaryTa && (
              <p className="font-tamil text-[12px] text-[#5c5f5a]">{distanceSecondaryTa}</p>
            )}
          </div>
        </div>
        {place.summary[language] && (
          <div className="pt-2 border-t border-[#e5e2de] text-[12px] text-[#404945] line-clamp-2">
            {place.summary[language]}
          </div>
        )}
      </div>

      {/* Verified Line */}
      <div className="flex items-center justify-between gap-2 pb-4 text-[11px] font-mono text-[#5c5f5a]">
        <span className="flex items-center gap-1.5">
          <img src="/assets/figma/v2/s5-imgContainer5.svg" alt="" width={13} height={13} />
          <span>
            {language === 'ta' ? `சரிபார்ப்பு ${verifiedDate}` : `Verified ${verifiedDate}`}
          </span>
        </span>
        {shareNote && <span className="text-[#003729] font-semibold">{shareNote}</span>}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Link
          href={`/place/${place.slug}`}
          className="flex-1 h-[44px] rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] text-[#fcf9f5] font-semibold text-[12px] uppercase tracking-[0.6px] flex items-center justify-center gap-2 no-underline transition-colors"
        >
          <span>{language === 'ta' ? 'முழு விவரம்' : 'OPEN DOSSIER / முழு விவரம்'}</span>
          <img src="/assets/figma/v2/s5-imgContainer6.svg" alt="" width={11} height={11} />
        </Link>
        <button
          type="button"
          onClick={handleToggleSave}
          aria-pressed={saved}
          title={saved ? 'Remove from saved' : 'Save place'}
          className={`size-[44px] rounded-[4px] border flex items-center justify-center cursor-pointer transition-colors ${
            saved
              ? 'bg-[#bbedd9] border-[#003729]'
              : 'bg-white border-[#e5e2de] hover:bg-[#f6f3ef]'
          }`}
        >
          <img src="/assets/figma/v2/s5-imgContainer7.svg" alt="" width={12} height={15} />
        </button>
        <button
          type="button"
          onClick={handleShare}
          title="Share dossier"
          aria-label="Share dossier"
          className="size-[44px] rounded-[4px] border border-[#e5e2de] bg-white hover:bg-[#f6f3ef] flex items-center justify-center cursor-pointer transition-colors"
        >
          <img src="/assets/figma/v2/s5-imgContainer8.svg" alt="" width={15} height={16} />
        </button>
      </div>
    </div>
  );
}
