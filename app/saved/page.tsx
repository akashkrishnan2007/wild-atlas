'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { AccessBadge, FacetBadge } from '@/components/ui/Badges';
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
      <div className="max-w-[860px] mx-auto px-4 md:px-6 py-8 space-y-6">
        {/* Navigation & Archival Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/map"
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.72px] text-[#5c5f5a] hover:text-[#1c1c1a] no-underline"
          >
            <img src="/assets/figma/v2/s16-imgContainer.svg" alt="" width={11} height={11} />
            <span>Map / வரைபடம்</span>
          </Link>
          <span className="font-mono text-[12px] tracking-[0.6px] uppercase text-[#5c5f5a]">
            ARCHIVE REF: TN-CBE-SAVED
          </span>
        </div>

        {/* Header Section */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-[30px] md:text-[32px] font-semibold tracking-[-0.8px] text-[#1c1c1a]">
              Saved
            </h1>
            <span className="font-tamil text-[20px] text-[#5c5f5a]">/ சேமிக்கப்பட்டவை</span>
            <span className="ml-auto bg-[#dee0da] px-2.5 py-0.5 rounded-[12px] font-mono text-[12px] text-[#404945]">
              {hydrated ? `${items.length} verified ${items.length === 1 ? 'place' : 'places'}` : '…'}
            </span>
          </div>

          <div className="bg-[#f6f3ef] rounded-[4px] px-4 py-2.5 flex items-start gap-2.5 border border-[#e5e2de]">
            <img src="/assets/figma/v2/s16-imgContainer1.svg" alt="" width={14} height={12} className="mt-1 shrink-0" />
            <p className="text-[13px] text-[#5c5f5a] leading-[20px]">
              Saved on this device only.{' '}
              <span className="font-tamil">/ இந்தச் சாதனத்தில் மட்டும் சேமிக்கப்படுகிறது.</span>{' '}
              <span className="font-mono text-[12px] text-[#404945]">
                Stored in client localStorage without tracking.
              </span>
            </p>
          </div>
        </div>

        {/* Saved List / Empty State */}
        {hydrated && items.length === 0 ? (
          <div className="bg-white rounded-[8px] border border-[#e5e2de] shadow-sm p-10 text-center space-y-3">
            <p className="text-[16px] font-semibold text-[#1c1c1a]">
              Nothing saved yet. Tap Save on any dossier.
            </p>
            <p className="font-tamil text-[14px] text-[#5c5f5a]">
              இன்னும் எதுவும் சேமிக்கப்படவில்லை. ஏதேனும் ஒரு விவரத்தில் Save அழுத்துங்கள்.
            </p>
            <div className="pt-2">
              <Link
                href="/map"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-[4px] bg-[#003729] text-white text-[12px] font-semibold uppercase tracking-[0.6px] no-underline"
              >
                {language === 'ta' ? 'வரைபடத்தைத் திற' : 'Explore Map'}
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-[8px] border border-[#e5e2de] shadow-sm divide-y divide-[#e5e2de] overflow-hidden">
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
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#fcf9f5] transition-colors"
                >
                  <Link
                    href={`/place/${item.slug}`}
                    className="flex items-center gap-4 flex-1 min-w-[240px] no-underline"
                  >
                    <div className="size-[64px] rounded-[2px] bg-[#ebe8e4] overflow-hidden shrink-0 flex items-center justify-center">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.name[language] || item.name.en}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-mono text-[9px] text-[#5c5f5a]">ARCHIVE</span>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <h2 className="text-[16px] font-semibold text-[#1c1c1a] truncate">
                        {item.name.en}{' '}
                        <span className="font-tamil font-normal text-[#5c5f5a]">
                          / {item.name.ta}
                        </span>
                      </h2>

                      {item.distanceText && (
                        <p className="font-mono text-[12px] text-[#5c5f5a] truncate">
                          {item.distanceText}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {item.accessStatus && (
                          <AccessBadge status={item.accessStatus} lang={language} size="xs" />
                        )}
                        {inPack && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#bbedd9] text-[#003729] font-mono text-[10px] font-bold">
                            <img src="/assets/figma/v2/s16-imgContainer3.svg" alt="" width={8} height={8} />
                            <span>In offline pack</span>
                          </span>
                        )}
                        {item.facets?.slice(0, 1).map((f) => (
                          <FacetBadge key={f} facet={f} lang={language} />
                        ))}
                        {verifiedDate && (
                          <span className="font-mono text-[11px] text-[#5c5f5a]">
                            Audited {verifiedDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleRemove(item.slug)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] border border-[#e5e2de] hover:border-[#ba1a1a]/40 hover:text-[#93000a] text-[12px] text-[#5c5f5a] cursor-pointer shrink-0"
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
        <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[8px] p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 max-w-[360px]">
            <img src="/assets/figma/v2/s16-imgContainer4.svg" alt="" width={15} height={18} className="mt-1 shrink-0" />
            <div>
              <h2 className="text-[16px] font-semibold text-[#1c1c1a]">Ready for the field?</h2>
              <p className="text-[13px] text-[#5c5f5a] leading-[20px] mt-1">
                Bundle verified places with offline dossiers into an archival transit packet for
                zero-connectivity zones.
              </p>
            </div>
          </div>

          <Link
            href="/trip-pack"
            className="h-[46px] px-6 rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] text-white font-semibold text-[12px] uppercase tracking-[0.6px] inline-flex items-center gap-2 no-underline transition-colors"
          >
            <span>BUILD A TRIP PACK / தொகுப்பு</span>
            <img src="/assets/figma/v2/s16-imgContainer5.svg" alt="" width={12} height={12} />
          </Link>
        </div>

        <p className="text-center font-mono text-[11px] text-[#5c5f5a]">
          Survives offline reload. Clearing browser storage will purge these local bookmarks.
        </p>
      </div>
    </AppShell>
  );
}
