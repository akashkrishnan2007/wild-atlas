import { describe, expect, it } from 'vitest';
import { sanitizeAnalyticsEvent } from './analytics';

describe('analytics event sanitizer', () => {
  it('keeps only the route path', () => {
    expect(
      sanitizeAnalyticsEvent({
        event: '$pageview',
        properties: {
          path: '/place/siruvani-falls',
          $current_url: 'https://wildatlas.app/place/siruvani-falls',
          $timezone: 'Asia/Calcutta',
        },
      }),
    ).toEqual({ path: '/place/siruvani-falls', $process_person_profile: false });
  });

  it('keeps the ingestion properties PostHog requires and forces no person profile', () => {
    expect(
      sanitizeAnalyticsEvent({
        event: '$pageview',
        properties: {
          path: '/map',
          token: 'phc_test',
          distinct_id: 'anonymous-1',
          $cookieless_mode: false,
          $process_person_profile: true,
          $session_id: 'session-1',
          $device_id: 'device-1',
          $referrer: 'https://example.com/',
        },
      }),
    ).toEqual({
      path: '/map',
      $process_person_profile: false,
      token: 'phc_test',
      distinct_id: 'anonymous-1',
      $cookieless_mode: false,
    });
  });

  it('strips query strings and hashes', () => {
    expect(
      sanitizeAnalyticsEvent({
        event: '$pageview',
        properties: { path: '/search?q=siruvani&lat=10.66#results' },
      }),
    ).toEqual({ path: '/search', $process_person_profile: false });
  });

  it('drops events other than page views', () => {
    expect(
      sanitizeAnalyticsEvent({
        event: 'correction_submitted',
        properties: { path: '/place/valparai' },
      }),
    ).toBeNull();
  });

  it('drops missing or non-absolute paths', () => {
    expect(sanitizeAnalyticsEvent({ event: '$pageview', properties: {} })).toBeNull();
    expect(
      sanitizeAnalyticsEvent({
        event: '$pageview',
        properties: { path: 'https://wildatlas.app/place/valparai' },
      }),
    ).toBeNull();
  });
});
