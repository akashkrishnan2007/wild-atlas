'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';
import { CATEGORY_LABELS, SEVERITY_LABELS, type AlertsResponse } from '@/lib/alerts/types';
import { useAppStore } from '@/lib/store';

/**
 * Home-page safety strip. It never prompts for location: it uses the position
 * already shared on the map, otherwise it shows the regional feed.
 */
export function SafetyStrip() {
  const { language, liveUserLocation } = useAppStore();
  const [data, setData] = useState<AlertsResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      api
        .alerts({
          lat: liveUserLocation?.lat ?? null,
          lon: liveUserLocation?.lon ?? null,
          lang: language,
        })
        .then((response) => {
          if (!cancelled) setData(response);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 5 * 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [language, liveUserLocation?.lat, liveUserLocation?.lon]);

  if (!data) return null;

  const top = data.alerts[0] ?? null;
  const redCount = data.alerts.filter((alert) => alert.severity === 'RED').length;

  if (!top) {
    return (
      <section className="border-b border-[#e6e1d8] bg-[#faf8f4]">
        <div className="atlas-container py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="size-[7px] rounded-full bg-[#1d7a4c]" />
            <p className="text-[12.5px] text-[#41453f]">
              {language === 'en'
                ? 'Safety feed monitored · no active landslide, flood or closure alert in range'
                : 'பாதுகாப்பு கண்காணிப்பு · சுற்றளவில் நிலச்சரிவு, வெள்ளம் அல்லது சாலை மூடல் இல்லை'}
            </p>
          </div>
          <Link
            href="/alerts"
            className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline hover:underline"
          >
            {language === 'en' ? 'Open safety feed →' : 'எச்சரிக்கைகள் →'}
          </Link>
        </div>
      </section>
    );
  }

  const isRed = top.severity === 'RED';
  return (
    <section
      className={`border-b ${
        isRed ? 'border-[#f2c6bc] bg-[#fbe9e5]' : 'border-[#eed4a8] bg-[#fdf2df]'
      }`}
    >
      <div className="atlas-container py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span
            className={`mt-[3px] size-[8px] shrink-0 rounded-full ${
              isRed ? 'bg-[#c53924]' : 'bg-[#c98a2e]'
            }`}
          />
          <div className="min-w-0">
            <p
              className={`font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${
                isRed ? 'text-[#8e2c1b]' : 'text-[#7a4c09]'
              }`}
            >
              {SEVERITY_LABELS[top.severity][language]} ·{' '}
              {CATEGORY_LABELS[top.category][language]}
              {redCount > 1
                ? language === 'en'
                  ? ` · ${redCount} active`
                  : ` · ${redCount} செயலில்`
                : ''}
            </p>
            <p className="text-[13px] font-semibold text-[#181917] truncate max-w-[70ch]">
              {top.headline[language] || top.headline.en || top.headline.ta}
            </p>
            <p className="font-mono text-[10.5px] text-[#525650]">
              {top.areaLabel ? `${top.areaLabel} · ` : ''}
              {top.verified
                ? language === 'en'
                  ? 'official / verified'
                  : 'அதிகாரப்பூர்வம்'
                : language === 'en'
                  ? 'unconfirmed media report'
                  : 'உறுதியில்லாத ஊடக செய்தி'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/alerts"
            className={`h-[38px] px-4 rounded-[9px] text-[12px] font-semibold no-underline inline-flex items-center transition-colors ${
              isRed
                ? 'bg-[#8e2c1b] text-[#faf8f4] hover:bg-[#742315]'
                : 'bg-[#7a4c09] text-[#faf8f4] hover:bg-[#613a06]'
            }`}
          >
            {language === 'en' ? 'SEE ALERT' : 'எச்சரிக்கை பார்'}
          </Link>
          <Link
            href="/plans"
            className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline hover:underline"
          >
            Safety Pass
          </Link>
        </div>
      </div>
    </section>
  );
}
