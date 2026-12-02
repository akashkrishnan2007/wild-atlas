'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/layout/AppShell';
import { api } from '@/lib/api-client';
import { useAppStore, type LocationSessionDto, type MetaInstagramOAuthInfo, type PreferenceDto } from '@/lib/store';

const RADIUS_OPTIONS = [5000, 10000, 15000, 25000] as const;

export function AlertsSettingsClient() {
  const { language, setLanguage, liveLocationEnabled, setLiveLocationEnabled } = useAppStore();
  const [prefs, setPrefs] = useState<PreferenceDto | null>(null);
  const [liveSession, setLiveSession] = useState<LocationSessionDto | null>(null);
  const [igOAuth, setIgOAuth] = useState<MetaInstagramOAuthInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isTogglingLive, setIsTogglingLive] = useState(false);
  const [liveNote, setLiveNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getPreferences(),
      api.locationStatus().catch(() => null),
      api.getInstagramOAuthInfo().catch(() => null),
    ])
      .then(([res, locStatus, oauthInfo]) => {
        if (cancelled) return;
        setPrefs(res);
        if (oauthInfo) setIgOAuth(oauthInfo);
        if (locStatus) {
          setLiveSession(locStatus.session);
          if (!locStatus.active && locStatus.session?.source !== 'TELEGRAM_LIVE') {
            setLiveLocationEnabled(false);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load alert preferences.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [setLiveLocationEnabled]);

  const applyPatch = async (
    patch: Parameters<typeof api.updatePreferences>[0],
  ) => {
    if (!prefs) return;
    const prev = prefs;
    setErrorMsg(null);
    setPrefs({ ...prefs, ...patch });
    setIsSaving(true);
    try {
      const updated = await api.updatePreferences(patch);
      setPrefs(updated);
      if (patch.language) setLanguage(patch.language);
    } catch (err) {
      setPrefs(prev); // Rollback on error
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePauseToggle = () => {
    if (!prefs) return;
    const isCurrentlyPaused =
      Boolean(prefs.pausedUntil) && Date.parse(prefs.pausedUntil!) > Date.now();
    const nextPausedUntil = isCurrentlyPaused
      ? null
      : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    applyPatch({ pausedUntil: nextPausedUntil });
  };

  const handleUnlink = async () => {
    if (!prefs) return;
    setErrorMsg(null);
    try {
      await api.unlinkTelegram();
      await api.stopLocation(liveSession?.id).catch(() => {});
      setLiveLocationEnabled(false);
      setLiveSession(null);
      const refreshed = await api.getPreferences();
      setPrefs(refreshed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to unlink Telegram.');
    }
  };

  const isLiveActive = liveLocationEnabled || liveSession?.status === 'ACTIVE';

  const handleToggleLiveLocation = async () => {
    setErrorMsg(null);
    setLiveNote(null);
    setIsTogglingLive(true);

    try {
      if (isLiveActive) {
        await api.stopLocation(liveSession?.id);
        setLiveLocationEnabled(false);
        setLiveSession(null);
        setLiveNote('Live location sharing stopped.');
        return;
      }

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setErrorMsg('Browser geolocation is unavailable on this device.');
        return;
      }

      const started = await api.startLocation({ source: 'PWA' });
      setLiveSession(started.session);
      setLiveLocationEnabled(true);

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const res = await api.updateLocation({
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              sessionId: started.session.id,
            });
            setLiveSession(res.session);
            if (res.telegram.sent) {
              setLiveNote('Initial location evaluated and digest sent via @travelseekbot.');
            } else {
              setLiveNote('Live location active while Wild Atlas stays open.');
            }
          } catch {
            setLiveNote('Live location active on map.');
          }
        },
        () => {
          setLiveNote('Live session started. Open the map to continue sharing your position.');
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 },
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update live location status.');
    } finally {
      setIsTogglingLive(false);
    }
  };

  const linked = Boolean(prefs?.telegram.linked);
  const isPaused = Boolean(prefs?.pausedUntil) && Date.parse(prefs!.pausedUntil!) > Date.now();
  const sentToday = prefs?.budget.sentToday ?? 0;
  const dailyLimit = prefs?.budget.dailyLimit ?? 3;

  return (
    <AppShell activeNav="settings">
      <div className="max-w-[720px] mx-auto px-4 md:px-8 py-8 space-y-8">
        {/* Header Navigation & Title Block */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.6px] text-[#5c5f5a]">
            <img src="/assets/figma/v2/s15-imgContainer.svg" alt="" width={15} height={11} />
            <span>SETTINGS</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h1 className="text-[24px] font-semibold tracking-[-0.24px] text-[#1c1c1a]">Alerts</h1>
            <span className="font-tamil text-[20px] text-[#5c5f5a]">/ அறிவிப்புகள்</span>
          </div>
          <p className="text-[14px] text-[#5c5f5a]">
            Configure telegram dispatch radius, quiet hours, and daily rate caps.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-[4px] bg-[#ffdad6]/60 text-[#93000a] text-[13px]">
            {errorMsg}
          </div>
        )}

        {/* Link Status Card */}
        <div
          className={`rounded-[8px] border px-6 py-4 flex flex-wrap items-center justify-between gap-4 ${
            linked
              ? 'bg-[#e4eee9] border-[#1e4e3f]/20'
              : 'bg-[#f6f3ef] border-[#e5e2de]'
          }`}
        >
          <div className="flex items-center gap-4">
            <div className="relative flex items-center justify-center">
              <span
                className={`size-[10px] rounded-full ${linked ? 'bg-[#1e7a4c]' : 'bg-[#717974]'}`}
              />
            </div>
            <div>
              <p className="text-[16px] font-semibold text-[#1c1c1a]">
                {isLoading
                  ? 'Checking link status…'
                  : linked
                    ? 'Telegram linked'
                    : 'Not linked'}
              </p>
              <p className="font-mono text-[12px] text-[#5c5f5a]">
                {linked
                  ? 'Device active · Synced via @travelseekbot'
                  : 'Link @travelseekbot to set alerts and receive arrival digests'}
              </p>
            </div>
          </div>
          <Link
            href="/settings/telegram"
            className="h-[42px] px-5 rounded-[4px] bg-white border border-[#717974] text-[#1c1c1a] text-[12px] font-semibold uppercase tracking-[0.3px] inline-flex items-center justify-center no-underline hover:bg-[#f6f3ef]"
          >
            {linked ? 'MANAGE LINK' : 'LINK TELEGRAM'}
          </Link>
        </div>

        {/* Main Settings Form Sheet */}
        <div className="bg-white border border-[#c0c8c3] rounded-[8px] p-6 md:p-8 space-y-8">
          {/* 1. Notification Switch */}
          <div className="pb-6 border-b border-[#e5e2de] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1c1c1a]">
                Field Arrival Notifications
              </h2>
              <p className="font-tamil text-[13px] text-[#5c5f5a] mt-0.5">
                கள வருகை அறிவிப்புகள்
              </p>
              {!linked && !isLoading && (
                <p className="text-[12px] text-[#93000a] mt-1">
                  Link Telegram to enable field arrival alerts.
                </p>
              )}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={Boolean(prefs?.notificationsEnabled)}
              disabled={!linked || isLoading}
              onClick={() => applyPatch({ notificationsEnabled: !prefs?.notificationsEnabled })}
              className={`w-[48px] h-[26px] rounded-full relative transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                prefs?.notificationsEnabled ? 'bg-[#1e4e3f]' : 'bg-[#c0c8c3]'
              }`}
            >
              <span
                className={`size-[20px] rounded-full bg-[#fcf9f5] shadow absolute top-[3px] transition-all ${
                  prefs?.notificationsEnabled ? 'left-[25px]' : 'left-[3px]'
                }`}
              />
            </button>
          </div>

          {/* 1b. Foreground & Telegram Live Location */}
          <div className="pb-6 border-b border-[#e5e2de] flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[16px] font-semibold text-[#1c1c1a]">
                Live Location Sharing
              </h2>
              <p className="text-[13px] text-[#5c5f5a]">
                {isLiveActive
                  ? liveSession?.source === 'TELEGRAM_LIVE'
                    ? 'Active via Telegram Live Location in @travelseekbot.'
                    : 'Active while Wild Atlas is open — automatically triggers @travelseekbot arrival digests as you move.'
                  : 'Evaluate nearby places continuously while browsing and trigger @travelseekbot alerts within your budget.'}
              </p>
              <p className="font-mono text-[11px] text-[#5c5f5a]">
                Background tip: In @travelseekbot chat, tap Attach → Location → Share Live Location.
              </p>
              {liveNote && <p className="text-[12px] text-[#1e4e3f] font-medium">{liveNote}</p>}
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isLiveActive}
              disabled={isLoading || isTogglingLive}
              onClick={handleToggleLiveLocation}
              className={`w-[48px] h-[26px] shrink-0 rounded-full relative transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isLiveActive ? 'bg-[#1e4e3f]' : 'bg-[#c0c8c3]'
              }`}
            >
              <span
                className={`size-[20px] rounded-full bg-[#fcf9f5] shadow absolute top-[3px] transition-all ${
                  isLiveActive ? 'left-[25px]' : 'left-[3px]'
                }`}
              />
            </button>
          </div>

          {/* 2. Radius Segmented Control (5 / 10 / 15 / 25 km) */}
          <div className="space-y-2.5">
            <div className="flex items-baseline gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.6px] text-[#1c1c1a]">
                RADIUS
              </span>
              <span className="font-tamil text-[13px] text-[#5c5f5a]">/ சுற்றளவு</span>
            </div>
            <div className="grid grid-cols-4 bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] p-1 gap-1">
              {RADIUS_OPTIONS.map((radiusM) => {
                const selected = prefs?.radiusM === radiusM;
                return (
                  <button
                    key={radiusM}
                    type="button"
                    disabled={!linked || isLoading}
                    onClick={() => applyPatch({ radiusM })}
                    className={`h-[38px] rounded-[2px] font-mono text-[12px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      selected
                        ? 'bg-[#1e4e3f] text-white'
                        : 'text-[#5c5f5a] hover:text-[#1c1c1a]'
                    }`}
                  >
                    {radiusM / 1000} km
                  </button>
                );
              })}
            </div>
            <p className="font-mono text-[11px] text-[#5c5f5a]">
              Dispatches trigger when entering verified corridor radius.
            </p>
          </div>

          {/* 3. Quiet Hours */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.6px] text-[#1c1c1a]">
                  QUIET HOURS
                </span>
                <span className="font-tamil text-[13px] text-[#5c5f5a]">/ அமைதி நேரம்</span>
              </div>
              <span className="px-2 py-0.5 bg-[#f0edea] rounded-[2px] font-mono text-[10px] text-[#5c5f5a]">
                Overnight
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="time"
                disabled={!linked || isLoading}
                value={prefs?.quietStart ?? '22:00'}
                onChange={(e) => applyPatch({ quietStart: e.target.value || null })}
                aria-label="Quiet hours start"
                className="flex-1 h-[42px] bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-3 font-mono text-[14px] text-[#1c1c1a] disabled:opacity-45"
              />
              <span className="text-[#5c5f5a] font-mono">–</span>
              <input
                type="time"
                disabled={!linked || isLoading}
                value={prefs?.quietEnd ?? '07:00'}
                onChange={(e) => applyPatch({ quietEnd: e.target.value || null })}
                aria-label="Quiet hours end"
                className="flex-1 h-[42px] bg-[#f6f3ef] border border-[#e5e2de] rounded-[4px] px-3 font-mono text-[14px] text-[#1c1c1a] disabled:opacity-45"
              />
            </div>
            <p className="font-mono text-[11px] text-[#5c5f5a]">
              No digests sent between these hours regardless of transit.
            </p>
          </div>

          {/* 4. Pause 24h */}
          <div className="pt-4 border-t border-[#e5e2de] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.6px] text-[#1c1c1a]">
                PAUSE
              </span>
              <span className="font-tamil text-[13px] text-[#5c5f5a]">/ இடைநிறுத்தம்</span>
            </div>
            <button
              type="button"
              disabled={!linked || isLoading}
              onClick={handlePauseToggle}
              className={`h-[42px] px-5 rounded-[4px] border text-[12px] font-semibold uppercase tracking-[0.4px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isPaused
                  ? 'bg-[#1e4e3f] border-[#1e4e3f] text-white'
                  : 'bg-[#f6f3ef] border-[#c0c8c3] text-[#1c1c1a] hover:bg-[#ebe8e4]'
              }`}
            >
              {isPaused
                ? language === 'ta'
                  ? 'இப்போது தொடங்கு'
                  : 'RESUME NOW'
                : 'PAUSE FOR 24 HOURS / 24 மணி நேரம் இடைநிறுத்து'}
            </button>
          </div>

          {/* 5. Today's Budget */}
          <div className="bg-[#f6f3ef] rounded-[4px] p-4 space-y-2.5 border border-[#e5e2de]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-[#1c1c1a]">
                Today&apos;s budget{' '}
                <span className="font-tamil font-normal text-[#5c5f5a]">/ இன்றைய ஒதுக்கீடு</span>
              </span>
              <span className="font-mono text-[#404945]">
                {sentToday} of {dailyLimit} digests sent{' '}
                <span className="font-tamil">/ {dailyLimit} இல் {sentToday} அனுப்பப்பட்டது</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`h-[5px] rounded-full ${
                    idx < sentToday ? 'bg-[#1e4e3f]' : 'bg-[#d4dad6]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* 6. Digest Policy & Privacy */}
          <div className="space-y-3">
            <div className="bg-[#ebe8e4]/70 rounded-[6px] p-4 flex items-start gap-3">
              <img src="/assets/figma/v2/s15-imgMargin.svg" alt="" width={14} height={18} className="mt-0.5 shrink-0" />
              <div className="text-[13px]">
                <p className="font-semibold text-[#1c1c1a]">Batch Rate Protection</p>
                <p className="text-[#404945] mt-0.5">
                  One message with up to 3 places. Never three separate messages. Max 3 digests per
                  24-hour cycle.
                </p>
              </div>
            </div>

            <div className="bg-[#f6f3ef] border border-[#e5e2de] rounded-[6px] p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-[#1e4e3f]">
                <img src="/assets/figma/v2/s15-imgContainer1.svg" alt="" width={11} height={13} />
                <span>PRIVACY PROTOCOL: SECURE BAND HASHING</span>
              </div>
              <p className="font-mono text-[12px] text-[#5c5f5a]">
                No coordinates stored. Distance is saved as a band only (0-5, 5-10, 10-15, 15-25 km).
              </p>
              <p className="font-tamil text-[12px] text-[#5c5f5a]">
                இருப்பிட ஒருங்கிணைப்புகள் சேமிக்கப்படவில்லை. தோராய சுற்றளவு மட்டுமே பயன்படுத்தப்படுகிறது.
              </p>
            </div>
          </div>

          {/* Footer: Unlink */}
          <div className="pt-4 border-t border-[#e5e2de] flex flex-wrap items-center justify-between gap-3 font-mono text-[11px]">
            <span className="text-[#5c5f5a]">
              {isSaving ? 'SAVING PREFERENCES…' : 'DEVICE PREFERENCES SYNCED'}
            </span>
            {linked && (
              <button
                type="button"
                onClick={handleUnlink}
                className="text-[#93000a] font-bold uppercase cursor-pointer hover:underline flex items-center gap-1.5"
              >
                <img src="/assets/figma/v2/s15-imgContainer2.svg" alt="" width={14} height={14} />
                <span>UNLINK TELEGRAM / இணைப்பை நீக்கு</span>
              </button>
            )}
          </div>
        </div>

        {/* Social Media & Instagram OAuth (Deploy-ready Meta Business Login) */}
        <div className="bg-white border border-[#c0c8c3] rounded-[8px] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1c1c1a]">
                Social Discovery &amp; Instagram Graph OAuth
              </h2>
              <p className="text-[13px] text-[#5c5f5a] mt-0.5">
                Google Places (New) and YouTube recommend right now; connect Instagram Business Login after deploying to {igOAuth?.redirectUri ?? 'https://urimaiguide-ten.vercel.app/'}.
              </p>
            </div>
            {igOAuth && (
              <a
                href={igOAuth.authUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-[40px] px-4 rounded-[4px] bg-[#003729] hover:bg-[#1e4e3f] text-[#fcf9f5] text-[11px] font-semibold uppercase tracking-[0.5px] inline-flex items-center justify-center no-underline shrink-0"
              >
                {igOAuth.hasInstagramToken ? 'RECONNECT INSTAGRAM' : 'CONNECT INSTAGRAM (META OAUTH)'}
              </a>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-[11px]">
            <div className="p-3 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de]">
              <p className="text-[#5c5f5a]">GOOGLE PLACES (NEW)</p>
              <p className="text-[#003729] font-bold mt-0.5">ACTIVE</p>
            </div>
            <div className="p-3 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de]">
              <p className="text-[#5c5f5a]">YOUTUBE RECOMMENDATIONS</p>
              <p className="text-[#003729] font-bold mt-0.5">ACTIVE</p>
            </div>
            <div className="p-3 rounded-[4px] bg-[#f6f3ef] border border-[#e5e2de]">
              <p className="text-[#5c5f5a]">INSTAGRAM OAUTH</p>
              <p className="text-[#1c1c1a] font-bold mt-0.5">
                {igOAuth?.hasInstagramToken ? 'CONNECTED' : 'DEPLOY TO AUTHORIZE'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
