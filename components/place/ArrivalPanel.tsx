'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api-client';
import { haversineMeters } from '@/lib/geo';
import { googleMapsDirectionsUrl } from '@/lib/maps/directions';
import { accessReality, formatDistanceM } from '@/lib/places/access-reality';
import {
  ARRIVAL_TRIGGER_RADIUS_M,
  readArrivalCooldown,
  splitArrivalPosts,
  writeArrivalCooldown,
  type ArrivalStorage,
} from '@/lib/places/arrival';
import type {
  Dossier,
  Language,
  PlaceSocialMediaDto,
  PreferenceDto,
} from '@/lib/store';

type Props = {
  place: Dossier;
  language: Language;
  prefs: PreferenceDto | null;
  onToast: (message: string) => void;
};

type Point = { lat: number; lon: number };

/** localStorage can throw on access in hardened privacy modes. */
const browserStorage = (): ArrivalStorage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const timeLabel = (value: string | null, language: Language): string | null => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(language === 'ta' ? 'ta-IN' : 'en-GB', {
    day: '2-digit',
    month: 'short',
  });
};

const platformLabel: Record<PlaceSocialMediaDto['platform'], string> = {
  YOUTUBE: 'YouTube',
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  TIKTOK: 'TikTok',
};

export function ArrivalPanel({ place, language, prefs, onToast }: Props) {
  const watchIdRef = useRef<number | null>(null);
  const [watching, setWatching] = useState(false);
  const [position, setPosition] = useState<Point | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [posts, setPosts] = useState<PlaceSocialMediaDto[]>([]);
  const [alertedAt, setAlertedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => new Date());

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
  }, []);

  useEffect(() => {
    setAlertedAt(readArrivalCooldown(browserStorage(), place.slug));
  }, [place.slug]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPosts([]);
    api
      .placeMedia(place.slug, place.name.en)
      .then((response) => {
        if (!cancelled) setPosts(response.media ?? []);
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [place.slug, place.name.en]);

  useEffect(
    () => () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    },
    [],
  );

  const distanceM = useMemo(
    () => (position ? haversineMeters(position, place.accessPoint) : null),
    [position, place.accessPoint],
  );

  const inRange = distanceM !== null && distanceM <= ARRIVAL_TRIGGER_RADIUS_M;
  const reality = accessReality(
    { window: place.accessWindow, lastMile: place.lastMile },
    now,
  );

  const { recent: recentPosts, older: olderPosts } = useMemo(
    () => splitArrivalPosts(posts, now.getTime()),
    [posts, now],
  );

  const startWatch = useCallback(() => {
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(language === 'ta' ? 'இந்த சாதனத்தில் இருப்பிடம் இல்லை.' : 'Location is not available on this device.');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setWatching(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (next) => {
        setPosition({ lat: next.coords.latitude, lon: next.coords.longitude });
        setError(null);
      },
      (geoError) => {
        setWatching(false);
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        setError(
          geoError.code === geoError.PERMISSION_DENIED
            ? language === 'ta'
              ? 'இருப்பிட அனுமதி மறுக்கப்பட்டது.'
              : 'Location permission was denied.'
            : language === 'ta'
              ? 'இருப்பிடத்தைப் பெற முடியவில்லை.'
              : 'Could not read your location.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000 },
    );
  }, [language]);

  // Fire the arrival card once per place per cooldown window. Telegram is only
  // called when the user has linked a chat AND left arrival alerts on; the
  // server still applies its own daily budget and quiet-hours rules.
  useEffect(() => {
    if (
      !watching ||
      !position ||
      distanceM === null ||
      distanceM > ARRIVAL_TRIGGER_RADIUS_M
    ) {
      return;
    }
    if (sending) return;
    if (readArrivalCooldown(browserStorage(), place.slug)) {
      stopWatch();
      return;
    }

    const fire = async () => {
      setSending(true);
      const firedAt = Date.now();
      writeArrivalCooldown(browserStorage(), place.slug, firedAt);
      setAlertedAt(firedAt);
      stopWatch();

      if (prefs?.telegram.linked && prefs.notifyOnArrival && prefs.notificationsEnabled) {
        try {
          const result = await api.telegramArrival({
            placeId: place.slug,
            lat: position.lat,
            lon: position.lon,
            source: 'PWA',
            trigger: 'GEOFENCE',
          });
          onToast(
            result.sent
              ? language === 'ta'
                ? 'வருகை அட்டை டெலிகிராமுக்கு அனுப்பப்பட்டது.'
                : 'Arrival card sent to Telegram.'
              : language === 'ta'
                ? `வருகை அனுப்பப்படவில்லை: ${result.reason ?? 'தெரியாத காரணம்'}`
                : `Arrival not sent: ${result.reason ?? 'unknown reason'}`,
          );
        } catch {
          onToast(
            language === 'ta' ? 'வருகை அனுப்ப முடியவில்லை.' : 'Could not send the arrival card.',
          );
        }
      } else {
        onToast(
          language === 'ta'
            ? 'வருகை அட்டை தயார். டெலிகிராம் இணைக்கப்படவில்லை அல்லது வருகை அறிவிப்புகள் மூடப்பட்டுள்ளன.'
            : 'Arrival card ready. Telegram is not linked or arrival alerts are off.',
        );
      }
      setSending(false);
    };

    void fire();
  }, [
    watching,
    position,
    distanceM,
    sending,
    prefs,
    place.slug,
    language,
    onToast,
    stopWatch,
  ]);

  const telegramHint =
    prefs?.telegram.linked && prefs.notifyOnArrival
      ? language === 'ta'
        ? '750 மீட்டருக்குள் வரும்போது ஒருமுறை டெலிகிராம் வருகை அட்டை அனுப்பப்படும்.'
        : 'One Telegram arrival card is sent when you come within 750 m.'
      : language === 'ta'
        ? 'இங்கே அட்டை காட்டப்படும்; டெலிகிராம் அனுப்ப டெலிகிராமை இணைத்து வருகை அறிவிப்புகளை இயக்கவும்.'
        : 'The card appears here; link Telegram and enable arrival alerts to also send it.';

  return (
    <section className="space-y-3.5">
      <div className="border-b border-[#e6e1d8] pb-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-[22px] font-semibold text-[#181917]">
            {language === 'ta' ? 'வருகை கண்காணிப்பு' : 'Arrival watch'}
          </h2>
          <span className="font-mono text-[10.5px] uppercase text-[#7d8179]">
            {language === 'ta' ? 'இருப்பிடம் சார்ந்தது' : 'FOREGROUND ONLY'}
          </span>
        </div>
        <p className="mt-1 text-[13px] leading-[1.55] text-[#525650]">
          {language === 'ta'
            ? 'இந்தப் பக்கத்தைத் திறந்திருக்கும்போது மட்டுமே இருப்பிடம் படிக்கப்படும். 750 மீட்டருக்குள் வந்தால் அணுகல் நிலை மற்றும் இந்த வாரப் பதிவுகள் இங்கே தோன்றும்.'
            : 'Location is read only while this page is open. Within 750 m the access reality and this week’s creator posts appear here.'}
        </p>
      </div>

      <div className="rounded-[14px] border border-[#e6e1d8] bg-white atlas-shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className={`size-2.5 rounded-full ${
                watching ? 'bg-[#1d7a4c] animate-pulse' : inRange ? 'bg-[#b06a12]' : 'bg-[#b9b4aa]'
              }`}
            />
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.05em] text-[#7d8179]">
                {watching
                  ? language === 'ta'
                    ? 'இருப்பிடம் கண்காணிக்கப்படுகிறது'
                    : 'WATCHING YOUR POSITION'
                  : inRange
                    ? language === 'ta'
                      ? 'நீங்கள் அருகில் உள்ளீர்கள்'
                      : 'YOU ARE CLOSE'
                    : language === 'ta'
                      ? 'கண்காணிப்பு நிறுத்தப்பட்டுள்ளது'
                      : 'WATCH IS OFF'}
              </p>
              <p className="text-[15px] font-semibold text-[#181917] tabular-nums">
                {distanceM !== null
                  ? `${formatDistanceM(distanceM, language)} ${language === 'ta' ? 'தொலைவில்' : 'away'}`
                  : language === 'ta'
                    ? 'தூரம் இன்னும் தெரியவில்லை'
                    : 'Distance not measured yet'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={watching ? stopWatch : startWatch}
            className={`h-[38px] px-4 rounded-[9px] border text-[12px] font-semibold cursor-pointer ${
              watching
                ? 'bg-white border-[#e6e1d8] text-[#525650] hover:bg-[#f2efe9]'
                : 'bg-[#153e31] border-[#153e31] text-[#faf8f4] hover:bg-[#0e2c22]'
            }`}
          >
            {watching
              ? language === 'ta'
                ? 'நிறுத்து'
                : 'Stop watching'
              : language === 'ta'
                ? 'வருகையைக் கண்காணி'
                : 'Watch my arrival'}
          </button>
        </div>

        <p className="text-[11.5px] leading-[1.5] text-[#7d8179]">{telegramHint}</p>
        {alertedAt && (
          <p className="text-[11.5px] text-[#1d7a4c]">
            {language === 'ta'
              ? `கடைசி வருகை அட்டை ${new Date(alertedAt).toLocaleTimeString('ta-IN', { hour: '2-digit', minute: '2-digit' })} க்கு பிறகு அனுப்பப்பட்டது.`
              : `Last arrival card fired at ${new Date(alertedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}.`}
          </p>
        )}
        {error && <p className="text-[12px] text-[#8e2c1b]">{error}</p>}
      </div>

      {(inRange || recentPosts.length > 0 || olderPosts.length > 0) && (
        <div className="rounded-[14px] border border-[#b9d6c8] bg-[#eef5f0] p-4 sm:p-5 space-y-3">
          {inRange && (
            <div className="space-y-1.5">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#1d7a4c]">
                {language === 'ta' ? 'வருகை அட்டை' : 'ARRIVAL CARD'}
              </p>
              <h3 className="text-[19px] font-semibold text-[#153e31]">
                {language === 'ta'
                  ? `நீங்கள் ${place.name.ta} இலிருந்து ${formatDistanceM(distanceM ?? 0, 'ta')} தொலைவில் உள்ளீர்கள்.`
                  : `You’re ${formatDistanceM(distanceM ?? 0, 'en')} from ${place.name.en}.`}
              </h3>
              {reality.gateLine && (
                <p className="text-[14px] font-semibold text-[#181917]">
                  {reality.gateLine[language]}
                </p>
              )}
              {reality.hazards[language] && (
                <p className="text-[12.5px] leading-[1.55] text-[#41453f]">
                  {reality.hazards[language]}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/place/${place.slug}`}
                  className="text-[12px] font-semibold text-[#153e31] underline"
                >
                  {language === 'ta' ? 'முழு ஆவணம்' : 'Full dossier'}
                </Link>
                <a
                  href={googleMapsDirectionsUrl({
                    origin: position,
                    destination: place.accessPoint,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12px] font-semibold text-[#153e31] underline"
                >
                  {language === 'ta' ? 'வழி காட்டு' : 'Directions'}
                </a>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#525650]">
              {language === 'ta' ? 'இந்த வாரம் உருவாக்குநர்கள் பகிர்ந்தவை' : 'What creators posted this week'}
            </p>
            {recentPosts.length > 0 ? (
              <ul className="space-y-2">
                {recentPosts.map((post) => (
                  <li key={post.id}>
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start gap-2.5 rounded-[9px] border border-[#cfe1d6] bg-white/75 px-3 py-2 no-underline hover:bg-white"
                    >
                      <span className="mt-0.5 shrink-0 rounded-[5px] border border-[#cfe1d6] bg-[#eef5f0] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[#153e31]">
                        {platformLabel[post.platform]}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block line-clamp-2 text-[12.5px] font-medium leading-[1.45] text-[#181917] group-hover:underline">
                          {post.title || post.caption || `${place.name.en} post`}
                        </span>
                        {post.authorHandle && (
                          <span className="mt-0.5 block font-mono text-[10px] text-[#7d8179]">
                            @{post.authorHandle}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#7d8179]">
                        {timeLabel(post.postedAt, language) ?? ''}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] leading-[1.5] text-[#525650]">
                {language === 'ta'
                  ? 'கடந்த 7 நாட்களில் இந்த இடத்திற்கான பதிவுகள் எதுவும் பட்டியலிடப்படவில்லை.'
                  : 'No posts for this place from the last 7 days are indexed yet.'}
              </p>
            )}
            {recentPosts.length === 0 && olderPosts.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {olderPosts.map((post) => (
                  <li key={post.id}>
                    <a
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12px] text-[#41453f] underline decoration-[#b9d6c8] underline-offset-2"
                    >
                      {post.title || post.caption || post.url}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
