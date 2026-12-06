'use client';

import { useState } from 'react';
import { api } from '@/lib/api-client';
import type { Language, LocationUpdateResponse, NearbyResponse } from '@/lib/store';

interface LocationExplainerProps {
  language: Language;
  onSuccess: (nearby: NearbyResponse, origin?: { lat: number; lon: number }) => void;
  onStartLive?: (initial: LocationUpdateResponse, origin?: { lat: number; lon: number }) => void;
  onChooseBaseTown: () => void;
  onClose?: () => void;
  asModal?: boolean;
  radiusM?: 5000 | 10000 | 15000 | 25000;
}

export function LocationExplainer({
  language,
  onSuccess,
  onStartLive,
  onChooseBaseTown,
  onClose,
  asModal = false,
  radiusM = 5000,
}: LocationExplainerProps) {
  const [status, setStatus] = useState<'idle' | 'locating' | 'locating_live' | 'denied'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const acquirePosition = (): Promise<GeolocationPosition> =>
    new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        (err) => {
          if (err.code === 1) {
            reject(err);
            return;
          }
          // Retry once with network/Wi-Fi accuracy if GPS lock timed out
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 15_000,
            maximumAge: 60_000,
          });
        },
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5_000 },
      );
    });

  const handleGeolocationError = (err: unknown) => {
    setStatus('denied');
    const code = typeof err === 'object' && err !== null && 'code' in err ? (err as { code: number }).code : 0;
    if (code === 1) {
      setErrorMsg(
        language === 'ta'
          ? 'உலாவி இருப்பிட அனுமதி மறுக்கப்பட்டது. தள அமைப்புகளில் அனுமதியை இயக்கவும்.'
          : 'Location permission blocked in browser. Allow location in site settings or pick a base town.',
      );
      return;
    }
    setErrorMsg(
      language === 'ta'
        ? 'சாதன இருப்பிடம் கிடைக்கவில்லை. சாதன GPS/Wi-Fi இருப்பிடத்தைச் சரிபார்க்கவும் அல்லது அடித்தள நகரத்தைத் தேர்ந்தெடுக்கவும்.'
        : 'Could not read device location (ensure OS Location Services are on), or pick a base town.',
    );
  };

  const handleStartLive = async () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('denied');
      setErrorMsg(
        language === 'ta'
          ? 'இருப்பிடம் முடக்கப்பட்டுள்ளது. அடித்தள நகரத்தைத் தேர்ந்தெடுக்கவும்.'
          : 'Location off. Pick a base town — everything still works.',
      );
      return;
    }

    setStatus('locating_live');
    setErrorMsg(null);

    let pos: GeolocationPosition;
    try {
      pos = await acquirePosition();
    } catch (err) {
      handleGeolocationError(err);
      return;
    }

    try {
      const started = await api.startLocation({ source: 'PWA' });
      const updated = await api.updateLocation({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        sessionId: started.session.id,
        radiusM,
        explicit: true,
      });
      if (onStartLive) {
        onStartLive(updated, {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      } else {
        onSuccess(
          {
            inRegion: updated.inRegion,
            count: updated.count,
            places: updated.places,
            hull: updated.hull,
            meta: {
              radiusM: updated.radiusM,
              generatedAt: new Date().toISOString(),
            },
          },
          { lat: pos.coords.latitude, lon: pos.coords.longitude },
        );
      }
    } catch (err) {
      setStatus('denied');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not start live location updates. Try Allow once.',
      );
    }
  };

  const handleAllowOnce = async () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('denied');
      setErrorMsg(
        language === 'ta'
          ? 'இருப்பிடம் முடக்கப்பட்டுள்ளது. அடித்தள நகரத்தைத் தேர்ந்தெடுக்கவும்.'
          : 'Location off. Pick a base town — everything still works.',
      );
      return;
    }

    setStatus('locating');
    setErrorMsg(null);

    let pos: GeolocationPosition;
    try {
      pos = await acquirePosition();
    } catch (err) {
      handleGeolocationError(err);
      return;
    }

    try {
      const nearby = await api.nearby({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        radiusM,
        lang: language,
      });
      onSuccess(nearby, {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
      });
    } catch (err) {
      setStatus('denied');
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not evaluate nearby places. Choose a base town instead.',
      );
    }
  };

  const card = (
    <div className="relative bg-white rounded-[16px] atlas-shadow-float border border-[#e6e1d8] max-w-[500px] w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8 atlas-scroll">
      {/* Top Meta Ribbon */}
      <div className="flex items-center justify-between pb-3 border-b border-[#e6e1d8] mb-5">
        <div className="flex items-center gap-2">
          <span className="size-[6px] rounded-full bg-[#153e31]" />
          <span className="font-mono text-[10.5px] tracking-[0.06em] uppercase text-[#41453f]">
            ARCHIVE PRIVACY PROTOCOL
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[10.5px] text-[#7d8179]">REF: LOC-EDGE-01</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-[#525650] hover:text-[#181917] text-sm font-mono cursor-pointer size-[28px] rounded-[8px] hover:bg-[#f2efe9] flex items-center justify-center transition-colors"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="flex items-start gap-3.5 mb-3">
        <div className="size-[42px] rounded-[10px] bg-[#e1ede7] border border-[#b9d6c8] flex items-center justify-center shrink-0">
          <img src="/assets/figma/v2/s9-imgContainer.svg" alt="" width={17} height={17} />
        </div>
        <div>
          <h2 className="font-display text-[23px] font-semibold tracking-[-0.02em] text-[#181917] leading-[1.2]">
            Use your location?
          </h2>
          <p className="font-tamil text-[15px] text-[#525650] leading-[24px] mt-0.5">
            உங்கள் இருப்பிடத்தைப் பயன்படுத்தவா?
          </p>
        </div>
      </div>

      <p className="text-[14px] leading-[1.6] text-[#41453f] mb-5">
        Wild Atlas respects cartographic privacy and never tracks you in the background.
      </p>

      {/* 3 Privacy Bullets */}
      <ul className="bg-[#f2efe9] border border-[#e6e1d8] rounded-[12px] p-4 space-y-3 mb-6 text-[13px]">
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 size-[6px] rounded-full bg-[#153e31] shrink-0" />
          <div>
            <p className="font-semibold text-[#181917]">Used once, to sort places by distance.</p>
            <p className="font-tamil text-[12px] text-[#525650] mt-0.5">
              ஒருமுறை மட்டும் — தூரப்படி வரிசைப்படுத்த.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 size-[6px] rounded-full bg-[#153e31] shrink-0" />
          <div>
            <p className="font-semibold text-[#181917]">
              Not stored. Not tracked in the background.
            </p>
            <p className="font-tamil text-[12px] text-[#525650] mt-0.5">
              சேமிக்கப்படாது. பின்னணியில் கண்காணிக்கப்படாது.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 size-[6px] rounded-full bg-[#153e31] shrink-0" />
          <div>
            <p className="font-semibold text-[#181917]">For background alerts, link Telegram.</p>
            <p className="font-tamil text-[12px] text-[#525650] mt-0.5">
              பின்னணி அறிவிப்புகளுக்கு டெலிகிராமை இணைக்கவும்.
            </p>
          </div>
        </li>
      </ul>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-[10px] bg-[#fbe9e5] border border-[#f2c6bc] text-[#8e2c1b] text-[13px]">
          {errorMsg}
        </div>
      )}

      {/* Primary Action: Live Location + Telegram Arrival Alerts */}
      {onStartLive && (
        <button
          type="button"
          disabled={status === 'locating' || status === 'locating_live'}
          onClick={handleStartLive}
          className="w-full h-[46px] mb-2.5 rounded-[10px] bg-[#153e31] hover:bg-[#0e2c22] disabled:opacity-60 text-[#faf8f4] font-semibold text-[12.5px] tracking-[0.02em] flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-200 atlas-ease atlas-shadow-sm"
        >
          <img src="/assets/figma/v2/s9-imgContainer1.svg" alt="" width={16} height={16} />
          <span>
            {status === 'locating_live'
              ? language === 'ta'
                ? 'நேரலை இருப்பிடம் இயக்குகிறது…'
                : 'Starting live location…'
              : language === 'ta'
                ? 'நேரலை இருப்பிடம் & Telegram அறிவிப்பு'
                : 'Turn on Live Location + Telegram Alerts'}
          </span>
        </button>
      )}

      {/* Allow Once Action */}
      <button
        type="button"
        disabled={status === 'locating' || status === 'locating_live'}
        onClick={handleAllowOnce}
        className={`w-full h-[46px] rounded-[10px] font-semibold text-[12.5px] tracking-[0.02em] flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-200 atlas-ease disabled:opacity-60 ${
          onStartLive
            ? 'bg-white border border-[#cfc9bd] text-[#153e31] hover:bg-[#f2efe9]'
            : 'bg-[#153e31] hover:bg-[#0e2c22] text-[#faf8f4]'
        }`}
      >
        <img src="/assets/figma/v2/s9-imgContainer1.svg" alt="" width={16} height={16} />
        <span>
          {status === 'locating'
            ? language === 'ta'
              ? 'இருப்பிடத்தைக் கண்டறிகிறது…'
              : 'Detecting location…'
            : 'Allow once / ஒருமுறை அனுமதி'}
        </span>
      </button>

      {/* Secondary Action */}
      <button
        type="button"
        onClick={onChooseBaseTown}
        className="w-full mt-4 py-2 text-[13px] text-[#181917] underline underline-offset-4 hover:text-[#153e31] cursor-pointer flex items-center justify-center gap-2"
      >
        <span>Choose a base town instead</span>
        <span className="text-[#cfc9bd]">/</span>
        <span className="font-tamil text-[#525650]">அடித்தள நகரத்தைத் தேர்ந்தெடு</span>
      </button>

      <p className="mt-5 pt-4 border-t border-[#e6e1d8] text-center font-mono text-[10px] text-[#7d8179]">
        Memory-only evaluation · Zero database coordinate retention · Evaluated at client edge
      </p>
    </div>
  );

  if (asModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 bg-[#181917]/40 backdrop-blur-[3px] flex items-center justify-center p-4"
      >
        {onClose && <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />}
        <div className="relative z-10 w-full flex justify-center">{card}</div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-140px)] flex items-center justify-center p-4 md:p-12 overflow-hidden bg-[#f2efe9]">
      {/* Contour Underlay */}
      <div className="absolute inset-0 pointer-events-none opacity-45 mix-blend-multiply overflow-hidden">
        <img
          src="/assets/figma/v2/s9-imgGroup.svg"
          alt=""
          className="absolute inset-[10%_-8%] w-[116%] h-[80%] object-cover"
        />
        <img
          src="/assets/figma/v2/s9-imgGroup1.svg"
          alt=""
          className="absolute left-0 top-0 w-[70%] h-full object-cover"
        />
      </div>
      <div className="relative z-10 w-full flex justify-center">{card}</div>
    </div>
  );
}
