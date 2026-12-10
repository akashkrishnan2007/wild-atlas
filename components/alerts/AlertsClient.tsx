'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { api } from '@/lib/api-client';
import { googleMapsDirectionsUrl } from '@/lib/maps/directions';
import {
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  VIDEO_LANGUAGE_LABELS,
  type AlertVideoDto,
  type AlertVideoLanguage,
  type AlertsResponse,
  type SafetyAlertDto,
} from '@/lib/alerts/types';
import { useAppStore } from '@/lib/store';

const RADII = [5000, 10000, 15000, 25000] as const;

const severityStyle = (severity: SafetyAlertDto['severity']) => {
  if (severity === 'RED') {
    return {
      border: 'border-[#d4492f]',
      chip: 'bg-[#fbe9e5] text-[#8e2c1b] border-[#f2c6bc]',
      dot: 'bg-[#c53924]',
    };
  }
  if (severity === 'AMBER') {
    return {
      border: 'border-[#c98a2e]',
      chip: 'bg-[#fdf2df] text-[#7a4c09] border-[#eed4a8]',
      dot: 'bg-[#c98a2e]',
    };
  }
  return {
    border: 'border-[#7d8179]',
    chip: 'bg-[#eef0ec] text-[#41453f] border-[#d5d8d0]',
    dot: 'bg-[#7d8179]',
  };
};

const agoLabel = (minutes: number, language: 'en' | 'ta'): string => {
  if (minutes < 60) {
    return language === 'en'
      ? `${Math.max(1, minutes)} min ago`
      : `${Math.max(1, minutes)} நிமிடங்களுக்கு முன்`;
  }
  const hours = Math.round(minutes / 60);
  return language === 'en' ? `${hours} hr ago` : `${hours} மணி நேரத்திற்கு முன்`;
};

const distanceLabel = (metres: number | null, language: 'en' | 'ta'): string | null => {
  if (metres === null) return null;
  const km = metres / 1000;
  const value = km < 1 ? `${Math.round(metres)} m` : `${km.toFixed(1)} km`;
  return language === 'en' ? `${value} away` : `${value} தொலைவில்`;
};

const alertFallback = (alert: SafetyAlertDto, language: 'en' | 'ta'): string =>
  alert.headline[language] || alert.headline.en || alert.headline.ta;

const bodyFallback = (alert: SafetyAlertDto, language: 'en' | 'ta'): string =>
  alert.body[language] || alert.body.en || alert.body.ta;

export function AlertsClient() {
  const { language } = useAppStore();
  const searchParams = useSearchParams();
  const [data, setData] = useState<AlertsResponse | null>(null);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(() => {
    const latRaw = searchParams.get('lat');
    const lonRaw = searchParams.get('lon');
    if (latRaw === null || lonRaw === null || latRaw.trim() === '' || lonRaw.trim() === '') {
      return null;
    }
    const lat = Number(latRaw);
    const lon = Number(lonRaw);
    return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
  });
  const [radiusM, setRadiusM] = useState<number>(() => {
    const raw = Number(searchParams.get('radiusM'));
    return (RADII as readonly number[]).includes(raw) ? raw : 15000;
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [videos, setVideos] = useState<Record<string, AlertVideoDto>>({});
  const [videoLoading, setVideoLoading] = useState<string | null>(null);

  const load = useCallback(
    async (options?: { point?: { lat: number; lon: number } | null; radius?: number }) => {
      const activePoint = options?.point !== undefined ? options.point : point;
      const activeRadius = options?.radius ?? radiusM;
      setError(null);
      try {
        const response = await api.alerts({
          lat: activePoint?.lat ?? null,
          lon: activePoint?.lon ?? null,
          radiusM: activeRadius,
          lang: language,
        });
        setData(response);
        if (response.meta.radiusM) setRadiusM(response.meta.radiusM);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load safety alerts.');
      } finally {
        setLoading(false);
      }
    },
    [language, point, radiusM],
  );

  useEffect(() => {
    load();
    // load is intentionally re-created only when language/point/radius change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setError(language === 'en' ? 'Geolocation is unavailable.' : 'இருப்பிட சேவை கிடைக்கவில்லை.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = { lat: position.coords.latitude, lon: position.coords.longitude };
        setPoint(next);
        setNote(
          language === 'en'
            ? 'Alerts are matched against this position for this visit. It is not stored.'
            : 'இந்தப் பார்வைக்கு மட்டும் இந்த இருப்பிடத்தைப் பொருத்துகிறோம். சேமிக்கப்படுவதில்லை.',
        );
        load({ point: next, radius: radiusM });
        setLocating(false);
      },
      () => {
        setError(
          language === 'en'
            ? 'Location permission was denied. You can still read the regional feed.'
            : 'இருப்பிட அனுமதி மறுக்கப்பட்டது. பிராந்திய எச்சரிக்கைகளைப் படிக்கலாம்.',
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60_000 },
    );
  };

  const refresh = async () => {
    setRefreshing(true);
    setError(null);
    setNote(null);
    try {
      const response = await api.refreshAlerts({
        lat: point?.lat,
        lon: point?.lon,
        radiusM,
      });
      setData(response);
      setNote(
        language === 'en'
          ? 'Forecast and publisher feeds checked.'
          : 'வானிலை மற்றும் ஊடக ஆதாரங்கள் சரிபார்க்கப்பட்டன.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed.');
    } finally {
      setRefreshing(false);
    }
  };

  const loadVideo = async (alert: SafetyAlertDto) => {
    if (data?.meta.planTier !== 'PRO') return;
    const wanted: AlertVideoLanguage = videoLanguageFor(language, data.meta.safetyVideoLanguage);
    setVideoLoading(alert.id);
    try {
      const response = await api.alertVideo(alert.id, wanted);
      if (response.video) {
        setVideos((current) => ({ ...current, [alert.id]: response.video as AlertVideoDto }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video lookup failed.');
    } finally {
      setVideoLoading(null);
    }
  };

  const alerts = data?.alerts ?? [];
  const redCount = useMemo(() => alerts.filter((alert) => alert.severity === 'RED').length, [alerts]);

  return (
    <AppShell activeNav="alerts">
      <div className="max-w-[920px] mx-auto px-4 md:px-8 py-8 space-y-7">
        <header className="space-y-3">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#525650]">
            <span className="size-2 rounded-full bg-[#c53924]" />
            <span>LIVE SAFETY FEED</span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-[30px] font-semibold tracking-[-0.02em] text-[#181917]">
                Safety alerts
              </h1>
              <p className="font-tamil text-[20px] text-[#525650]">/ பாதுகாப்பு எச்சரிக்கைகள்</p>
              <p className="text-[14px] text-[#525650] mt-2 max-w-[620px]">
                {language === 'en'
                  ? 'Landslides, floods, road closures, severe weather and wildlife movement matched to your radius. Official sources outrank media reports.'
                  : 'நிலச்சரிவு, வெள்ளம், சாலை மூடல், கடும் வானிலை மற்றும் வனவிலங்கு நடமாட்டம் உங்கள் சுற்றளவிற்கு பொருத்தப்படுகிறது. அதிகாரப்பூர்வ ஆதாரங்கள் ஊடக செய்திகளை விட முன்னுரிமை பெறும்.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {data && (
                <span
                  className={`px-3 py-1.5 rounded-full border font-mono text-[11px] font-semibold ${
                    data.meta.planTier === 'PRO'
                      ? 'bg-[#e1ede7] text-[#153e31] border-[#b9d6c8]'
                      : 'bg-[#f2efe9] text-[#525650] border-[#e6e1d8]'
                  }`}
                >
                  {data.meta.planTier === 'PRO' ? 'SAFETY PASS' : 'FREE'}
                </span>
              )}
              <button
                type="button"
                onClick={refresh}
                disabled={refreshing || loading}
                className="h-[40px] px-4 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4] text-[12px] font-semibold disabled:opacity-50 cursor-pointer transition-colors"
              >
                {refreshing
                  ? language === 'en'
                    ? 'CHECKING…'
                    : 'சரிபார்க்கிறது…'
                  : language === 'en'
                    ? 'CHECK NOW'
                    : 'இப்போது சரிபார்'}
              </button>
            </div>
          </div>
        </header>

        {error && (
          <div className="p-3.5 rounded-[10px] bg-[#fbe9e5] border border-[#f2c6bc] text-[#8e2c1b] text-[13px]">
            {error}
          </div>
        )}
        {note && (
          <div className="p-3.5 rounded-[10px] bg-[#e1ede7] border border-[#b9d6c8] text-[#153e31] text-[13px]">
            {note}
          </div>
        )}

        <div className="bg-white border border-[#e6e1d8] rounded-[14px] p-4 md:p-5 flex flex-wrap items-center gap-3 justify-between atlas-shadow-sm">
          <div className="flex items-center gap-3 min-w-[220px]">
            <span
              className={`size-2.5 rounded-full ${point ? 'bg-[#1d7a4c]' : 'bg-[#c98a2e]'}`}
            />
            <div>
              <p className="text-[13px] font-semibold text-[#181917]">
                {point
                  ? language === 'en'
                    ? 'Matching against your position'
                    : 'உங்கள் இருப்பிடத்திற்கு பொருத்துகிறது'
                  : language === 'en'
                    ? 'Regional feed (no position)'
                    : 'பிராந்திய எச்சரிக்கைகள் (இருப்பிடம் இல்லை)'}
              </p>
              <p className="font-mono text-[11px] text-[#7d8179]">
                {point
                  ? `${point.lat.toFixed(3)}, ${point.lon.toFixed(3)} · ${radiusM / 1000} km`
                  : language === 'en'
                    ? 'Share a one-time position to personalise distance and Maps links.'
                    : 'தூரம் மற்றும் Maps இணைப்புகளுக்கு ஒரு முறை இருப்பிடத்தைப் பகிருங்கள்.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {point && (
              <div className="grid grid-cols-4 bg-[#f2efe9] border border-[#e6e1d8] rounded-[9px] p-0.5 gap-0.5">
                {RADII.map((radius) => (
                  <button
                    key={radius}
                    type="button"
                    onClick={() => {
                      setRadiusM(radius);
                      load({ radius });
                    }}
                    className={`h-[32px] px-2.5 rounded-[7px] font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      radiusM === radius
                        ? 'bg-[#153e31] text-[#faf8f4]'
                        : 'text-[#525650] hover:text-[#181917]'
                    }`}
                  >
                    {radius / 1000}k
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={useMyLocation}
              disabled={locating}
              className="h-[36px] px-3.5 rounded-[9px] bg-[#f2efe9] border border-[#cfc9bd] text-[12px] font-semibold text-[#181917] hover:bg-[#eae6de] disabled:opacity-50 cursor-pointer transition-colors"
            >
              {locating
                ? language === 'en'
                  ? 'Locating…'
                  : 'இருப்பிடம் தேடுகிறது…'
                : language === 'en'
                  ? 'Use my location'
                  : 'என் இருப்பிடம்'}
            </button>
          </div>
        </div>

        {data && data.meta.lockedCount > 0 && (
          <div className="rounded-[14px] border border-[#eed4a8] bg-[#fdf2df] p-4 md:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-[#7a4c09]">
                {language === 'en'
                  ? `${data.meta.lockedCount} more advisories are inside your radius`
                  : `உங்கள் சுற்றளவில் மேலும் ${data.meta.lockedCount} எச்சரிக்கைகள் உள்ளன`}
              </p>
              <p className="text-[12.5px] text-[#7a4c09]/85 mt-0.5">
                {language === 'en'
                  ? 'Immediate danger alerts are always free. Safety Pass adds 10–25 km advisories and multilingual video.'
                  : 'உடனடி ஆபத்து அறிவிப்புகள் எப்போதும் இலவசம். Safety Pass 10–25 கி.மீ எச்சரிக்கைகள் மற்றும் பலமொழி வீடியோவைச் சேர்க்கிறது.'}
              </p>
            </div>
            <Link
              href="/plans?from=alerts"
              className="h-[40px] px-4 rounded-[10px] bg-[#153e31] text-[#faf8f4] text-[12px] font-semibold no-underline inline-flex items-center hover:bg-[#0e2c22] transition-colors"
            >
              {language === 'en' ? 'UNLOCK SAFETY PASS' : 'SAFETY PASS பெறு'}
            </Link>
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-[#e6e1d8] rounded-[14px] p-10 text-center text-[13px] text-[#525650]">
            {language === 'en' ? 'Checking forecasts and advisories…' : 'வானிலை மற்றும் எச்சரிக்கைகளைச் சரிபார்க்கிறது…'}
          </div>
        ) : alerts.length === 0 ? (
          <div className="bg-white border border-[#e6e1d8] rounded-[14px] p-10 text-center space-y-2">
            <p className="text-[16px] font-semibold text-[#181917]">
              {language === 'en' ? 'No active alerts in this radius' : 'இந்தச் சுற்றளவில் எச்சரிக்கைகள் இல்லை'}
            </p>
            <p className="text-[13px] text-[#525650]">
              {language === 'en'
                ? 'Calm weather is not a guarantee. Check official IMD and district advisories before a ghat drive.'
                : 'அமைதியான வானிலை உத்தரவாதம் அல்ல. மலைச் சாலை பயணத்திற்கு முன் IMD மற்றும் மாவட்ட அதிகாரப்பூர்வ எச்சரிக்கைகளைப் பாருங்கள்.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {redCount > 0 && (
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8e2c1b]">
                {language === 'en'
                  ? `${redCount} immediate danger alert${redCount === 1 ? '' : 's'}`
                  : `${redCount} உடனடி ஆபத்து எச்சரிக்கை`}
              </p>
            )}
            {alerts.map((alert) => {
              const style = severityStyle(alert.severity);
              const video = videos[alert.id] ?? alert.video;
              const mapsUrl = googleMapsDirectionsUrl({
                origin: point,
                destination: { lat: alert.lat, lon: alert.lon },
              });
              return (
                <article
                  key={alert.id}
                  className={`bg-white border border-[#e6e1d8] border-l-[4px] ${style.border} rounded-[12px] p-4 md:p-5 atlas-shadow-sm space-y-3`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-full border text-[10.5px] font-mono font-semibold uppercase tracking-[0.04em] ${style.chip}`}>
                      {SEVERITY_LABELS[alert.severity][language]}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[#f2efe9] border border-[#e6e1d8] text-[10.5px] font-mono font-semibold uppercase tracking-[0.04em] text-[#525650]">
                      {CATEGORY_LABELS[alert.category][language]}
                    </span>
                    <span className="font-mono text-[11px] text-[#7d8179]">
                      {agoLabel(alert.ageMinutes, language)}
                      {alert.distanceM !== null ? ` · ${distanceLabel(alert.distanceM, language)}` : ''}
                    </span>
                    <span
                      className={`ml-auto px-2 py-1 rounded-full text-[10px] font-mono font-semibold uppercase ${
                        alert.verified
                          ? 'bg-[#e1ede7] text-[#153e31]'
                          : 'bg-[#f2efe9] text-[#7d8179]'
                      }`}
                    >
                      {alert.verified
                        ? language === 'en'
                          ? 'OFFICIAL'
                          : 'அதிகாரப்பூர்வம்'
                        : language === 'en'
                          ? 'UNCONFIRMED'
                          : 'உறுதியில்லை'}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h2 className="text-[17px] font-semibold text-[#181917] leading-snug">
                      {alertFallback(alert, language)}
                    </h2>
                    {bodyFallback(alert, language) && (
                      <p className="text-[13.5px] text-[#41453f] leading-[1.6]">
                        {bodyFallback(alert, language)}
                      </p>
                    )}
                    {alert.areaLabel && (
                      <p className="font-mono text-[11px] text-[#7d8179]">
                        📍 {alert.areaLabel}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-[36px] px-3.5 rounded-[9px] bg-[#153e31] text-[#faf8f4] text-[12px] font-semibold no-underline inline-flex items-center gap-1.5 hover:bg-[#0e2c22] transition-colors"
                    >
                      🧭 {language === 'en' ? 'Navigate' : 'வழிகாட்டு'}
                    </a>
                    {data?.meta.planTier === 'PRO' ? (
                      video?.url ? (
                        <a
                          href={video.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-[36px] px-3.5 rounded-[9px] bg-[#f2efe9] border border-[#cfc9bd] text-[#181917] text-[12px] font-semibold no-underline inline-flex items-center gap-1.5 hover:bg-[#eae6de] transition-colors"
                        >
                          ▶️ {video.kind === 'SEARCH' ? (language === 'en' ? 'Search video' : 'வீடியோ தேடு') : language === 'en' ? 'Watch' : 'பார்'}
                          {video.kind === 'VIDEO' ? ` · ${VIDEO_LANGUAGE_LABELS[video.language]}` : ''}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => loadVideo(alert)}
                          disabled={videoLoading === alert.id}
                          className="h-[36px] px-3.5 rounded-[9px] bg-[#f2efe9] border border-[#cfc9bd] text-[#181917] text-[12px] font-semibold cursor-pointer hover:bg-[#eae6de] disabled:opacity-50 transition-colors"
                        >
                          {videoLoading === alert.id
                            ? language === 'en'
                              ? 'Finding video…'
                              : 'வீடியோ தேடுகிறது…'
                            : language === 'en'
                              ? '▶️ Video briefing'
                              : '▶️ வீடியோ விளக்கம்'}
                        </button>
                      )
                    ) : (
                      <Link
                        href="/plans?from=alerts&feature=video"
                        className="h-[36px] px-3.5 rounded-[9px] bg-[#f2efe9] border border-[#cfc9bd] text-[#525650] text-[12px] font-semibold no-underline inline-flex items-center hover:bg-[#eae6de] transition-colors"
                      >
                        🔒 {language === 'en' ? 'Video with Safety Pass' : 'Safety Pass வீடியோ'}
                      </Link>
                    )}
                    {alert.sourceUrl && (
                      <a
                        href={alert.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-[36px] px-3 rounded-[9px] text-[12px] font-semibold text-[#153e31] no-underline inline-flex items-center hover:underline"
                      >
                        {language === 'en' ? 'Source' : 'ஆதாரம்'} ↗
                      </a>
                    )}
                    <span className="ml-auto font-mono text-[10.5px] text-[#7d8179]">
                      {alert.sourceName}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[14px] p-5 space-y-2">
          <h2 className="text-[14px] font-semibold text-[#181917]">
            {language === 'en' ? 'How matching works' : 'பொருத்தம் எப்படி வேலை செய்கிறது'}
          </h2>
          <p className="text-[12.5px] text-[#525650] leading-[1.6]">
            {language === 'en'
              ? 'An alert matches when its area is inside your safety radius, or when you are inside the alert footprint. Weather is refreshed every 10 minutes; publisher and official feeds every 30 minutes. Immediate danger is sent to Telegram even when travel notifications are off.'
              : 'எச்சரிக்கையின் பகுதி உங்கள் பாதுகாப்பு சுற்றளவில் இருந்தால், அல்லது நீங்கள் அதன் பாதிப்பு பகுதியில் இருந்தால் பொருந்தும். வானிலை 10 நிமிடங்களுக்கு ஒருமுறை, ஊடக மற்றும் அதிகாரப்பூர்வ ஆதாரங்கள் 30 நிமிடங்களுக்கு ஒருமுறை புதுப்பிக்கப்படும். பயண அறிவிப்புகள் நிறுத்தப்பட்டிருந்தாலும் உடனடி ஆபத்து Telegram-க்கு அனுப்பப்படும்.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1 text-[12px]">
            <Link href="/settings" className="text-[#153e31] font-semibold no-underline hover:underline">
              {language === 'en' ? 'Alert settings' : 'அறிவிப்பு அமைப்புகள்'} →
            </Link>
            <Link href="/plans" className="text-[#153e31] font-semibold no-underline hover:underline">
              {language === 'en' ? 'Safety Pass' : 'Safety Pass'} →
            </Link>
            <Link href="/method" className="text-[#153e31] font-semibold no-underline hover:underline">
              {language === 'en' ? 'Verification method' : 'சரிபார்ப்பு முறை'} →
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function videoLanguageFor(
  appLanguage: 'en' | 'ta',
  preference: AlertsResponse['meta']['safetyVideoLanguage'],
): AlertVideoLanguage {
  if (preference === 'en' || preference === 'ta' || preference === 'hi') return preference;
  return appLanguage === 'ta' ? 'ta' : 'en';
}
