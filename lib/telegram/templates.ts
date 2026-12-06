import { env } from '@/lib/env';
import { ACCESS_META, type Language } from '@/lib/taxonomy';
import type { Localized, PlaceCard } from '@/lib/types';
import {
  escapeHtml,
  type TelegramKeyboard,
  type TelegramReplyKeyboard,
} from './api';
import type { WebTourismVideoSignal } from '@/lib/places/web-tourism-discovery';

export type DigestPlace = PlaceCard & {
  distanceBand?: string | null;
  distanceM?: number | null;
  socialVideos?: WebTourismVideoSignal[];
};

export type DigestContext = {
  lat: number;
  lon: number;
  radiusM?: number | null;
  searchQuery?: string | null;
};

const siteUrl = (): string => env.SITE_URL.replace(/\/$/, '');

const placeName = (place: PlaceCard, lang: Language): string =>
  lang === 'en' ? place.name.en : place.name.ta;

const statusLabel = (place: PlaceCard, lang: Language): string => {
  const meta = ACCESS_META[place.accessStatus];
  return meta ? (lang === 'en' ? meta.en : meta.ta) : place.accessStatus;
};

/** Compact distance: `2.1 km`, never a sentence. */
const distanceLabel = (place: DigestPlace, lang: Language): string => {
  const unit = lang === 'en' ? 'km' : 'கி.மீ';
  if (place.distanceBand) return `${place.distanceBand} ${unit}`;
  if (place.distance?.kind === 'CROW') {
    return `${(place.distance.crowM / 1000).toFixed(1)} ${unit}`;
  }
  if (place.distance?.kind === 'ROAD') {
    return `${place.distance.roadKm} ${unit}`;
  }
  return '';
};

const directionsUrl = (place: PlaceCard): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${place.accessPoint.lat},${place.accessPoint.lon}`;

/** Keep the caption under the 1000-character budget and the 1024 hard cap. */
export const clampCaption = (text: string, budget = 1000): string => {
  if (text.length <= budget) return text;
  const cut = text.slice(0, budget - 1);
  const lastNewline = cut.lastIndexOf('\n');
  return `${(lastNewline > 400 ? cut.slice(0, lastNewline) : cut).trimEnd()}…`;
};

const pinnedLocationUrl = (place: DigestPlace): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${place.accessPoint.lat},${place.accessPoint.lon}`;

const getSocialVideoButtons = (
  place: DigestPlace,
  lang: Language,
): Array<{ text: string; url: string }> => {
  if (!place.socialVideos || place.socialVideos.length === 0) return [];

  const buttons: Array<{ text: string; url: string }> = [];
  const seenPlatforms = new Set<string>();

  for (const video of place.socialVideos) {
    if (seenPlatforms.has(video.platform)) continue;
    seenPlatforms.add(video.platform);

    let text = '';
    const url = video.url;

    switch (video.platform) {
      case 'YOUTUBE':
        text = lang === 'en' ? '▶️ YouTube' : '▶️ YouTube';
        break;
      case 'INSTAGRAM':
        text = lang === 'en' ? '📷 Instagram' : '📷 Instagram';
        break;
      case 'FACEBOOK':
        text = lang === 'en' ? '📘 Facebook' : '📘 Facebook';
        break;
      default:
        continue;
    }

    buttons.push({ text, url });
    if (buttons.length >= 3) break;
  }

  return buttons;
};

const SOCIAL_LINK_LABELS = {
  YOUTUBE: '▶️ YouTube',
  INSTAGRAM: '📷 Instagram',
  FACEBOOK: '📘 Facebook',
} as const;

const SOCIAL_PLATFORMS = ['YOUTUBE', 'INSTAGRAM', 'FACEBOOK'] as const;

/** Fallback when a platform has no loaded video for this radius. */
const platformSearchUrl = (
  platform: (typeof SOCIAL_PLATFORMS)[number],
  query: string,
): string | null => {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const encoded = encodeURIComponent(`${trimmed} tourism`);
  switch (platform) {
    case 'YOUTUBE':
      return `https://www.youtube.com/results?search_query=${encoded}`;
    case 'INSTAGRAM': {
      const tag = trimmed.split(/\s+/)[0]?.replace(/[^\p{L}\p{N}]/gu, '');
      return tag ? `https://www.instagram.com/explore/tags/${encodeURIComponent(tag)}/` : null;
    }
    case 'FACEBOOK':
      return `https://www.facebook.com/search/top?q=${encoded}`;
    default:
      return null;
  }
};

/** One clickable video link per platform, rendered inside the digest body. */
const socialLinksLine = (place: DigestPlace): string => {
  const links: string[] = [];
  const seen = new Set<string>();

  for (const video of place.socialVideos ?? []) {
    if (seen.has(video.platform)) continue;
    seen.add(video.platform);
    const label = SOCIAL_LINK_LABELS[video.platform];
    if (!label) continue;
    links.push(`<a href="${escapeHtml(video.url)}">${label}</a>`);
    if (links.length >= 3) break;
  }

  return links.join(' · ');
};

export const renderDigest = (
  places: DigestPlace[],
  lang: Language,
  socialRoundup: WebTourismVideoSignal[] = [],
  context?: DigestContext,
): { text: string; keyboard: TelegramKeyboard } => {
  const header =
    lang === 'en'
      ? `<b>Wild Atlas</b> · ${places.length} nearby ${places.length === 1 ? 'place' : 'places'}`
      : `<b>வைல்ட் அட்லஸ்</b> · அருகில் ${places.length} இடங்கள்`;

  const mapUrl = context
    ? `${siteUrl()}/map?focusLat=${context.lat}&focusLon=${context.lon}${
        context.radiusM ? `&radiusM=${context.radiusM}` : ''
      }`
    : null;
  const mapLine = mapUrl
    ? lang === 'en'
      ? `🗺 <a href="${escapeHtml(mapUrl)}">Open map with these videos</a>`
      : `🗺 <a href="${escapeHtml(mapUrl)}">இந்த வீடியோக்களுடன் வரைபடம்</a>`
    : '';

  const lines = places.slice(0, 3).map((place, index) => {
    const name = escapeHtml(placeName(place, lang));
    const distance = distanceLabel(place, lang);
    const meta = distance
      ? `${escapeHtml(statusLabel(place, lang))} · ${escapeHtml(distance)}`
      : escapeHtml(statusLabel(place, lang));
    const social = socialLinksLine(place);
    const socialLine = social ? `\n${social}` : '';
    return `${index + 1}. <b>${name}</b> · ${meta}${socialLine}`;
  });

  // One link for each platform not already shown above, so YouTube, Instagram
  // and Facebook all appear when nearby discovery found them.
  const shownPlatforms = new Set<string>();
  for (const place of places.slice(0, 3)) {
    for (const video of place.socialVideos ?? []) shownPlatforms.add(video.platform);
  }
  const extraLinks: string[] = [];
  for (const video of socialRoundup) {
    if (shownPlatforms.has(video.platform)) continue;
    const label = SOCIAL_LINK_LABELS[video.platform];
    if (!label) continue;
    shownPlatforms.add(video.platform);
    extraLinks.push(`<a href="${escapeHtml(video.url)}">${label}</a>`);
    if (extraLinks.length >= 3) break;
  }
  const roundupLine =
    extraLinks.length > 0
      ? lang === 'en'
        ? `🎬 More videos: ${extraLinks.join(' · ')}`
        : `🎬 மேலும் வீடியோ: ${extraLinks.join(' · ')}`
      : '';

  const top = places[0];
  const searchTarget = context?.searchQuery?.trim() || placeName(top, 'en');
  const searchLinks: string[] = [];
  for (const platform of SOCIAL_PLATFORMS) {
    if (shownPlatforms.has(platform)) continue;
    const url = platformSearchUrl(platform, searchTarget);
    if (!url) continue;
    shownPlatforms.add(platform);
    const label = SOCIAL_LINK_LABELS[platform];
    searchLinks.push(`<a href="${escapeHtml(url)}">${label}</a>`);
  }
  const searchLine =
    searchLinks.length > 0
      ? lang === 'en'
        ? `🔎 Search: ${searchLinks.join(' · ')}`
        : `🔎 தேடு: ${searchLinks.join(' · ')}`
      : '';

  const footer =
    lang === 'en'
      ? `<a href="${siteUrl()}/method">How we verify</a> · /stop`
      : `<a href="${siteUrl()}/method">சரிபார்ப்பு</a> · /stop`;

  const blocks = [header, ...lines];
  if (roundupLine) blocks.push(roundupLine);
  if (searchLine) blocks.push(searchLine);
  if (mapLine) blocks.push(mapLine);
  blocks.push(footer);
  const text = clampCaption(blocks.join('\n\n'));

  const publicSite = /^https:\/\//i.test(siteUrl());

  // Build keyboard: Explore/Directions/Pinned, map, social videos, feedback.

  const row1 = publicSite
    ? [
        { text: lang === 'en' ? 'Explore' : 'பார்க்க', url: `${siteUrl()}/place/${top.slug}` },
        { text: lang === 'en' ? 'Directions' : 'வழி', url: directionsUrl(top) },
        { text: lang === 'en' ? '📍 Pinned' : '📍 இருப்பிடம்', url: pinnedLocationUrl(top) },
      ]
    : [
        { text: lang === 'en' ? 'Directions' : 'வழி', url: directionsUrl(top) },
        { text: lang === 'en' ? '📍 Pinned' : '📍 இருப்பிடம்', url: pinnedLocationUrl(top) },
      ];

  const socialVideoButtons = getSocialVideoButtons(
    { ...top, socialVideos: [...(top.socialVideos ?? []), ...socialRoundup] },
    lang,
  );
  const row2 = socialVideoButtons.length > 0 ? socialVideoButtons : [];

  const row3 = [
    { text: '👍', callback_data: `fb:useful:${top.slug}` },
    { text: '👎', callback_data: `fb:notnow:${top.slug}` },
    { text: '⛔', callback_data: `fb:closed:${top.slug}` },
    { text: '✏️', callback_data: `fb:wrong:${top.slug}` },
  ];

  const mapRow = mapUrl
    ? [{ text: lang === 'en' ? '🗺 Map' : '🗺 வரைபடம்', url: mapUrl }]
    : [];

  const keyboard: TelegramKeyboard = {
    inline_keyboard: [
      row1,
      ...(mapRow.length > 0 ? [mapRow] : []),
      ...(row2.length > 0 ? [row2] : []),
      row3,
    ],
  };

  if (publicSite) {
    for (const place of places.slice(1, 3)) {
      const row: Array<{ text: string; url: string }> = [
        {
          text: lang === 'en' ? `Open ${placeName(place, 'en')}` : `திற ${placeName(place, 'ta')}`,
          url: `${siteUrl()}/place/${place.slug}`,
        },
      ];
      for (const button of getSocialVideoButtons(place, lang)) {
        row.push(button);
        if (row.length >= 4) break;
      }
      keyboard.inline_keyboard.push(row);
    }
  }

  return { text, keyboard };
};

export const renderWelcome = (lang: Language): string =>
  lang === 'en'
    ? '<b>Wild Atlas</b>\nSourced, bilingual dossiers for Coimbatore district and 60 km around it.\n\nLink this chat from the website to receive one digest with up to three places. Use /help for commands.'
    : '<b>வைல்ட் அட்லஸ்</b>\nகோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவுக்கான ஆதாரப்பூர்வ, இருமொழி ஆவணங்கள்.\n\nஇணையதளத்திலிருந்து இந்த அரட்டையை இணைத்தால், மூன்று இடங்கள் வரை ஒரு சுருக்கம் பெறலாம். கட்டளைகளுக்கு /help.';

export const renderAskCode = (lang: Language): string =>
  lang === 'en'
    ? 'Token received. Enter the 4-character code shown on the Wild Atlas page to finish linking.'
    : 'டோக்கன் பெறப்பட்டது. இணைப்பை முடிக்க வைல்ட் அட்லஸ் பக்கத்தில் காட்டப்படும் 4 எழுத்துக் குறியீட்டை உள்ளிடவும்.';

export const renderLinked = (lang: Language): string =>
  lang === 'en'
    ? 'Linked. Send /nearby and share a one-time location to receive a digest. Live location cannot be started by a bot; open Telegram’s Attach menu if you want to share it.'
    : 'இணைக்கப்பட்டது. /nearby அனுப்பி ஒரு முறை இருப்பிடத்தைப் பகிர்ந்தால் சுருக்கம் பெறலாம். போட் நேரடி இருப்பிடத்தைத் தொடங்க முடியாது; பகிர விரும்பினால் Telegram-இன் Attach பட்டியைத் திறக்கவும்.';

export const renderLinkExpired = (lang: Language): string =>
  lang === 'en'
    ? 'That link token is invalid or expired. Open Settings → Telegram on the website and create a new code.'
    : 'அந்த இணைப்பு டோக்கன் தவறானது அல்லது காலாவதியானது. இணையதளத்தில் Settings → Telegram திறந்து புதிய குறியீட்டை உருவாக்கவும்.';

export const renderBadCode = (lang: Language, attemptsLeft: number): string =>
  lang === 'en'
    ? `That code did not match. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left.`
    : `குறியீடு பொருந்தவில்லை. இன்னும் ${attemptsLeft} முயற்சி${attemptsLeft === 1 ? '' : 'கள்'} உள்ளன.`;

export const renderHelp = (lang: Language): string =>
  lang === 'en'
    ? [
        '<b>Commands</b>',
        '/nearby — share a one-time location for a digest',
        '/radius 5|10|15|25 — set the radius in km',
        '/pause — pause alerts for 24 hours',
        '/resume — resume alerts',
        '/settings — show your current settings',
        '/stop — disable alerts and unlink',
        '/help — this message',
        '',
        'A bot cannot start live location. Use Attach → Location → Share Live Location, or the one-time button.',
      ].join('\n')
    : [
        '<b>கட்டளைகள்</b>',
        '/nearby — ஒரு முறை இருப்பிடத்தைப் பகிர்ந்து சுருக்கம் பெறுங்கள்',
        '/radius 5|10|15|25 — கி.மீ ஆரத்தை அமைக்கவும்',
        '/pause — 24 மணி நேரம் அறிவிப்புகளை நிறுத்தவும்',
        '/resume — அறிவிப்புகளை மீண்டும் தொடங்கவும்',
        '/settings — தற்போதைய அமைப்புகளைக் காட்டவும்',
        '/stop — அறிவிப்புகளை நிறுத்தி இணைப்பை நீக்கவும்',
        '/help — இந்தச் செய்தி',
        '',
        'போட் நேரடி இருப்பிடத்தைத் தொடங்க முடியாது. Attach → Location → Share Live Location அல்லது ஒரு முறை பொத்தானைப் பயன்படுத்தவும்.',
      ].join('\n');

export const renderNearbyPrompt = (lang: Language): {
  text: string;
  keyboard: TelegramReplyKeyboard;
} => ({
  text:
    lang === 'en'
      ? 'Share a one-time location and I will check verified places inside your radius. The coordinate is used once and never stored. A bot cannot start live location; use Attach → Location if you want to share it.'
      : 'ஒரு முறை இருப்பிடத்தைப் பகிருங்கள்; உங்கள் ஆரத்திற்குள் உள்ள சரிபார்க்கப்பட்ட இடங்களைப் பார்ப்பேன். அந்த இடம் ஒரு முறை மட்டும் பயன்படுத்தப்படும், சேமிக்கப்படாது. போட் நேரடி இருப்பிடத்தைத் தொடங்க முடியாது; பகிர விரும்பினால் Attach → Location பயன்படுத்தவும்.',
  keyboard: {
    keyboard: [[{ text: lang === 'en' ? 'Share one-time location' : 'ஒரு முறை இருப்பிடம் பகிர்', request_location: true }]],
    resize_keyboard: true,
    one_time_keyboard: true,
  },
});

export const renderPlanningMode = (lang: Language): string =>
  lang === 'en'
    ? 'Wild Atlas covers Coimbatore district and 60 km around it. This location is outside that area, so I will not send a digest. You can still plan a trip from the website.'
    : 'வைல்ட் அட்லஸ் கோயம்புத்தூர் மாவட்டம் மற்றும் 60 கி.மீ சுற்றளவை மட்டுமே கொண்டுள்ளது. இந்த இடம் அந்தப் பகுதிக்கு வெளியே உள்ளது; எனவே சுருக்கம் அனுப்பமாட்டேன். இணையதளத்தில் பயணத்தைத் திட்டமிடலாம்.';

export const renderExpiredLocation = (lang: Language): string =>
  lang === 'en'
    ? 'That location session expired after 5 minutes without an update. Send /nearby to share a fresh one-time location.'
    : 'புதுப்பிப்பு இல்லாமல் 5 நிமிடங்களுக்குப் பிறகு அந்த இருப்பிட அமர்வு காலாவதியானது. புதிய ஒரு முறை இருப்பிடத்தைப் பகிர /nearby அனுப்பவும்.';

export const renderNoPlaces = (lang: Language): string =>
  lang === 'en'
    ? 'No verified place matched inside your radius right now. Try /radius 25, or open the map to plan a wider trip.'
    : 'இப்போது உங்கள் ஆரத்திற்குள் சரிபார்க்கப்பட்ட இடம் எதுவும் பொருந்தவில்லை. /radius 25 முயற்சிக்கவும் அல்லது வரைபடத்தில் பரந்த பயணத்தைத் திட்டமிடவும்.';

export const renderSettings = (
  settings: {
    radiusM: number;
    notificationsEnabled: boolean;
    digestMode: boolean;
    quietStart: string | null;
    quietEnd: string | null;
    pausedUntil: string | null;
    language: Language;
    linked: boolean;
  },
  lang: Language,
): string => {
  const on = lang === 'en' ? 'on' : 'இயக்கம்';
  const off = lang === 'en' ? 'off' : 'நிறுத்தம்';
  const lines =
    lang === 'en'
      ? [
          '<b>Your settings</b>',
          `Telegram: ${settings.linked ? 'linked' : 'not linked'}`,
          `Alerts: ${settings.notificationsEnabled ? on : off}`,
          `Digest: ${settings.digestMode ? 'one message, up to 3 places' : 'single alerts'}`,
          `Radius: ${settings.radiusM / 1000} km`,
          `Quiet hours: ${settings.quietStart ?? '—'}–${settings.quietEnd ?? '—'}`,
          `Paused until: ${settings.pausedUntil ?? '—'}`,
          `Language: ${settings.language}`,
        ]
      : [
          '<b>உங்கள் அமைப்புகள்</b>',
          `Telegram: ${settings.linked ? 'இணைக்கப்பட்டது' : 'இணைக்கப்படவில்லை'}`,
          `அறிவிப்புகள்: ${settings.notificationsEnabled ? on : off}`,
          `சுருக்கம்: ${settings.digestMode ? 'ஒரு செய்தி, 3 இடங்கள் வரை' : 'தனி அறிவிப்புகள்'}`,
          `ஆரம்: ${settings.radiusM / 1000} கி.மீ`,
          `அமைதி நேரம்: ${settings.quietStart ?? '—'}–${settings.quietEnd ?? '—'}`,
          `இடைநிறுத்தம்: ${settings.pausedUntil ?? '—'}`,
          `மொழி: ${settings.language}`,
        ];
  return lines.join('\n');
};

export const renderUnlinked = (lang: Language): string =>
  lang === 'en'
    ? 'Alerts are off and this chat is unlinked. You can link again from Settings → Telegram on the website.'
    : 'அறிவிப்புகள் நிறுத்தப்பட்டு இந்த அரட்டை இணைப்பு நீக்கப்பட்டது. இணையதளத்தில் Settings → Telegram இலிருந்து மீண்டும் இணைக்கலாம்.';

export const localizedMessage = (message: Localized, lang: Language): string =>
  lang === 'en' ? message.en : message.ta;
