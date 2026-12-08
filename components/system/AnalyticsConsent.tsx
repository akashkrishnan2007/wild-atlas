'use client';

import { useCallback, useEffect, useState } from 'react';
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

const COPY = {
  en: {
    eyebrow: 'ANALYTICS · OPT-IN',
    title: 'Help us see which dossiers are useful.',
    body: 'Anonymous page views only. No search text, no coordinates, no session recording, no profile. Nothing loads unless you allow it.',
    allow: 'Allow anonymous analytics',
    deny: 'No thanks',
    privacy: 'Read the privacy note',
  },
  ta: {
    eyebrow: 'பகுப்பாய்வு · விருப்பத்தேர்வு',
    title: 'எந்த ஆவணங்கள் பயனுள்ளவை என்பதை அறிய உதவுங்கள்.',
    body: 'பெயரில்லா பக்கப் பார்வைகள் மட்டும். தேடல் உரை, ஆயத்தொலைவுகள், அமர்வுப் பதிவு அல்லது சுயவிவரம் இல்லை. நீங்கள் அனுமதித்தால் மட்டுமே இயங்கும்.',
    allow: 'பெயரில்லா பகுப்பாய்வை அனுமதி',
    deny: 'வேண்டாம்',
    privacy: 'தனியுரிமைக் குறிப்பைப் படி',
  },
} as const;

export function AnalyticsConsent() {
  const pathname = usePathname();
  const { language } = useAppStore();
  const [choice, setChoice] = useState<AnalyticsChoice | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setChoice(readAnalyticsConsent()?.choice ?? null);
    setReady(true);

    const refresh = () => setChoice(readAnalyticsConsent()?.choice ?? null);
    window.addEventListener('wild-atlas:analytics-consent', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('wild-atlas:analytics-consent', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    if (!ready || choice !== 'granted') return;
    void initAnalytics().then(() => trackPageView(pathname));
  }, [ready, choice, pathname]);

  const decide = useCallback((next: AnalyticsChoice) => {
    writeAnalyticsConsent(next);
    setChoice(next);
    if (next === 'granted') {
      void initAnalytics();
    } else {
      disableAnalytics();
    }
  }, []);

  if (!ready || !analyticsConfigured() || choice !== null) return null;

  const copy = COPY[language];

  return (
    <aside
      role="dialog"
      aria-label={copy.eyebrow}
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-[720px] rounded-[14px] border border-[#cfc9bd] bg-[#faf8f4] p-4 atlas-shadow-float md:inset-x-6 md:bottom-6 md:p-5"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="max-w-[470px]">
          <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#b06a12]">
            {copy.eyebrow}
          </p>
          <p className={`mt-1 text-[14px] font-semibold text-[#181917] ${language === 'ta' ? 'font-tamil' : ''}`}>
            {copy.title}
          </p>
          <p className={`mt-1 text-[12px] leading-[1.55] text-[#525650] ${language === 'ta' ? 'font-tamil' : ''}`}>
            {copy.body}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => decide('denied')}
            className="min-h-[38px] rounded-[8px] border border-[#cfc9bd] bg-white px-3 text-[11px] font-semibold text-[#525650] transition-colors hover:bg-[#f2efe9]"
          >
            {copy.deny}
          </button>
          <button
            type="button"
            onClick={() => decide('granted')}
            className="min-h-[38px] rounded-[8px] bg-[#153e31] px-3.5 text-[11px] font-semibold text-[#faf8f4] transition-colors hover:bg-[#0e2c22]"
          >
            {copy.allow}
          </button>
        </div>
      </div>
      <Link
        href="/privacy"
        className="mt-2 inline-block font-mono text-[10px] uppercase tracking-[0.04em] text-[#153e31] underline underline-offset-2"
      >
        {copy.privacy} →
      </Link>
    </aside>
  );
}
