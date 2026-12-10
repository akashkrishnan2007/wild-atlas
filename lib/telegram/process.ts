import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { isLinkCode, parseCommand, parseRadiusKm, RADIUS_CHOICES_KM } from './commands';
import { sendMessage, answerCallbackQuery } from './api';
import { confirmLinkCode, bindPendingLink, getChatConnection, unlinkDevice } from './link';
import { evaluateAndSendTelegramDigest } from './notify';
import {
  renderAskCode,
  renderBadCode,
  renderHelp,
  renderLanguageSelect,
  renderLinked,
  renderLinkExpired,
  renderMainMenu,
  renderNearbyPrompt,
  renderNoPlaces,
  renderPlanningMode,
  renderRadiusNoPlaces,
  renderSettings,
  renderSettingsMenu,
  renderUnlinked,
  renderWelcome,
  renderWelcomeBack,
} from './templates';
import type { Language } from '@/lib/taxonomy';
import { decodeGeohash } from '@/lib/geo';
import { getPlaceIdBySlug, insertSuppressedPlace } from '@/db/queries/telegram';
import {
  ensurePreference,
  getPreferenceForTelegram,
  getPreferences,
  type PreferenceRow,
  updatePreferences,
} from '@/db/queries/preferences';
import { stopLocationSession, touchLocationSession } from '@/db/queries/location';
import { insertTelegramCorrection } from '@/db/queries/corrections';
import type { TelegramUpdate } from './update';
import { chatIdOf, isPrivateChat } from './update';

const send = async (
  chatId: string,
  text: string,
  keyboard?: Parameters<typeof sendMessage>[0]['replyMarkup'],
): Promise<void> => {
  await sendMessage({ chatId, text, replyMarkup: keyboard });
};

const languageOf = (preference: { language: Language } | null): Language =>
  preference?.language ?? 'ta';

const LAST_SEARCH_TTL_MS = 24 * 60 * 60 * 1000;

/** Uses the saved last search point; ignored after 24 hours. */
const lastSearchCenter = (
  preference: PreferenceRow | null,
): { lat: number; lon: number } | null => {
  if (!preference?.last_search_geohash5 || !preference.last_search_at) return null;
  const searchedAt = new Date(preference.last_search_at).getTime();
  if (!Number.isFinite(searchedAt) || Date.now() - searchedAt > LAST_SEARCH_TTL_MS) {
    return null;
  }
  return decodeGeohash(preference.last_search_geohash5);
};

export const processTelegramUpdate = async (update: TelegramUpdate): Promise<void> => {
  if (!isPrivateChat(update)) {
    await markProcessed(update.update_id);
    return;
  }

  const chatId = chatIdOf(update);
  if (!chatId) {
    await markProcessed(update.update_id);
    return;
  }

  if (update.callback_query) {
    await handleCallback(chatId, update.callback_query.id, update.callback_query.data ?? '');
    await markProcessed(update.update_id);
    return;
  }

  const isEdited = Boolean(update.edited_message && !update.message);
  const message = update.message ?? update.edited_message;
  if (!message) {
    await markProcessed(update.update_id);
    return;
  }

  if (message.location) {
    await handleLocation(
      chatId,
      message.location.latitude,
      message.location.longitude,
      message.location.live_period,
      isEdited,
    );
    await markProcessed(update.update_id);
    return;
  }

  const text = message.text?.trim() ?? '';
  if (!text) {
    await markProcessed(update.update_id);
    return;
  }

  const command = parseCommand(text);

  if (command?.name === 'start') {
    await handleStart(chatId, command.args[0]);
    await markProcessed(update.update_id);
    return;
  }

  if (isLinkCode(text)) {
    await handleCode(chatId, text);
    await markProcessed(update.update_id);
    return;
  }

  if (!command) {
    const connection = await getChatConnection(chatId);
    const preference = connection
      ? await getPreferenceForTelegram(connection.deviceId)
      : null;
    await send(
      chatId,
      connection ? renderHelp(languageOf(preference)) : renderWelcome('ta'),
    );
    await markProcessed(update.update_id);
    return;
  }

  const connection = await getChatConnection(chatId);
  const preference = connection
    ? await getPreferenceForTelegram(connection.deviceId)
    : null;
  const lang = languageOf(preference);

  switch (command.name) {
    case 'help':
      await send(chatId, renderHelp(lang));
      break;
    case 'nearby': {
      if (!connection) {
        await send(chatId, renderWelcome(lang));
        break;
      }
      const prompt = renderNearbyPrompt(lang);
      await send(chatId, prompt.text, prompt.keyboard);
      break;
    }
    case 'radius': {
      if (!connection) {
        await send(chatId, renderWelcome(lang));
        break;
      }
      const radius = parseRadiusKm(command.args[0]);
      if (!radius) {
        await send(chatId, renderHelp(lang));
        break;
      }
      await ensurePreference(connection.deviceId, lang);
      const updated = await updatePreferences(connection.deviceId, { radiusM: radius });
      if (updated.status !== 'ok') break;

      // Re-run the last shared location at the new radius instead of sending
      // only a settings confirmation. The cell is coarse (~5 km) and short-lived.
      const preference = await getPreferenceForTelegram(connection.deviceId);
      const lastSearch = lastSearchCenter(preference);
      if (lastSearch) {
        const result = await evaluateAndSendTelegramDigest({
          deviceId: connection.deviceId,
          chatId,
          lat: lastSearch.lat,
          lon: lastSearch.lon,
          source: 'TELEGRAM',
          explicitNearby: true,
          trigger: 'SEARCH',
          radiusM: radius,
        });
        if (result.sent) break;
        if (result.reason === 'NO_PLACES' || result.reason === 'OUTSIDE_RADIUS') {
          await send(chatId, renderRadiusNoPlaces(radius, lang));
          break;
        }
      }

      await send(
        chatId,
        renderSettings(
          {
            radiusM: updated.preferences.radiusM,
            notificationsEnabled: updated.preferences.notificationsEnabled,
            digestMode: updated.preferences.digestMode,
            quietStart: updated.preferences.quietStart,
            quietEnd: updated.preferences.quietEnd,
            pausedUntil: updated.preferences.pausedUntil,
            language: updated.preferences.language,
            linked: updated.preferences.telegram.linked,
          },
          lang,
        ),
      );
      if (!lastSearch) {
        await send(
          chatId,
          lang === 'en'
            ? 'Share a one-time location with /nearby and I will send nearby places at this radius.'
            : 'ஒரு முறை இருப்பிடத்தை /nearby மூலம் பகிருங்கள்; இந்த ஆரத்திற்குள் உள்ள இடங்களை அனுப்புவேன்.',
        );
      }
      break;
    }
    case 'pause': {
      if (!connection) {
        await send(chatId, renderWelcome(lang));
        break;
      }
      await ensurePreference(connection.deviceId, lang);
      const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await updatePreferences(connection.deviceId, { pausedUntil: until });
      await send(chatId, lang === 'en' ? 'Alerts paused for 24 hours.' : 'அறிவிப்புகள் 24 மணி நேரம் இடைநிறுத்தப்பட்டுள்ளன.');
      break;
    }
    case 'resume': {
      if (!connection) {
        await send(chatId, renderWelcome(lang));
        break;
      }
      await updatePreferences(connection.deviceId, { pausedUntil: null });
      await send(chatId, lang === 'en' ? 'Alerts resumed.' : 'அறிவிப்புகள் மீண்டும் தொடங்கப்பட்டன.');
      break;
    }
    case 'settings': {
      if (!connection) {
        await send(chatId, renderWelcome(lang));
        break;
      }
      await ensurePreference(connection.deviceId, lang);
      const preferences = await getPreferences(connection.deviceId);
      await send(
        chatId,
        renderSettings(
          {
            radiusM: preferences.radiusM,
            notificationsEnabled: preferences.notificationsEnabled,
            digestMode: preferences.digestMode,
            quietStart: preferences.quietStart,
            quietEnd: preferences.quietEnd,
            pausedUntil: preferences.pausedUntil,
            language: preferences.language,
            linked: preferences.telegram.linked,
          },
          lang,
        ),
      );
      break;
    }
    case 'stop': {
      if (connection) {
        await stopLocationSession(connection.deviceId);
        await unlinkDevice(connection.deviceId);
      }
      await send(chatId, renderUnlinked(lang));
      break;
    }
    default:
      await send(chatId, renderHelp(lang));
  }

  await markProcessed(update.update_id);
};

const handleStart = async (chatId: string, token: string | undefined): Promise<void> => {
  // --- Token path: user arrived via deep link from the website ---
  if (token) {
    const pending = await bindPendingLink(chatId, token);
    if (!pending) {
      await send(chatId, renderLinkExpired('ta'));
      return;
    }
    // Read the language already stored on the device by the website.
    // ensurePreference was called by createLinkToken → ensureDeviceRow, so
    // the preference row exists. We never overwrite it here.
    const preference = await getPreferenceForTelegram(pending.deviceId);
    await send(chatId, renderAskCode(languageOf(preference)));
    return;
  }

  // --- No-token path ---
  const connection = await getChatConnection(chatId);

  if (connection) {
    // Returning linked user: show welcome-back + main menu in their saved language.
    const preference = await getPreferenceForTelegram(connection.deviceId);
    const lang = languageOf(preference);
    const isPaused =
      Boolean(preference?.paused_until) &&
      Date.parse(String(preference?.paused_until ?? '')) > Date.now();
    const wb = renderWelcomeBack(lang, isPaused);
    await send(chatId, wb.text, wb.keyboard);
    return;
  }

  // Completely unlinked user: show the language picker.
  // The selection cannot be persisted (no device_id exists yet).
  // It is used only for the immediate response in handleCallback.
  const ls = renderLanguageSelect();
  await send(chatId, ls.text, ls.keyboard);
};

const handleCode = async (chatId: string, code: string): Promise<void> => {
  const result = await confirmLinkCode(chatId, code);
  if (result.status === 'linked') {
    const preference = await getPreferenceForTelegram(result.deviceId);
    await send(chatId, renderLinked(languageOf(preference)));
    return;
  }
  if (result.status === 'bad_code') {
    await send(chatId, renderBadCode('ta', result.attemptsLeft));
    return;
  }
  await send(chatId, renderLinkExpired('ta'));
};

const handleCallback = async (chatId: string, callbackId: string, data: string): Promise<void> => {
  const parts = data.split(':');
  const prefix = parts[0] ?? '';
  const action = parts[1] ?? '';
  const extra = parts[2] ?? '';

  // ------------------------------------------------------------------
  // lang:en / lang:ta  — language selection from the onboarding picker
  // ------------------------------------------------------------------
  if (prefix === 'lang') {
    const chosen: Language = action === 'en' ? 'en' : 'ta';
    const connection = await getChatConnection(chatId);

    if (connection) {
      // Linked user: persist the selection against their device.
      await updatePreferences(connection.deviceId, { language: chosen });
      await answerCallbackQuery(
        callbackId,
        chosen === 'en' ? 'Language set to English.' : 'மொழி தமிழாக அமைக்கப்பட்டது.',
      );
      const updatedPref = await getPreferenceForTelegram(connection.deviceId);
      const isPaused =
        Boolean(updatedPref?.paused_until) &&
        Date.parse(String(updatedPref?.paused_until ?? '')) > Date.now();
      const menu = renderMainMenu(chosen, isPaused);
      await send(chatId, menu.text, menu.keyboard);
    } else {
      // Unlinked user: cannot persist. Use chosen language for this response only.
      await answerCallbackQuery(
        callbackId,
        chosen === 'en' ? 'Language set to English.' : 'மொழி தமிழாக அமைக்கப்பட்டது.',
      );
      await send(chatId, renderWelcome(chosen));
    }
    return;
  }

  // ------------------------------------------------------------------
  // menu:*  — main menu navigation
  // ------------------------------------------------------------------
  if (prefix === 'menu') {
    const connection = await getChatConnection(chatId);
    const preference = connection ? await getPreferenceForTelegram(connection.deviceId) : null;
    const lang = languageOf(preference);
    const isPaused =
      Boolean(preference?.paused_until) &&
      Date.parse(String(preference?.paused_until ?? '')) > Date.now();

    switch (action) {
      case 'nearby': {
        await answerCallbackQuery(callbackId);
        if (!connection) {
          await send(chatId, renderWelcome(lang));
          return;
        }
        const prompt = renderNearbyPrompt(lang);
        await send(chatId, prompt.text, prompt.keyboard);
        return;
      }
      case 'settings': {
        await answerCallbackQuery(callbackId);
        if (!connection) {
          await send(chatId, renderWelcome(lang));
          return;
        }
        await ensurePreference(connection.deviceId, lang);
        const prefs = await getPreferences(connection.deviceId);
        const sm = renderSettingsMenu(
          {
            radiusM: prefs.radiusM,
            notificationsEnabled: prefs.notificationsEnabled,
            digestMode: prefs.digestMode,
            quietStart: prefs.quietStart,
            quietEnd: prefs.quietEnd,
            pausedUntil: prefs.pausedUntil,
            language: prefs.language,
            linked: prefs.telegram.linked,
          },
          lang,
        );
        await send(chatId, sm.text, sm.keyboard);
        return;
      }
      case 'lang': {
        await answerCallbackQuery(callbackId);
        const ls = renderLanguageSelect();
        await send(chatId, ls.text, ls.keyboard);
        return;
      }
      case 'pause': {
        await answerCallbackQuery(callbackId);
        if (!connection) {
          await send(chatId, renderWelcome(lang));
          return;
        }
        await ensurePreference(connection.deviceId, lang);
        const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        await updatePreferences(connection.deviceId, { pausedUntil: until });
        await send(
          chatId,
          lang === 'en'
            ? 'Alerts paused for 24 hours.'
            : 'அறிவிப்புகள் 24 மணி நேரம் இடைநிறுத்தப்பட்டுள்ளன.',
        );
        return;
      }
      case 'resume': {
        await answerCallbackQuery(callbackId);
        if (!connection) {
          await send(chatId, renderWelcome(lang));
          return;
        }
        await updatePreferences(connection.deviceId, { pausedUntil: null });
        await send(
          chatId,
          lang === 'en' ? 'Alerts resumed.' : 'அறிவிப்புகள் மீண்டும் தொடங்கப்பட்டன.',
        );
        return;
      }
      case 'help': {
        await answerCallbackQuery(callbackId);
        await send(chatId, renderHelp(lang));
        return;
      }
      case 'main': {
        await answerCallbackQuery(callbackId);
        const mm = renderMainMenu(lang, isPaused);
        await send(chatId, mm.text, mm.keyboard);
        return;
      }
      default:
        await answerCallbackQuery(callbackId);
        return;
    }
  }

  // ------------------------------------------------------------------
  // set:*  — settings panel actions
  // ------------------------------------------------------------------
  if (prefix === 'set') {
    const connection = await getChatConnection(chatId);
    if (!connection) {
      await answerCallbackQuery(callbackId);
      return;
    }
    const preference = await getPreferenceForTelegram(connection.deviceId);
    const lang = languageOf(preference);

    if (action === 'radius') {
      // Validate: only 5, 10, 15, 25 are accepted.
      const km = Number(extra);
      if (!(RADIUS_CHOICES_KM as readonly number[]).includes(km)) {
        await answerCallbackQuery(
          callbackId,
          lang === 'en' ? 'Invalid radius.' : 'தவறான ஆரம்.',
        );
        return;
      }
      const radiusM = (km * 1000) as 5000 | 10000 | 15000 | 25000;
      const updated = await updatePreferences(connection.deviceId, { radiusM });
      if (updated.status !== 'ok') {
        await answerCallbackQuery(
          callbackId,
          lang === 'en' ? 'Could not update radius.' : 'ஆரம் மாற்ற முடியவில்லை.',
        );
        return;
      }
      await answerCallbackQuery(
        callbackId,
        lang === 'en' ? `Radius set to ${km} km.` : `ஆரம் ${km} கி.மீ ஆகியது.`,
      );
      const sm = renderSettingsMenu(
        {
          radiusM: updated.preferences.radiusM,
          notificationsEnabled: updated.preferences.notificationsEnabled,
          digestMode: updated.preferences.digestMode,
          quietStart: updated.preferences.quietStart,
          quietEnd: updated.preferences.quietEnd,
          pausedUntil: updated.preferences.pausedUntil,
          language: updated.preferences.language,
          linked: updated.preferences.telegram.linked,
        },
        lang,
      );
      await send(chatId, sm.text, sm.keyboard);
      return;
    }

    if (action === 'notif') {
      const enable = extra === 'on';
      const updated = await updatePreferences(connection.deviceId, {
        notificationsEnabled: enable,
      });
      if (updated.status === 'telegram_not_linked') {
        await answerCallbackQuery(
          callbackId,
          lang === 'en'
            ? 'Link your account first.'
            : 'முதலில் உங்கள் கணக்கை இணைக்கவும்.',
        );
        return;
      }
      await answerCallbackQuery(
        callbackId,
        enable
          ? lang === 'en' ? 'Alerts enabled.' : 'அறிவிப்புகள் இயக்கப்பட்டன.'
          : lang === 'en' ? 'Alerts disabled.' : 'அறிவிப்புகள் நிறுத்தப்பட்டன.',
      );
      if (updated.status === 'ok') {
        const sm = renderSettingsMenu(
          {
            radiusM: updated.preferences.radiusM,
            notificationsEnabled: updated.preferences.notificationsEnabled,
            digestMode: updated.preferences.digestMode,
            quietStart: updated.preferences.quietStart,
            quietEnd: updated.preferences.quietEnd,
            pausedUntil: updated.preferences.pausedUntil,
            language: updated.preferences.language,
            linked: updated.preferences.telegram.linked,
          },
          lang,
        );
        await send(chatId, sm.text, sm.keyboard);
      }
      return;
    }

    if (action === 'lang') {
      const chosen: Language = extra === 'en' ? 'en' : 'ta';
      const updated = await updatePreferences(connection.deviceId, { language: chosen });
      await answerCallbackQuery(
        callbackId,
        chosen === 'en' ? 'Language set to English.' : 'மொழி தமிழாக அமைக்கப்பட்டது.',
      );
      if (updated.status === 'ok') {
        const sm = renderSettingsMenu(
          {
            radiusM: updated.preferences.radiusM,
            notificationsEnabled: updated.preferences.notificationsEnabled,
            digestMode: updated.preferences.digestMode,
            quietStart: updated.preferences.quietStart,
            quietEnd: updated.preferences.quietEnd,
            pausedUntil: updated.preferences.pausedUntil,
            language: updated.preferences.language,
            linked: updated.preferences.telegram.linked,
          },
          chosen,
        );
        await send(chatId, sm.text, sm.keyboard);
      }
      return;
    }

    // Unknown set:* action
    await answerCallbackQuery(callbackId);
    return;
  }

  // ------------------------------------------------------------------
  // fb:*  — place feedback (existing logic, unchanged)
  // ------------------------------------------------------------------
  if (prefix === 'fb') {
    if (!action) {
      await answerCallbackQuery(callbackId);
      return;
    }
    const slug = extra;
    const labels: Record<string, { en: string; ta: string }> = {
      useful: { en: 'Thanks — noted.', ta: 'நன்றி — பதிவு செய்யப்பட்டது.' },
      notnow: { en: 'Noted. Fewer alerts from this place.', ta: 'பதிவு செய்யப்பட்டது. இந்த இடத்திலிருந்து குறைவான அறிவிப்புகள்.' },
      closed: { en: 'Thanks. We will check the access status.', ta: 'நன்றி. அணுகல் நிலையைச் சரிபார்ப்போம்.' },
      wrong: { en: 'Thanks. We will check the details.', ta: 'நன்றி. விவரங்களைச் சரிபார்ப்போம்.' },
    };
    const label = labels[action] ?? labels.useful;
    await answerCallbackQuery(callbackId, label.ta);

    if (!slug) return;
    const connection = await getChatConnection(chatId);
    if (!connection) return;
    const placeId = await getPlaceIdBySlug(slug);
    if (!placeId) return;

    if (action === 'notnow' || action === 'closed') {
      await insertSuppressedPlace(connection.deviceId, placeId);
    }
    if (action === 'closed') {
      await insertTelegramCorrection({
        placeId,
        deviceId: connection.deviceId,
        field: 'accessWindow',
        message: 'A Telegram user reported that this place was closed when they visited.',
      });
    }
    if (action === 'wrong') {
      await insertTelegramCorrection({
        placeId,
        deviceId: connection.deviceId,
        field: 'other',
        message: 'A Telegram user reported that the access information for this place was wrong.',
      });
    }
    return;
  }

  // Unknown prefix — always acknowledge.
  await answerCallbackQuery(callbackId);
};

const handleLocation = async (
  chatId: string,
  lat: number,
  lon: number,
  livePeriod: number | undefined,
  isEdited: boolean,
): Promise<void> => {
  const connection = await getChatConnection(chatId);
  if (!connection) {
    await send(chatId, renderWelcome('ta'));
    return;
  }

  const isLive = isEdited || (typeof livePeriod === 'number' && livePeriod > 0);
  if (isLive) {
    await touchLocationSession(
      connection.deviceId,
      'TELEGRAM_LIVE',
      typeof livePeriod === 'number' && livePeriod > 0 ? livePeriod : 1800,
    );
  }

  const explicitNearby = !isEdited;
  const trigger = isLive ? 'DIGEST' : 'SEARCH';
  const result = await evaluateAndSendTelegramDigest({
    deviceId: connection.deviceId,
    chatId,
    lat,
    lon,
    source: isLive ? 'TELEGRAM_LIVE' : 'TELEGRAM',
    explicitNearby,
    trigger,
  });

  if (result.sent || isEdited) return;

  const lang = result.language;
  if (result.reason === 'OUTSIDE_REGION') {
    await send(chatId, renderPlanningMode(lang));
    return;
  }
  if (result.reason === 'NO_PLACES' || result.reason === 'OUTSIDE_RADIUS') {
    await send(chatId, renderNoPlaces(lang));
    return;
  }
  if (result.reason === 'PAUSED') {
    await send(
      chatId,
      lang === 'en'
        ? 'Alerts are paused right now. Send /resume to turn them back on.'
        : 'அறிவிப்புகள் தற்போது இடைநிறுத்தப்பட்டுள்ளன. மீண்டும் இயக்க /resume அனுப்பவும்.',
    );
    return;
  }
  if (result.reason === 'QUIET_HOURS') {
    await send(
      chatId,
      lang === 'en'
        ? 'Quiet hours are active right now. Open Wild Atlas on the web or try again after quiet hours.'
        : 'அமைதி நேரம் தற்போது செயலில் உள்ளது. Wild Atlas இணையதளத்தில் அருகிலுள்ள இடங்களைப் பார்க்கலாம்.',
    );
    return;
  }
  if (result.reason === 'DAILY_LIMIT' || result.reason === 'COOLDOWN') {
    await send(
      chatId,
      lang === 'en'
        ? 'A recent alert was already sent to keep things calm. Open Wild Atlas on the web to browse nearby places right now.'
        : 'அறிவிப்புகளை மிதமாக வைத்திருக்க சமீபத்தில் ஒரு தகவல் அனுப்பப்பட்டது. உடனடியாகப் பார்க்க Wild Atlas இணையதளத்தைத் திறக்கவும்.',
    );
  }
};

const markProcessed = async (updateId: number): Promise<void> => {
  await db.execute(sql`
    UPDATE telegram_update
    SET processed_at = now()
    WHERE update_id = ${updateId}
  `);
};
