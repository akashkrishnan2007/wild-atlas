'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';
import { googleMapsDirectionsUrl } from '@/lib/maps/directions';
import {
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  type AlertsResponse,
  type SafetyAlertDto,
} from '@/lib/alerts/types';
import type { Language } from '@/lib/taxonomy';

type Props = {
  lat: number;
  lon: number;
  language: Language;
  origin?: { lat: number; lon: number } | null;
};

const tone = (severity: SafetyAlertDto['severity']) => {
  if (severity === 'RED') {
    return {
      wrap: 'border-[#f2c6bc] bg-[#fbe9e5]',
      dot: 'bg-[#c53924]',
      text: 'text-[#8e2c1b]',
    };
  }
  if (severity === 'AMBER') {
    return {
      wrap: 'border-[#eed4a8] bg-[#fdf2df]',
      dot: 'bg-[#c98a2e]',
      text: 'text-[#7a4c09]',
    };
  }
  return {
    wrap: 'border-[#e6e1d8] bg-[#f2efe9]',
    dot: 'bg-[#7d8179]',
    text: 'text-[#41453f]',
  };
};

/**
 * Place-level safety panel. It queries the destination footprint, not the
 * traveller's live position, so a dossier can warn before a drive starts.
 */
export function PlaceSafetyPanel({ lat, lon, language, origin }: Props) {
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    api
      .alerts({ lat, lon, radiusM: 25_000, lang: language })
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [lat, lon, language]);

  if (failed || !data) return null;

  const alerts = data.alerts.slice(0, 2);
  if (alerts.length === 0) {
    return (
      <section className="rounded-[12px] border border-[#b9d6c8] bg-[#e1ede7] px-4.5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="size-[7px] rounded-full bg-[#1d7a4c]" />
          <p className="text-[13px] text-[#153e31]">
            {language === 'ta'
              ? 'இந்த இடத்திற்கு அருகில் செயலில் உள்ள பாதுகாப்பு எச்சரிக்கை இல்லை.'
              : 'No active safety alert within 25 km of this access point.'}
          </p>
        </div>
        <Link
          href={`/alerts?lat=${lat}&lon=${lon}`}
          className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline hover:underline"
        >
          {language === 'ta' ? 'எச்சரிக்கைகள் →' : 'Safety feed →'}
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#525650]">
          {language === 'ta' ? 'இந்த இடத்திற்கான பாதுகாப்பு' : 'Safety at this place'}
        </h2>
        <Link
          href={`/alerts?lat=${lat}&lon=${lon}`}
          className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[#153e31] no-underline hover:underline"
        >
          {language === 'ta' ? 'அனைத்தும் →' : 'All alerts →'}
        </Link>
      </div>
      {alerts.map((alert) => {
        const style = tone(alert.severity);
        const mapsUrl = googleMapsDirectionsUrl({
          origin: origin ?? null,
          destination: { lat: alert.lat, lon: alert.lon },
        });
        return (
          <article
            key={alert.id}
            className={`rounded-[12px] border ${style.wrap} px-4.5 py-3.5 space-y-1.5`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className={`size-[7px] rounded-full ${style.dot}`} />
              <p className={`font-mono text-[10px] font-semibold uppercase tracking-[0.05em] ${style.text}`}>
                {SEVERITY_LABELS[alert.severity][language]} ·{' '}
                {CATEGORY_LABELS[alert.category][language]}
              </p>
              <span className="font-mono text-[10.5px] text-[#525650]">
                {alert.verified
                  ? language === 'ta'
                    ? 'அதிகாரப்பூர்வம்'
                    : 'official'
                  : language === 'ta'
                    ? 'உறுதியில்லை'
                    : 'unconfirmed'}
              </span>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto font-mono text-[10.5px] font-semibold text-[#153e31] no-underline hover:underline"
              >
                {language === 'ta' ? 'வழிகாட்டு →' : 'Navigate →'}
              </a>
            </div>
            <p className="text-[13.5px] font-semibold text-[#181917] leading-snug">
              {alert.headline[language] || alert.headline.en || alert.headline.ta}
            </p>
            <p className="text-[12px] text-[#525650] leading-[1.55]">
              {alert.body[language] || alert.body.en || alert.body.ta}
            </p>
          </article>
        );
      })}
      {data.meta.planTier !== 'PRO' && (
        <p className="font-mono text-[10.5px] text-[#7d8179]">
          {language === 'ta'
            ? 'உடனடி ஆபத்து எப்போதும் இலவசம். '
            : 'Immediate danger is always free. '}
          <Link href="/plans" className="text-[#153e31] no-underline hover:underline">
            {language === 'ta' ? 'Safety Pass' : 'Safety Pass'}
          </Link>
          {language === 'ta'
            ? ' பரந்த எச்சரிக்கைகள் மற்றும் வீடியோவைத் திறக்கிறது.'
            : ' unlocks wider advisories and video briefings.'}
        </p>
      )}
    </section>
  );
}
