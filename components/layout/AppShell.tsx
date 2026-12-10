'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { getCachedPacks } from '@/lib/offline-pack';

interface AppShellProps {
  children: React.ReactNode;
  activeNav?: 'home' | 'map' | 'search' | 'saved' | 'trip-pack' | 'method' | 'settings' | 'alerts';
  showOfflineBanner?: boolean;
  offlineBannerSubtitle?: string;
  hideFooter?: boolean;
}

export function AppShell({
  children,
  activeNav,
  showOfflineBanner,
  offlineBannerSubtitle,
  hideFooter = false,
}: AppShellProps) {
  const pathname = usePathname();
  const { language, setLanguage } = useAppStore();
  const [isOnline, setIsOnline] = useState(true);
  const [backOnlineToast, setBackOnlineToast] = useState(false);
  const [cachedLabel, setCachedLabel] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(window.navigator.onLine);

    const refreshCachedLabel = () => {
      const packs = Object.values(getCachedPacks());
      if (packs.length > 0) {
        const first = packs[0];
        const mb = Math.max(1, Math.round(first.bytes / (1024 * 1024)));
        const dateStr = new Date(first.syncedAt).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        setCachedLabel(`Showing cached ${first.corridor} Trip Pack (${mb} MB) · Last synced ${dateStr}`);
      } else {
        setCachedLabel(null);
      }
    };

    refreshCachedLabel();

    const handleOffline = () => {
      setIsOnline(false);
      setBackOnlineToast(false);
      refreshCachedLabel();
    };
    const handleOnline = () => {
      setIsOnline(true);
      setBackOnlineToast(true);
      setTimeout(() => setBackOnlineToast(false), 4000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('wild-atlas-packs-change', refreshCachedLabel);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('wild-atlas-packs-change', refreshCachedLabel);
    };
  }, []);

  const resolvedActive =
    activeNav ??
    (pathname === '/'
      ? 'home'
      : pathname.startsWith('/map')
        ? 'map'
      : pathname.startsWith('/search')
        ? 'search'
        : pathname.startsWith('/saved')
          ? 'saved'
          : pathname.startsWith('/alerts')
            ? 'alerts'
            : pathname.startsWith('/trip')
            ? 'trip-pack'
            : pathname.startsWith('/method')
              ? 'method'
              : pathname.startsWith('/settings')
                ? 'settings'
                : undefined);

  const navItems: Array<{ key: NonNullable<AppShellProps['activeNav']>; href: string; label: string }> = [
    { key: 'home', href: '/', label: 'HOME' },
    { key: 'map', href: '/map', label: 'ATLAS' },
    { key: 'alerts', href: '/alerts', label: 'ALERTS' },
    { key: 'search', href: '/search', label: 'SEARCH' },
    { key: 'trip-pack', href: '/trip-pack', label: 'TRIP PACK' },
    { key: 'method', href: '/method', label: 'METHOD' },
    { key: 'settings', href: '/settings', label: 'SETTINGS' },
  ];

  const offlineActive = showOfflineBanner || !isOnline;

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f4] text-[#181917] font-sans">
      {/* S1 Exploration Header - Enhanced with subtle depth */}
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#e6e1d8]">
        <div className="atlas-container h-[64px] flex items-center justify-between gap-3 lg:gap-6">
          <Link href="/" className="flex flex-col shrink-0 no-underline group">
            <span className="font-display text-[19px] md:text-[21px] font-semibold tracking-[-0.02em] leading-[22px] text-[#153e31] group-hover:text-[#0e2c22] transition-colors">
              Wild Atlas
            </span>
            <span className="hidden lg:block text-[11px] leading-[14px] text-[#525650] tracking-[0.01em] mt-0.5">
              Coimbatore &amp; Western Ghats Field Dossier
            </span>
          </Link>

          <div className="flex items-center gap-3 lg:gap-5 min-w-0">
            {/* Language Toggle */}
            <div
              className="flex items-center border border-[#cfc9bd] rounded-[10px] bg-white/90 p-0.5 shrink-0 atlas-shadow-sm"
              role="group"
              aria-label="Language"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 rounded-[7px] text-[11px] font-semibold uppercase tracking-[0.04em] cursor-pointer transition-all duration-200 atlas-ease ${
                  language === 'en'
                    ? 'bg-[#e1ede7] text-[#153e31]'
                    : 'text-[#7d8179] hover:text-[#181917]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-2 py-1 rounded-[7px] text-[11px] font-semibold cursor-pointer transition-all duration-200 atlas-ease font-tamil ${
                  language === 'ta'
                    ? 'bg-[#e1ede7] text-[#153e31]'
                    : 'text-[#7d8179] hover:text-[#181917]'
                }`}
              >
                த
              </button>
            </div>

            {/* Navigation */}
            <nav className="flex items-center gap-1 md:gap-2 lg:gap-3 shrink-0" aria-label="Primary">
              {navItems.map((item) => {
                const isActive = resolvedActive === item.key;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`px-2.5 py-1.5 rounded-[8px] text-[11px] md:text-[12px] tracking-[0.04em] uppercase whitespace-nowrap transition-all duration-200 atlas-ease no-underline ${
                      ['search', 'trip-pack', 'settings', 'alerts'].includes(item.key) ? 'hidden lg:inline-flex' : 'inline-flex'
                    } ${
                      isActive
                        ? 'bg-[#e1ede7] text-[#153e31] font-semibold'
                        : 'text-[#41453f] font-medium hover:bg-[#f2efe9] hover:text-[#153e31]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Exploration CTA Button - NEW for rider/traveler engagement */}
            <Link
              href="/search"
              title="Start a new exploration"
              aria-label="Start a new exploration"
              className="size-[36px] rounded-full bg-[#e87947] hover:bg-[#d56e3b] flex items-center justify-center shrink-0 transition-all duration-200 atlas-ease atlas-shadow-flat hover:scale-[1.03]"
            >
              <svg
                className="size-6"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 5v14M5 12h14" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </Link>

            {/* Telegram / Device Profile Button */}
            <Link
              href="/settings/telegram"
              title={language === 'ta' ? 'டெலிகிராம் இணைப்பு' : 'Link Telegram'}
              aria-label={language === 'ta' ? 'டெலிகிராம் இணைப்பு' : 'Link Telegram'}
              className="size-[36px] rounded-full bg-[#153e31] hover:bg-[#0e2c22] flex items-center justify-center shrink-0 transition-all duration-200 atlas-ease atlas-shadow-sm hover:scale-[1.03]"
            >
              <img
                src="/assets/figma/v2/s1-imgContainer14.svg"
                alt=""
                width={12}
                height={12}
                className="block"
              />
            </Link>
          </div>
        </div>
      </header>

      {/* S18 Offline Status Banner */}
      {offlineActive && (
        <div
          role="status"
          className="w-full bg-[#fbe9e5]/85 border-b border-[#c53924]/20"
        >
          <div className="atlas-container py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="size-[8px] rounded-full bg-[#c53924] inline-block shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8e2c1b]">
                OFFLINE MODE
              </span>
              <span className="font-mono text-[12px] text-[#7d8179]">·</span>
              <span className="font-tamil text-[13px] font-medium text-[#8e2c1b]">
                இணைய இணைப்பு இல்லை
              </span>
            </div>
            <div className="font-mono text-[11px] md:text-[12px] text-[#41453f]">
              {offlineBannerSubtitle ??
                cachedLabel ??
                (language === 'ta'
                  ? 'இணையமில்லை — சேமித்த தொகுப்பு இல்லை.'
                  : 'Offline — no cached pack detected.')}
            </div>
          </div>
        </div>
      )}

      {/* Back Online Toast */}
      {backOnlineToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#153e31] text-[#faf8f4] px-4 py-2.5 rounded-[10px] atlas-shadow-float font-mono text-[12px] flex items-center gap-2"
        >
          <span className="size-2 rounded-full bg-[#a7dfbe]" />
          <span>{language === 'ta' ? 'மீண்டும் இணைப்பில்.' : 'Back online.'}</span>
        </div>
      )}

      <main className="flex-1 w-full">{children}</main>

      {!hideFooter && (
        <footer className="bg-[#f2efe9] border-t border-[#e6e1d8] py-7">
          <div className="atlas-container flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] md:text-[12px] text-[#525650]">
            <div className="flex flex-wrap items-center gap-3">
              <span>ARCHIVAL INDEX • COIMBATORE 60KM PERIMETER</span>
              <span>•</span>
              <span>GEOID: IN-TN-CBE</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href="/plans" className="text-[#153e31] no-underline hover:underline">
                PLANS
              </Link>
              <Link href="/privacy" className="text-[#153e31] no-underline hover:underline">
                PRIVACY
              </Link>
              <span className="font-tamil">பதிவு மற்றும் ஆய்வு ஆவணம்</span>
              <span>SOURCED · DESK REVIEW</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
