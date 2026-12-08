'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import {
  analyticsConfigured,
  disableAnalytics,
  initAnalytics,
  readAnalyticsConsent,
  trackPageView,
  writeAnalyticsConsent,
  type AnalyticsChoice,
} from '@/lib/analytics';

export function AnalyticsSettings() {
  const pathname = usePathname();
  const { language } = useAppStore();
  const [choice, setChoice] = useState<AnalyticsChoice | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoice(readAnalyticsConsent()?.choice ?? null);
    setReady(true);
  }, []);

  if (!analyticsConfigured() || !ready) return null;

  const update = (next: AnalyticsChoice) => {
    writeAnalyticsConsent(next);
    setChoice(next);
    if (next === 'granted') {
      void initAnalytics().then(() => trackPageView(pathname));
    } else {
      disableAnalytics();
    }
  };

  const ta = language === 'ta';
  const status =
    choice === 'granted'
      ? ta
        ? 'இயக்கத்தில் · பெயரில்லா பக்கப் பார்வைகள்'
        : 'On · anonymous page views'
      : choice === 'denied'
        ? ta
          ? 'முடக்கப்பட்டது'
          : 'Off'
        : ta
          ? 'முடக்கப்பட்டது (இன்னும் தேர்ந்தெடுக்கவில்லை)'
          : 'Off (not decided yet)';

  return (
    <div className="bg-white border border-[#e6e1d8] rounded-[16px] atlas-shadow-sm p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[17px] font-semibold text-[#181917]">
            Analytics consent
          </h2>
          <p className="font-tamil text-[13px] text-[#525650] mt-0.5">
            பகுப்பாய்வு அனுமதி
          </p>
          <p className="text-[12px] leading-[1.6] text-[#525650] mt-1 max-w-[560px]">
            {ta
              ? 'பெயரில்லா பக்கப் பார்வைகள் மட்டும். தேடல் உரை, ஆயத்தொலைவுகள், அமர்வுப் பதிவு அல்லது சுயவிவரம் இல்லை. நீங்கள் அனுமதித்தால் மட்டுமே PostHog ஏற்றப்படும்.'
              : 'Anonymous page views only. No search text, coordinates, session recording or person profile. PostHog loads only after you allow it.'}
          </p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[9.5px] font-semibold uppercase tracking-[0.05em] ${
            choice === 'granted'
              ? 'border-[#b9d6c8] bg-[#e3f1e8] text-[#145335]'
              : 'border-[#e6e1d8] bg-[#f2efe9] text-[#525650]'
          }`}
        >
          {status}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#e6e1d8] pt-3">
        {choice !== 'granted' && (
          <button
            type="button"
            onClick={() => update('granted')}
            className="h-[38px] px-4 rounded-[8px] bg-[#153e31] text-[#faf8f4] text-[11px] font-semibold hover:bg-[#0e2c22] transition-colors"
          >
            {ta ? 'பெயரில்லா பகுப்பாய்வை அனுமதி' : 'Allow anonymous analytics'}
          </button>
        )}
        {choice !== 'denied' && (
          <button
            type="button"
            onClick={() => update('denied')}
            className="h-[38px] px-4 rounded-[8px] border border-[#cfc9bd] bg-white text-[#525650] text-[11px] font-semibold hover:bg-[#f2efe9] transition-colors"
          >
            {ta ? 'முடக்கு' : 'Turn off'}
          </button>
        )}
        <Link
          href="/privacy"
          className="ml-auto font-mono text-[10px] uppercase tracking-[0.04em] text-[#153e31] underline underline-offset-2"
        >
          {ta ? 'தனியுரிமைக் குறிப்பு' : 'Privacy note'} →
        </Link>
      </div>
    </div>
  );
}
