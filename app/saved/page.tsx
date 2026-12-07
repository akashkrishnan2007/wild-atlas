'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
import { PlaceThumbnail } from '@/components/place/PlaceThumbnail';
import { getSavedPlaces, removeSavedPlace, type SavedPlaceEntry } from '@/lib/saved';
import { isSlugInAnyPack } from '@/lib/offline-pack';
import { useAppStore } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function SavedPage() {
  const { language } = useAppStore();
  const [items, setItems] = useState<SavedPlaceEntry[]>([]);
  const [packSlugs, setPackSlugs] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  const syncFromStorage = () => {
    const saved = getSavedPlaces();
    setItems(saved);
    const flags: Record<string, boolean> = {};
    for (const item of saved) {
      flags[item.slug] = isSlugInAnyPack(item.slug);
    }
    setPackSlugs(flags);
  };

  useEffect(() => {
    syncFromStorage();
    setHydrated(true);
    window.addEventListener('wild-atlas-saved-change', syncFromStorage);
    window.addEventListener('wild-atlas-packs-change', syncFromStorage);
    return () => {
      window.removeEventListener('wild-atlas-saved-change', syncFromStorage);
      window.removeEventListener('wild-atlas-packs-change', syncFromStorage);
    };
  }, []);

  const handleRemove = (slug: string) => {
    const next = removeSavedPlace(slug);
    setItems(next);
  };

  return (
    <AppShell activeNav="saved">
      <div className="max-w-[880px] mx-auto px-4 md:px-8 py-10 space-y-6">
        {/* Navigation & Archival Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/map"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.04em] text-[#525650] hover:text-[#153e31] no-underline transition-colors"
          >
            <img src="/assets/figma/v2/s16-imgContainer.svg" alt="" width={11} height={11} />
            <span>Map / வரைபடம்</span>
          </Link>
          <span className="font-mono text-[11px] tracking-[0.04em] uppercase text-[#7d8179]">
            ARCHIVE REF: TN-CBE-SAVED
          </span>
        </div>

        {/* Header Section */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] text-[#181917]">
              Saved
            </h1>
            <span className="font-tamil text-[20px] text-[#525650]">/ சேமிக்கப்பட்டவை</span>
            <span className="ml-auto bg-[#eae6de] border border-[#e6e1d8] px-3 py-1 rounded-full font-mono text-[11.5px] text-[#41453f] tabular-nums">
              {hydrated ? `${items.length} saved ${items.length === 1 ? 'place' : 'places'}` : '…'}
            </span>
          </div>

          <div className="bg-[#f2efe9] rounded-[12px] px-4 py-3 flex items-start gap-2.5 border border-[#e6e1d8]">
            <img src="/assets/figma/v2/s16-imgContainer1.svg" alt="" width={14} height={12} className="mt-1 shrink-0" />
            <p className="text-[13px] text-[#525650] leading-[20px]">
              Saved on this device only.{' '}
              <span className="font-tamil">/ இந்தச் சாதனத்தில் மட்டும் சேமிக்கப்படுகிறது.</span>{' '}
              <span className="font-mono text-[11.5px] text-[#41453f]">
                Stored in client localStorage without tracking.
              </span>
            </p>
          </div>
        </div>

        {/* Saved List / Empty State */}
        {hydrated && items.length === 0 ? (
          <div className="bg-white rounded-[16px] border border-[#e6e1d8] atlas-shadow-card p-10 text-center space-y-3">
            <p className="font-display text-[19px] font-semibold text-[#181917]">
              Nothing saved yet. Tap Save on any dossier.
            </p>
            <p className="font-tamil text-[14px] text-[#525650]">
              இன்னும் எதுவும் சேமிக்கப்படவில்லை. ஏதேனும் ஒரு விவரத்தில் Save அழுத்துங்கள்.
            </p>
            <div className="pt-2">
              <Link
                href="/map"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12.5px] font-semibold tracking-[0.02em] no-underline transition-colors atlas-shadow-sm"
              >
                {language === 'ta' ? 'வரைபடத்தைத் திற' : 'Explore Map'}
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-[14px] border border-[#e6e1d8] atlas-shadow-sm divide-y divide-[#e6e1d8] overflow-hidden">
            {items.map((item) => {
              const inPack = Boolean(packSlugs[item.slug]);
              const verifiedDate = item.lastVerifiedAt
                ? new Date(item.lastVerifiedAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : null;

              return (
                <article
                  key={item.slug}
                  className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#faf8f4] transition-colors"
                >
                  <Link
                    href={`/place/${item.slug}`}
                    className="flex items-center gap-4 flex-1 min-w-[240px] no-underline group"
                  >
                    <div className="size-[72px] rounded-[10px] bg-[#eae6de] border border-[#e6e1d8] overflow-hidden shrink-0 flex items-center justify-center">
                      <PlaceThumbnail
                        src={item.thumbnailUrl}
                        slug={item.slug}
                        name={item.name.en}
                        facets={item.facets}
                        alt={item.name[language] || item.name.en}
                        className="w-full h-full object-cover transition-transform duration-300 atlas-ease group-hover:scale-[1.05]"
                      />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h2 className="font-display text-[17px] font-semibold text-[#181917] truncate">
                        {item.name.en}{' '}
                        <span className="font-tamil font-normal text-[14px] text-[#525650]">
                          / {item.name.ta}
                        </span>
                      </h2>

                      {item.distanceText && (
                        <p className="text-[12.5px] font-medium text-[#525650] truncate tabular-nums">
                          {item.distanceText}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {item.accessStatus && (
                          <AccessBadge status={item.accessStatus} lang={language} size="xs" />
                        )}
                        {inPack && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] font-mono text-[10px] font-semibold">
                            <img src="/assets/figma/v2/s16-imgContainer3.svg" alt="" width={8} height={8} />
                            <span>In a cached pack</span>
                          </span>
                        )}
                        {item.facets?.slice(0, 1).map((f) => (
                          <FacetBadge key={f} facet={f} lang={language} />
                        ))}
                        {verifiedDate && (
                          <span className="text-[11.5px] text-[#7d8179] tabular-nums">
                            Source review {verifiedDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleRemove(item.slug)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#e6e1d8] hover:border-[#c53924]/40 hover:bg-[#fbe9e5]/40 hover:text-[#8e2c1b] text-[12px] font-medium text-[#525650] cursor-pointer shrink-0 transition-all duration-200"
                  >
                    <img src="/assets/figma/v2/s16-imgContainer2.svg" alt="" width={11} height={12} />
                    <span>Remove / நீக்கு</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* Footer CTA Card -> S17 */}
        <div className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[16px] p-6 flex flex-wrap items-center justify-between gap-4 atlas-shadow-sm">
          <div className="flex items-start gap-3 max-w-[380px]">
            <img src="/assets/figma/v2/s16-imgContainer4.svg" alt="" width={15} height={18} className="mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[#181917]">Ready for the field?</h2>
              <p className="text-[13px] text-[#525650] leading-[20px] mt-1">
                Cache sourced dossiers and drive times for a corridor before the ghat dead zones.
                Downloaded dossiers reopen offline; map tiles cache only as you view them.
              </p>
            </div>
          </div>

          <Link
            href="/trip-pack"
            className="h-[46px] px-6 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] font-semibold text-[12.5px] tracking-[0.02em] inline-flex items-center gap-2 no-underline transition-all duration-200 atlas-ease atlas-shadow-sm"
          >
            <span>Build a Trip Pack / தொகுப்பு</span>
            <img src="/assets/figma/v2/s16-imgContainer5.svg" alt="" width={12} height={12} />
          </Link>
        </div>

        <p className="text-center font-mono text-[11px] text-[#7d8179]">
          Saved in this browser&apos;s local storage. Clearing site storage removes these bookmarks.
        </p>
      </div>
    </AppShell>
  );
}
