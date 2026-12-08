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
    ).toEqual({ path: '/place/siruvani-falls' });
  });

  it('keeps the ingestion properties PostHog requires', () => {
    expect(
      sanitizeAnalyticsEvent({
        event: '$pageview',
        properties: {
          path: '/map',
          token: 'phc_test',
          distinct_id: 'anonymous-1',
          $cookieless_mode: false,
          $session_id: 'session-1',
          $device_id: 'device-1',
          $referrer: 'https://example.com/',
        },
      }),
    ).toEqual({
      path: '/map',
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
    ).toEqual({ path: '/search' });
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
