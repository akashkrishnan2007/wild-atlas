'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, ApiError } from '@/lib/api-client';
import { FACETS, FACET_META } from '@/lib/taxonomy';
import type { Facet, Language, TownCard } from '@/lib/store';

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (next: {
    baseTown: string | null;
    withinMinutes: number;
    facets: Facet[];
  }) => void;
  baseTowns: TownCard[];
  activeBaseTown: string | null;
  activeWithinMinutes: number;
  activeFacets: Facet[];
  language: Language;
  initialCount?: number;
}

const REACH_OPTIONS = [30, 60, 90] as const;

export function FilterModal({
  isOpen,
  onClose,
  onApply,
  baseTowns,
  activeBaseTown,
  activeWithinMinutes,
  activeFacets,
  language,
  initialCount = 0,
}: FilterModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  const [draftTown, setDraftTown] = useState<string | null>(activeBaseTown);
  const [draftWithin, setDraftWithin] = useState<number>(activeWithinMinutes);
  const [draftFacets, setDraftFacets] = useState<Facet[]>(activeFacets);
  const [previewCount, setPreviewCount] = useState<number>(initialCount);
  const [matrixUnavailable, setMatrixUnavailable] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftTown(activeBaseTown);
      setDraftWithin(activeWithinMinutes);
      setDraftFacets(activeFacets);
      setPreviewCount(initialCount);
      setMatrixUnavailable(false);
    }
  }, [isOpen, activeBaseTown, activeWithinMinutes, activeFacets, initialCount]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const runPreview = async () => {
      setIsChecking(true);
      setMatrixUnavailable(false);
      try {
        if (draftTown) {
          const res = await api.reach(
            draftTown,
            draftWithin,
            draftFacets.length ? draftFacets : undefined,
          );
          if (!cancelled) setPreviewCount(res.count);
        } else {
          const res = await api.places({
            facets: draftFacets.length ? draftFacets : undefined,
            limit: 200,
          });
          if (!cancelled) setPreviewCount(res.count);
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiError && err.message === 'MATRIX_UNAVAILABLE') {
            setMatrixUnavailable(true);
            setPreviewCount(0);
          }
        }
      } finally {
        if (!cancelled) setIsChecking(false);
      }
    };
    runPreview();
    return () => {
      cancelled = true;
    };
  }, [isOpen, draftTown, draftWithin, draftFacets]);

  if (!isOpen || typeof document === 'undefined') return null;

  const gatewayTowns = baseTowns.filter((t) => t.isGateway);
  const hillTowns = baseTowns.filter((t) => !t.isGateway && (t.elevationM ?? 0) >= 600);
  const cityTowns = baseTowns.filter((t) => !t.isGateway && (t.elevationM ?? 0) < 600);

  const toggleFacet = (facet: Facet) => {
    setDraftFacets((prev) =>
      prev.includes(facet) ? prev.filter((f) => f !== facet) : [...prev, facet],
    );
  };

  const handleReset = () => {
    setDraftTown(null);
    setDraftWithin(60);
    setDraftFacets([]);
  };

  const labelShow =
    previewCount === 0
      ? language === 'ta'
        ? 'இடங்கள் இல்லை — நேரத்தை அதிகரிக்கவும்'
        : 'No places — widen the reach'
      : language === 'ta'
        ? `${previewCount} இடங்களைக் காட்டு`
        : `SHOW ${previewCount} PLACES / ${previewCount} இடங்களைக் காட்டு`;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-modal-title"
      className="fixed inset-0 z-50 bg-[#1c1c1a]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <div
        ref={modalRef}
        className="relative w-full max-w-[580px] bg-white rounded-[8px] shadow-2xl overflow-hidden flex flex-col max-h-[calc(100dvh-2rem)]"
      >
        {/* Top Metadata Ribbon */}
        <div className="bg-[#f6f3ef] px-8 py-2.5 flex items-center justify-between border-b border-[#e5e2de]">
          <div className="flex items-center gap-2">
            <span className="size-[6px] rounded-full bg-[#1e4e3f]" />
            <span className="font-mono text-[12px] text-[#5c5f5a] uppercase">
              QUERY PARAMETERS // 60KM PERIMETER
            </span>
          </div>
          <span className="font-mono text-[12px] text-[#5c5f5a] tracking-[0.6px]">
            DOC: S4-FLT
          </span>
        </div>

        {/* Title Row */}
        <div className="px-8 pt-7 pb-3 flex items-baseline justify-between">
          <div className="flex items-baseline gap-2.5">
            <h2
              id="filter-modal-title"
              className="text-[24px] font-semibold tracking-[-0.6px] text-[#1c1c1a]"
            >
              {language === 'ta' ? 'வடிகட்டி' : 'Filters'}
            </h2>
            {language === 'en' && (
              <span className="font-tamil text-[16px] text-[#5c5f5a]">வடிகட்டி</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="text-[12px] font-semibold uppercase tracking-[0.6px] text-[#5c5f5a] hover:text-[#1c1c1a] cursor-pointer"
          >
            {language === 'ta' ? 'மீட்டமை' : 'RESET'}
          </button>
        </div>

        {/* Scrollable Sequence: 1. Base Town -> 2. Within -> 3. Facets */}
        <div className="flex-1 overflow-y-auto px-8 py-4 space-y-7">
          {/* 1. Base Town (Strict First) */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-baseline gap-1.5 text-[#5c5f5a]">
                <span className="text-[12px] font-semibold uppercase tracking-[0.6px]">
                  {language === 'ta' ? 'அடித்தள நகரம்' : 'BASE TOWN'}
                </span>
                {language === 'en' && (
                  <span className="font-tamil text-[13px]">/ அடித்தள நகரம்</span>
                )}
              </div>
              <span className="font-mono text-[12px] text-[#5c5f5a]">REQ-01</span>
            </div>

            <div className="relative">
              <select
                value={draftTown ?? ''}
                onChange={(e) => setDraftTown(e.target.value || null)}
                aria-label="Base town"
                className="w-full h-[44px] bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-3 pr-9 text-[14px] font-medium text-[#1c1c1a] appearance-none cursor-pointer focus:outline-none focus:border-[#003729]"
              >
                <option value="">
                  {language === 'ta' ? 'அனைத்து அடித்தள நகரங்களும் (60 கி.மீ)' : 'All Base Towns (Coimbatore 60 km)'}
                </option>
                {gatewayTowns.length > 0 && (
                  <optgroup label="Gateway">
                    {gatewayTowns.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {language === 'ta' ? t.name.ta : t.name.en}
                      </option>
                    ))}
                  </optgroup>
                )}
                {hillTowns.length > 0 && (
                  <optgroup label="Hill stations">
                    {hillTowns.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {language === 'ta' ? t.name.ta : t.name.en}
                      </option>
                    ))}
                  </optgroup>
                )}
                {cityTowns.length > 0 && (
                  <optgroup label="Cities & Plains">
                    {cityTowns.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {language === 'ta' ? t.name.ta : t.name.en}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <img
                src="/assets/figma/v2/s4-imgContainer.svg"
                alt=""
                width={8}
                height={15}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
              />
            </div>
            {matrixUnavailable && (
              <p className="mt-2 text-[12px] text-[#93000a]">
                {language === 'ta'
                  ? 'இந்த நகரத்திற்கான பயண நேரம் இன்னும் சரிபார்க்கப்படவில்லை.'
                  : 'Drive times for this town are not verified yet.'}
              </p>
            )}
          </section>

          {/* 2. Within */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-baseline gap-1.5 text-[#5c5f5a]">
                <span className="text-[12px] font-semibold uppercase tracking-[0.6px]">
                  {language === 'ta' ? 'இதற்குள்' : 'WITHIN'}
                </span>
                {language === 'en' && (
                  <span className="font-tamil text-[13px]">/ இதற்குள்</span>
                )}
              </div>
              <span className="font-mono text-[11px] uppercase text-[#5c5f5a]">
                TEMPORAL RADIAL
              </span>
            </div>
            <div className="grid grid-cols-3 bg-[#f6f3ef] rounded-[4px] p-1 gap-1">
              {REACH_OPTIONS.map((mins) => {
                const selected = draftWithin === mins;
                const disabled = !draftTown || matrixUnavailable;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={disabled}
                    onClick={() => setDraftWithin(mins)}
                    className={`h-[40px] rounded-[2px] text-[12px] font-semibold uppercase tracking-[0.6px] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      selected && !disabled
                        ? 'bg-[#1e4e3f] text-[#fcf9f5] shadow-sm'
                        : 'text-[#5c5f5a] hover:text-[#1c1c1a]'
                    }`}
                  >
                    {language === 'ta' ? `${mins} நிமி` : `${mins} MIN`}
                  </button>
                );
              })}
            </div>
            {!draftTown && (
              <p className="mt-1.5 font-mono text-[11px] text-[#5c5f5a]">
                {language === 'ta'
                  ? 'பயண நேர வடிகட்டிக்கு அடித்தள நகரத்தைத் தேர்ந்தெடுக்கவும்.'
                  : 'Select a base town to filter by road drive time.'}
              </p>
            )}
          </section>

          {/* 3. Facets */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-baseline gap-1.5 text-[#5c5f5a]">
                <span className="text-[12px] font-semibold uppercase tracking-[0.6px]">
                  {language === 'ta' ? 'வகைகள்' : 'FACETS'}
                </span>
                {language === 'en' && (
                  <span className="font-tamil text-[13px]">/ வகைகள்</span>
                )}
              </div>
              <span className="font-mono text-[12px] text-[#5c5f5a]">
                {draftFacets.length} ACTIVE
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {FACETS.map((facet) => {
                const isSelected = draftFacets.includes(facet);
                const label = language === 'ta' ? FACET_META[facet].ta : FACET_META[facet].en;
                return (
                  <button
                    key={facet}
                    type="button"
                    onClick={() => toggleFacet(facet)}
                    aria-pressed={isSelected}
                    className={`min-h-[44px] px-3.5 py-2 rounded-[4px] text-[12px] font-semibold uppercase tracking-[0.6px] inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#e4eee9] text-[#003729] border-[#bbedd9]'
                        : 'bg-[#f6f3ef] text-[#5c5f5a] border-transparent hover:border-[#e5e2de]'
                    }`}
                  >
                    <span>{label}</span>
                    {isSelected && (
                      <img src="/assets/figma/v2/s4-imgContainer1.svg" alt="" width={11} height={9} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Spatial Scope Note */}
          <div className="bg-[#f6f3ef] rounded-[4px] p-4 flex items-start gap-3 border border-[#e5e2de]">
            <img
              src="/assets/figma/v2/s4-imgMargin.svg"
              alt=""
              width={15}
              height={17}
              className="mt-0.5 shrink-0"
            />
            <div>
              <div className="font-mono text-[11px] font-bold uppercase tracking-[0.6px] text-[#1c1c1a] mb-1">
                SPATIAL SCOPE NOTE
              </div>
              <p className="text-[12px] leading-[18px] text-[#5c5f5a]">
                {language === 'ta'
                  ? 'கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவில் உள்ள சரிபார்க்கப்பட்ட இடங்கள் மட்டுமே காண்பிக்கப்படும்.'
                  : 'Filtered records include verified gazetteer sites, reserve forest fringes, and water bodies within the Coimbatore 60 km corridor.'}
              </p>
            </div>
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="p-6 bg-[#f6f3ef] border-t border-[#e5e2de]">
          <button
            type="button"
            disabled={previewCount === 0 || isChecking}
            onClick={() => {
              onApply({
                baseTown: draftTown,
                withinMinutes: draftWithin,
                facets: draftFacets,
              });
              onClose();
            }}
            className="w-full h-[48px] rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] disabled:opacity-50 disabled:cursor-not-allowed text-[#fcf9f5] font-semibold text-[12px] uppercase tracking-[0.6px] flex items-center justify-center gap-3 cursor-pointer transition-colors"
          >
            <span>{isChecking ? (language === 'ta' ? 'கணக்கிடுகிறது…' : 'CHECKING…') : labelShow}</span>
            {previewCount > 0 && !isChecking && (
              <img src="/assets/figma/v2/s4-imgContainer4.svg" alt="" width={12} height={12} />
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
