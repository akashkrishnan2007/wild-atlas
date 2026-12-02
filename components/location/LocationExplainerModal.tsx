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
}

export function LocationExplainer({
  language,
  onSuccess,
  onStartLive,
  onChooseBaseTown,
  onClose,
  asModal = false,
}: LocationExplainerProps) {
  const [status, setStatus] = useState<'idle' | 'locating' | 'locating_live' | 'denied'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleStartLive = () => {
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

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const started = await api.startLocation({ source: 'PWA' });
          const updated = await api.updateLocation({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            sessionId: started.session.id,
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
      },
      () => {
        setStatus('denied');
        setErrorMsg(
          language === 'ta'
            ? 'இருப்பிடம் முடக்கப்பட்டுள்ளது. அடித்தள நகரத்தைத் தேர்ந்தெடுக்கவும் — எல்லாம் வேலை செய்யும்.'
            : 'Location off. Pick a base town — everything still works.',
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  };

  const handleAllowOnce = () => {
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

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const nearby = await api.nearby({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            radiusM: 25000,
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
      },
      () => {
        setStatus('denied');
        setErrorMsg(
          language === 'ta'
            ? 'இருப்பிடம் முடக்கப்பட்டுள்ளது. அடித்தள நகரத்தைத் தேர்ந்தெடுக்கவும் — எல்லாம் வேலை செய்யும்.'
            : 'Location off. Pick a base town — everything still works.',
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  };

  const card = (
    <div className="relative bg-white rounded-[8px] shadow-2xl border border-[#e5e2de] max-w-[500px] w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8">
      {/* Top Meta Ribbon */}
      <div className="flex items-center justify-between pb-3 border-b border-[#e5e2de] mb-5">
        <div className="flex items-center gap-2">
          <span className="size-[6px] rounded-full bg-[#1e4e3f]" />
          <span className="font-mono text-[11px] tracking-[1px] uppercase text-[#404945]">
            ARCHIVE PRIVACY PROTOCOL
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-[11px] text-[#5c5f5a]">REF: LOC-EDGE-01</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-[#5c5f5a] hover:text-[#1c1c1a] text-sm font-mono cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Title */}
      <div className="flex items-start gap-3.5 mb-3">
        <div className="size-[40px] rounded-[4px] bg-[#e4eee9] flex items-center justify-center shrink-0">
          <img src="/assets/figma/v2/s9-imgContainer.svg" alt="" width={17} height={17} />
        </div>
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.4px] text-[#1c1c1a] leading-[28px]">
            Use your location?
          </h2>
          <p className="font-tamil text-[15px] text-[#5c5f5a] leading-[24px]">
            உங்கள் இருப்பிடத்தைப் பயன்படுத்தவா?
          </p>
        </div>
      </div>

      <p className="text-[14px] leading-[22px] text-[#404945] mb-5">
        Wild Atlas respects cartographic privacy and never tracks you in the background.
      </p>

      {/* 3 Privacy Bullets */}
      <ul className="bg-[#f6f3ef] rounded-[4px] p-4 space-y-3 mb-6 text-[13px]">
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 size-[5px] rounded-full bg-[#1e4e3f] shrink-0" />
          <div>
            <p className="font-semibold text-[#1c1c1a]">Used once, to sort places by distance.</p>
            <p className="font-tamil text-[12px] text-[#5c5f5a]">
              ஒருமுறை மட்டும் — தூரப்படி வரிசைப்படுத்த.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 size-[5px] rounded-full bg-[#1e4e3f] shrink-0" />
          <div>
            <p className="font-semibold text-[#1c1c1a]">
              Not stored. Not tracked in the background.
            </p>
            <p className="font-tamil text-[12px] text-[#5c5f5a]">
              சேமிக்கப்படாது. பின்னணியில் கண்காணிக்கப்படாது.
            </p>
          </div>
        </li>
        <li className="flex items-start gap-2.5">
          <span className="mt-1.5 size-[5px] rounded-full bg-[#1e4e3f] shrink-0" />
          <div>
            <p className="font-semibold text-[#1c1c1a]">For background alerts, link Telegram.</p>
            <p className="font-tamil text-[12px] text-[#5c5f5a]">
              பின்னணி அறிவிப்புகளுக்கு டெலிகிராமை இணைக்கவும்.
            </p>
          </div>
        </li>
      </ul>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-[4px] bg-[#ffdad6]/50 text-[#93000a] text-[13px]">
          {errorMsg}
        </div>
      )}

      {/* Primary Action: Live Location + Telegram Arrival Alerts */}
      {onStartLive && (
        <button
          type="button"
          disabled={status === 'locating' || status === 'locating_live'}
          onClick={handleStartLive}
          className="w-full h-[46px] mb-2.5 rounded-[4px] bg-[#1e4e3f] hover:bg-[#003729] disabled:opacity-60 text-[#fcf9f5] font-semibold text-[12px] uppercase tracking-[0.6px] flex items-center justify-center gap-2.5 cursor-pointer transition-colors"
        >
          <img src="/assets/figma/v2/s9-imgContainer1.svg" alt="" width={16} height={16} />
          <span>
            {status === 'locating_live'
              ? language === 'ta'
                ? 'நேரலை இருப்பிடம் இயக்குகிறது…'
                : 'STARTING LIVE LOCATION…'
              : language === 'ta'
                ? 'நேரலை இருப்பிடம் & Telegram அறிவிப்பு'
                : 'TURN ON LIVE LOCATION + TELEGRAM ALERTS'}
          </span>
        </button>
      )}

      {/* Allow Once Action */}
      <button
        type="button"
        disabled={status === 'locating' || status === 'locating_live'}
        onClick={handleAllowOnce}
        className={`w-full h-[46px] rounded-[4px] font-semibold text-[12px] uppercase tracking-[0.6px] flex items-center justify-center gap-2.5 cursor-pointer transition-colors disabled:opacity-60 ${
          onStartLive
            ? 'bg-white border border-[#1e4e3f] text-[#1e4e3f] hover:bg-[#f0f5f2]'
            : 'bg-[#1e4e3f] hover:bg-[#003729] text-[#fcf9f5]'
        }`}
      >
        <img src="/assets/figma/v2/s9-imgContainer1.svg" alt="" width={16} height={16} />
        <span>
          {status === 'locating'
            ? language === 'ta'
              ? 'இருப்பிடத்தைக் கண்டறிகிறது…'
              : 'DETECTING LOCATION…'
            : 'ALLOW ONCE / ஒருமுறை அனுமதி'}
        </span>
      </button>

      {/* Secondary Action */}
      <button
        type="button"
        onClick={onChooseBaseTown}
        className="w-full mt-4 py-2 text-[13px] text-[#1c1c1a] underline underline-offset-4 hover:text-[#003729] cursor-pointer flex items-center justify-center gap-2"
      >
        <span>Choose a base town instead</span>
        <span className="text-[#c0c8c3]">/</span>
        <span className="font-tamil text-[#5c5f5a]">அடித்தள நகரத்தைத் தேர்ந்தெடு</span>
      </button>

      <p className="mt-5 pt-4 border-t border-[#e5e2de] text-center font-mono text-[10px] text-[#5c5f5a]">
        Memory-only evaluation · Zero database coordinate retention · Evaluated at client edge
      </p>
    </div>
  );

  if (asModal) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 bg-[#1c1c1a]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      >
        {onClose && <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />}
        <div className="relative z-10 w-full flex justify-center">{card}</div>
      </div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-140px)] flex items-center justify-center p-4 md:p-12 overflow-hidden bg-[#f6f3ef]">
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
