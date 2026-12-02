'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { getCachedPacks } from '@/lib/offline-pack';

interface AppShellProps {
  children: React.ReactNode;
  activeNav?: 'map' | 'search' | 'saved' | 'trip-pack' | 'method' | 'settings';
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
    (pathname === '/' || pathname.startsWith('/map')
      ? 'map'
      : pathname.startsWith('/search')
        ? 'search'
        : pathname.startsWith('/saved')
          ? 'saved'
          : pathname.startsWith('/trip')
            ? 'trip-pack'
            : pathname.startsWith('/method')
              ? 'method'
              : pathname.startsWith('/settings')
                ? 'settings'
                : undefined);

  const navItems: Array<{ key: NonNullable<AppShellProps['activeNav']>; href: string; label: string }> = [
    { key: 'map', href: '/map', label: 'MAP' },
    { key: 'search', href: '/search', label: 'SEARCH' },
    { key: 'saved', href: '/saved', label: 'SAVED' },
    { key: 'trip-pack', href: '/trip-pack', label: 'TRIP PACK' },
    { key: 'method', href: '/method', label: 'METHOD' },
    { key: 'settings', href: '/settings', label: 'SETTINGS' },
  ];

  const offlineActive = showOfflineBanner || !isOnline;

  return (
    <div className="min-h-screen flex flex-col bg-[#fcf9f5] text-[#1c1c1a] font-sans">
      <header className="sticky top-0 z-40 w-full bg-[#fcf9f5]/95 backdrop-blur-sm border-b border-[#e5e2de]">
        <div className="atlas-container h-[56px] flex items-center justify-between gap-3 lg:gap-6">
          <Link href="/" className="flex flex-col shrink-0 no-underline">
            <span className="text-[17px] md:text-[18px] font-semibold tracking-[-0.4px] leading-[20px] text-[#1c1c1a]">
              Wild Atlas
            </span>
            <span className="hidden lg:block text-[10px] leading-[12px] text-[#5c5f5a] tracking-[0.1px]">
              Coimbatore &amp; Western Ghats Field Dossier
            </span>
          </Link>

          <div className="flex items-center gap-3 lg:gap-6 min-w-0">
            {/* Language Toggle */}
            <div
              className="flex items-center border border-[#c0c8c3] rounded-[4px] bg-white/70 px-1.5 py-0.5 shrink-0"
              role="group"
              aria-label="Language"
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.88px] cursor-pointer transition-colors ${
                  language === 'en' ? 'text-[#003729]' : 'text-[#8c918d]'
                }`}
              >
                EN
              </button>
              <span className="text-[#c0c8c3] text-[11px] select-none">|</span>
              <button
                type="button"
                onClick={() => setLanguage('ta')}
                className={`px-1.5 py-0.5 text-[11px] font-semibold cursor-pointer transition-colors font-tamil ${
                  language === 'ta' ? 'text-[#003729]' : 'text-[#8c918d]'
                }`}
              >
                த
              </button>
            </div>

            {/* Navigation */}
            <nav className="flex items-center gap-3 md:gap-4 lg:gap-6 shrink-0" aria-label="Primary">
              {navItems.map((item) => {
                const isActive = resolvedActive === item.key;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`text-[11px] md:text-[12px] tracking-[0.72px] uppercase whitespace-nowrap py-1 border-b-2 transition-colors no-underline ${
                      isActive
                        ? 'text-[#003729] font-semibold border-[#003729]'
                        : 'text-[#404945] font-medium border-transparent hover:text-[#003729]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Telegram / Device Profile Button */}
            <Link
              href="/settings/telegram"
              title={language === 'ta' ? 'டெலிகிராம் இணைப்பு' : 'Link Telegram'}
              aria-label={language === 'ta' ? 'டெலிகிராம் இணைப்பு' : 'Link Telegram'}
              className="size-[32px] rounded-full bg-[#003729] hover:bg-[#1e4e3f] flex items-center justify-center shrink-0 transition-colors"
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
          className="w-full bg-[#ffdad6]/45 border-b border-[#ba1a1a]/20"
        >
          <div className="atlas-container py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="size-[8px] rounded-full bg-[#ba1a1a] inline-block shrink-0" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.88px] text-[#93000a]">
                OFFLINE MODE
              </span>
              <span className="font-mono text-[12px] text-[#717974]">·</span>
              <span className="font-tamil text-[13px] font-medium text-[#93000a]">
                இணைய இணைப்பு இல்லை
              </span>
            </div>
            <div className="font-mono text-[11px] md:text-[12px] text-[#404945]">
              {offlineBannerSubtitle ??
                cachedLabel ??
                (language === 'ta'
                  ? 'இணையமில்லை — சேமித்த பயணத் தொகுப்பு காட்டப்படுகிறது.'
                  : 'Offline — showing your saved trip pack.')}
            </div>
          </div>
        </div>
      )}

      {/* Back Online Toast */}
      {backOnlineToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-[#003729] text-[#fcf9f5] px-4 py-2.5 rounded-[4px] shadow-lg font-mono text-[12px] flex items-center gap-2"
        >
          <span className="size-2 rounded-full bg-[#bbedd9]" />
          <span>{language === 'ta' ? 'மீண்டும் இணைப்பில்.' : 'Back online.'}</span>
        </div>
      )}

      <main className="flex-1 w-full">{children}</main>

      {!hideFooter && (
        <footer className="bg-[#f6f3ef] border-t border-[#e5e2de] py-7">
          <div className="atlas-container flex flex-wrap items-center justify-between gap-4 font-mono text-[11px] md:text-[12px] text-[#5c5f5a]">
            <div className="flex flex-wrap items-center gap-3">
              <span>ARCHIVAL INDEX • COIMBATORE 60KM PERIMETER</span>
              <span>•</span>
              <span>GEOID: IN-TN-CBE</span>
            </div>
            <div className="flex items-center gap-6">
              <span className="font-tamil">பதிவு மற்றும் ஆய்வு ஆவணம்</span>
              <span>AUDITED 2026</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
