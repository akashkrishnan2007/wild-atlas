'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ProbeResponse } from '@/lib/probe/types';
import type { Language } from '@/lib/store';

type Props = {
  point: { lat: number; lon: number };
  name?: string | null;
  language: Language;
  onClose: () => void;
};

const KIND_LABEL: Record<string, string> = {
  GOVERNMENT: 'OFFICIAL',
  WIKIPEDIA: 'ENCYCLOPAEDIA',
  OPENSTREETMAP: 'OPEN MAP',
  CATALOGUE: 'CATALOGUE',
};

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export function SpotProbePanel({ point, name, language, onClose }: Props) {
  const [data, setData] = useState<ProbeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData(null);

    const params = new URLSearchParams({
      lat: String(point.lat),
      lon: String(point.lon),
    });
    if (name?.trim()) params.set('name', name.trim());

    fetch(`/api/probe?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(body?.error?.message ?? `Probe failed (${response.status}).`);
        }
        return body as ProbeResponse;
      })
      .then((body) => {
        setData(body);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Probe failed.');
        setLoading(false);
      });

    return () => controller.abort();
  }, [point.lat, point.lon, name]);

  const copyCoordinates = async () => {
    const text = `${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const candidate = data?.candidate ?? null;
  const officialCount = data?.evidence.filter((entry) => entry.official).length ?? 0;

  return (
    <div className="absolute bottom-4 left-4 right-4 sm:right-auto z-30 w-full sm:max-w-[460px] max-h-[68%] overflow-y-auto atlas-scroll rounded-[14px] border border-[#e6e1d8] bg-[#faf8f4]/98 backdrop-blur-md atlas-shadow-float">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#e6e1d8] bg-[#f2efe9]/95 px-4 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="size-[7px] rounded-full bg-[#e87947]" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#7b3f2a]">
            {language === 'ta' ? 'கள ஆய்வு' : 'FIELD PROBE'}
          </span>
          <span className="font-mono text-[9.5px] text-[#7d8179]">NOT A DOSSIER</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close field probe"
          className="size-6 rounded-full border border-[#d7d4cc] bg-white text-[#525650] hover:bg-[#eae6de] cursor-pointer text-[14px] leading-none"
        >
          ×
        </button>
      </div>

      <div className="p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-[17px] font-semibold leading-tight text-[#181917]">
              {loading ? (language === 'ta' ? 'ஆதாரங்களைத் தேடுகிறது…' : 'Reading sources…') : candidate?.name ?? 'Unnamed point'}
            </h3>
            <p className="mt-1 font-mono text-[10px] text-[#6a6e67] tabular-nums">
              {point.lat.toFixed(5)}, {point.lon.toFixed(5)}
              {candidate?.nearestTown
                ? ` · ${candidate.nearestTown.distanceKm} km from ${candidate.nearestTown.name}`
                : ''}
            </p>
          </div>
          {candidate && (
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.04em] ${
                candidate.confidence === 'CORROBORATED'
                  ? 'border-[#bddcc8] bg-[#e3f1e8] text-[#145335]'
                  : 'border-[#e4c3bc] bg-[#f9ece9] text-[#8e2c1b]'
              }`}
            >
              {candidate.confidence === 'CORROBORATED'
                ? language === 'ta'
                  ? 'இரு ஆதாரங்கள்'
                  : '2+ SOURCES'
                : language === 'ta'
                  ? 'சரிபார்க்கப்படவில்லை'
                  : 'UNVERIFIED'}
            </span>
          )}
        </div>

        {loading && (
          <div className="space-y-2" role="status">
            <div className="h-2.5 w-4/5 animate-pulse rounded bg-[#eae6de]" />
            <div className="h-2.5 w-full animate-pulse rounded bg-[#eae6de]" />
            <div className="h-2.5 w-3/5 animate-pulse rounded bg-[#eae6de]" />
            <p className="pt-1 font-mono text-[10px] text-[#7d8179]">
              OSM · Wikipedia · district · reserve
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-[10px] border border-[#e4c3bc] bg-[#f9ece9] p-3 text-[12px] text-[#8e2c1b]">
            {error}
          </div>
        )}

        {data && candidate && (
          <>
            {data.region.displayName && (
              <p className="text-[11.5px] leading-[1.45] text-[#525650]">
                {data.region.displayName}
              </p>
            )}

            {candidate.summary && (
              <p className="text-[12.5px] leading-[1.5] text-[#2f332f]">
                {candidate.summary}
              </p>
            )}

            {candidate.facets.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {candidate.facets.map((facet) => (
                  <span
                    key={facet}
                    className="rounded-[5px] border border-[#e2ddd3] bg-white px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.03em] text-[#525650]"
                  >
                    {facet}
                  </span>
                ))}
                {candidate.category && (
                  <span className="rounded-[5px] bg-[#eae6de] px-1.5 py-0.5 font-mono text-[9px] text-[#525650]">
                    {candidate.category}
                  </span>
                )}
              </div>
            )}

            {candidate.accessHint && (
              <div className="rounded-[10px] border border-[#f0dba8] bg-[#fbf1dc] p-2.5">
                <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.05em] text-[#855108]">
                  {language === 'ta' ? 'அணுகல் துப்பு · உறுதி செய்யப்படவில்லை' : 'ACCESS CLUE · NOT CONFIRMED'}
                </p>
                <p className="mt-1 text-[11.5px] leading-[1.45] text-[#5f3d08]">
                  {candidate.accessHint}
                </p>
              </div>
            )}

            {candidate.matchedDossier && (
              <Link
                href={`/place/${candidate.matchedDossier.slug}`}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-[#b9d6c8] bg-[#e3f1e8] px-3 py-2.5 text-[#145335] no-underline hover:bg-[#d7ebde]"
              >
                <span>
                  <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.05em]">
                    {language === 'ta' ? ' வெளியிடப்பட்ட ஆவணம்' : 'PUBLISHED DOSSIER'}
                  </span>
                  <span className="text-[13px] font-semibold">{candidate.matchedDossier.name}</span>
                </span>
                <span className="font-mono text-[10px]">
                  {candidate.matchedDossier.distanceM} m →
                </span>
              </Link>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.05em] text-[#6a6e67]">
                <span>
                  {language === 'ta'
                    ? `ஆதாரங்கள் (${data.evidence.length})`
                    : `EVIDENCE (${data.evidence.length})`}
                </span>
                <span>{officialCount > 0 ? `${officialCount} OFFICIAL` : 'NO OFFICIAL MATCH'}</span>
              </div>

              {data.evidence.length === 0 && (
                <p className="rounded-[8px] border border-[#e6e1d8] bg-white p-2.5 text-[11.5px] text-[#6a6e67]">
                  {language === 'ta'
                    ? 'இந்த இடத்திற்கு ஆதாரம் எதுவும் கிடைக்கவில்லை.'
                    : 'No source returned evidence for this point.'}
                </p>
              )}

              {data.evidence.map((entry) => (
                <a
                  key={entry.id}
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-[9px] border border-[#e6e1d8] bg-white p-2.5 no-underline transition-colors hover:border-[#153e31]/35 hover:bg-[#fbf8f3]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.05em] text-[#7b3f2a]">
                      {KIND_LABEL[entry.kind] ?? entry.kind}
                      {entry.official ? ' · OFFICIAL' : ''}
                    </span>
                    <span className="font-mono text-[8.5px] text-[#7d8179]">
                      {entry.distanceM !== null ? `${entry.distanceM} m · ` : ''}
                      {formatDate(entry.retrievedAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] font-semibold leading-snug text-[#181917]">
                    {entry.title}
                  </p>
                  <p className="font-mono text-[9px] text-[#7d8179]">{entry.publisher}</p>
                  {entry.snippet && (
                    <p className="mt-1 line-clamp-3 text-[11px] leading-[1.4] text-[#525650]">
                      {entry.snippet}
                    </p>
                  )}
                </a>
              ))}
            </div>

            {data.warnings.length > 0 && (
              <ul className="space-y-1 border-t border-[#e6e1d8] pt-2.5">
                {data.warnings.slice(0, 3).map((warning) => (
                  <li key={warning} className="flex gap-1.5 text-[10.5px] leading-[1.4] text-[#7d8179]">
                    <span className="text-[#c98212]">•</span>
                    <span>{warning}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={copyCoordinates}
                className="rounded-[6px] border border-[#d7d4cc] bg-white px-2 py-1 font-mono text-[9.5px] font-semibold uppercase text-[#41453f] hover:bg-[#f2efe9] cursor-pointer"
              >
                {copied ? (language === 'ta' ? 'நகலெடுக்கப்பட்டது' : 'COPIED') : language === 'ta' ? 'இடத்தை நகலெடு' : 'COPY COORDS'}
              </button>
              <Link
                href={`/method#report`}
                className="font-mono text-[9.5px] font-semibold uppercase text-[#8e2c1b] underline"
              >
                {language === 'ta' ? 'திருத்தம் சொல்லுங்கள்' : 'REPORT A CORRECTION'}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
