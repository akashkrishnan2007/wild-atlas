import type { PostHog } from 'posthog-js';
import { publicEnv } from './env.public';

export type AnalyticsChoice = 'granted' | 'denied';

export type AnalyticsConsentRecord = {
  choice: AnalyticsChoice;
  at: string;
  version: 1;
};

export const ANALYTICS_CONSENT_STORAGE_KEY = 'wild-atlas:analytics-consent:v1';
const CONSENT_VERSION = 1;

let client: PostHog | null = null;
let initPromise: Promise<void> | null = null;

export type AnalyticsEventLike = {
  event: string;
  properties: Record<string, unknown>;
};

const REQUIRED_INGEST_PROPERTIES = ['token', 'distinct_id', '$cookieless_mode'] as const;

/**
 * Strips every automatically collected property before an event leaves the
 * browser. Only the route path, the properties PostHog needs to ingest the
 * event, and the explicit "no person profile" flag survive; any query string
 * or hash is removed even if a caller passes a full URL.
 */
export const sanitizeAnalyticsEvent = (
  event: AnalyticsEventLike,
): Record<string, unknown> | null => {
  if (event.event !== '$pageview') return null;
  const raw = event.properties.path;
  if (typeof raw !== 'string' || !raw.startsWith('/')) return null;
  const path = raw.split(/[?#]/)[0];
  if (!path) return null;

  // `$process_person_profile: false` is what stops PostHog from creating a
  // person record for the anonymous distinct_id on the ingestion side.
  const properties: Record<string, unknown> = { path, $process_person_profile: false };
  for (const key of REQUIRED_INGEST_PROPERTIES) {
    if (key in event.properties) properties[key] = event.properties[key];
  }
  return properties;
};

const browserStorage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

export const analyticsConfigured = (): boolean => Boolean(publicEnv.posthogKey);

export const readAnalyticsConsent = (): AnalyticsConsentRecord | null => {
  const raw = browserStorage()?.getItem(ANALYTICS_CONSENT_STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<AnalyticsConsentRecord>;
    if (
      parsed.version !== CONSENT_VERSION ||
      (parsed.choice !== 'granted' && parsed.choice !== 'denied') ||
      typeof parsed.at !== 'string'
    ) {
      return null;
    }
    return parsed as AnalyticsConsentRecord;
  } catch {
    return null;
  }
};

export const writeAnalyticsConsent = (choice: AnalyticsChoice): AnalyticsConsentRecord => {
  const record: AnalyticsConsentRecord = {
    choice,
    at: new Date().toISOString(),
    version: CONSENT_VERSION,
  };

  try {
    browserStorage()?.setItem(ANALYTICS_CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Storage can be unavailable in private mode. The banner will simply
    // reappear; analytics still never loads without a granted record.
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('wild-atlas:analytics-consent'));
  }

  return record;
};

/**
 * Consent-gated PostHog initialisation. No script, request or cookie is created
 * until a stored `granted` record exists.
 */
export const initAnalytics = async (): Promise<void> => {
  if (!analyticsConfigured() || readAnalyticsConsent()?.choice !== 'granted') return;
  if (client) return;

  if (!initPromise) {
    initPromise = import('posthog-js')
      .then(({ default: posthog }) => {
        posthog.init(publicEnv.posthogKey, {
          api_host: publicEnv.posthogHost,
          capture_pageview: false,
          capture_pageleave: false,
          autocapture: false,
          disable_session_recording: true,
          disable_surveys: true,
          advanced_disable_flags: true,
          person_profiles: 'never',
          persistence: 'localStorage',
          mask_all_text: true,
          mask_all_element_attributes: true,
          property_denylist: [
            '$current_url',
            '$pathname',
            '$host',
            '$referrer',
            '$raw_user_agent',
            '$initial_current_url',
            '$initial_referrer',
          ],
          before_send: (event) => {
            const properties = sanitizeAnalyticsEvent(event);
            if (!properties) return null;
            return {
              event: event.event,
              uuid: event.uuid,
              properties,
              timestamp: event.timestamp,
            };
          },
        });
        client = posthog;
      })
      .catch(() => {
        initPromise = null;
      });
  }

  await initPromise;
};

export const trackAnalytics = async (
  event: string,
  properties: Record<string, string | number | boolean> = {},
): Promise<void> => {
  if (readAnalyticsConsent()?.choice !== 'granted') return;
  await initAnalytics();
  client?.capture(event, properties);
};

/**
 * Only the route path is sent. Search text, query strings and coordinates are
 * deliberately excluded from page-view analytics.
 */
export const trackPageView = (pathname: string): void => {
  void trackAnalytics('$pageview', { path: pathname });
};

export const disableAnalytics = (): void => {
  try {
    client?.opt_out_capturing();
    client?.reset();
  } catch {
    // A failed opt-out must not throw in the consent control.
  }
  client = null;
  initPromise = null;
};
