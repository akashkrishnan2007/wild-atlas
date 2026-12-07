import { describe, expect, it } from 'vitest';
import { fenceSocialItems, matchSocialItemToPlace, type SocialFencePlace } from './fence';

const SIRUVANI: SocialFencePlace = {
  id: 'siruvani',
  slug: 'siruvani',
  name: 'Siruvani Waterfalls',
  nameTa: 'சிறுவாணி அருவி',
  distanceM: 32_000,
};

const MONKEY_FALLS: SocialFencePlace = {
  id: 'monkey-falls',
  slug: 'monkey-falls',
  name: 'Monkey Falls',
  nameTa: 'குரங்கு அருவி',
  distanceM: 55_000,
};

const PLACES = [SIRUVANI, MONKEY_FALLS];

describe('social place matching', () => {
  it('links a post that names the full place', () => {
    const match = matchSocialItemToPlace(
      {
        url: 'https://youtube.com/watch?v=abc',
        title: 'Siruvani Waterfalls — gate timings and the last jeep',
      },
      PLACES,
    );
    expect(match?.placeSlug).toBe('siruvani');
    expect(match?.matchedBy).toBe('NAME');
  });

  it('links a Tamil-name post', () => {
    const match = matchSocialItemToPlace(
      {
        url: 'https://instagram.com/p/xyz',
        caption: 'சிறுவாணி அருவி அழகு',
      },
      PLACES,
    );
    expect(match?.placeSlug).toBe('siruvani');
  });

  it('links a hashtag-only post', () => {
    const match = matchSocialItemToPlace(
      {
        url: 'https://instagram.com/p/tag',
        title: 'Morning light',
        hashtags: ['#Siruvani', '#WesternGhats'],
      },
      PLACES,
    );
    expect(match?.placeSlug).toBe('siruvani');
    expect(match?.matchedBy).toBe('HASHTAG');
  });

  it('links a location tag even when the caption is generic', () => {
    const match = matchSocialItemToPlace(
      {
        url: 'https://facebook.com/post/1',
        title: 'Weekend ride',
        mentionedLocations: ['Siruvani'],
      },
      PLACES,
    );
    expect(match?.placeSlug).toBe('siruvani');
    expect(match?.matchedBy).toBe('LOCATION_TAG');
  });

  it('does not cross-link a post to a different waterfall', () => {
    const match = matchSocialItemToPlace(
      {
        url: 'https://youtube.com/watch?v=monkey',
        title: 'Monkey Falls after the rain',
      },
      PLACES,
    );
    expect(match?.placeSlug).toBe('monkey-falls');
  });

  it('rejects category-only and region-only text', () => {
    expect(
      matchSocialItemToPlace(
        {
          url: 'https://youtube.com/watch?v=colorado',
          title: 'Top 10 waterfalls in Colorado',
          caption: 'Best waterfalls near Denver',
        },
        PLACES,
      ),
    ).toBeNull();

    expect(
      matchSocialItemToPlace(
        {
          url: 'https://youtube.com/watch?v=generic',
          title: 'Waterfalls near Coimbatore',
          caption: 'Tamil Nadu tourism',
        },
        PLACES,
      ),
    ).toBeNull();
  });

  it('rejects posts with no URL, since they cannot be opened', () => {
    expect(
      matchSocialItemToPlace({ url: '', title: 'Siruvani Waterfalls' }, PLACES),
    ).toBeNull();
  });
});

describe('radius fence', () => {
  it('keeps an in-radius post and attaches the place id', () => {
    const result = fenceSocialItems(
      [
        {
          url: 'https://youtube.com/watch?v=abc',
          title: 'Siruvani Waterfalls gate timings',
        },
      ],
      PLACES,
      { radiusM: 60_000 },
    );
    expect(result.kept).toHaveLength(1);
    expect(result.kept[0].placeId).toBe('siruvani');
    expect(result.kept[0].placeSlug).toBe('siruvani');
    expect(result.dropped).toEqual({ noPlace: 0, outsideRadius: 0, duplicate: 0 });
  });

  it('drops a post linked to a place outside the radius', () => {
    const result = fenceSocialItems(
      [
        {
          url: 'https://facebook.com/post/monkey',
          title: 'Monkey Falls rope trail',
        },
      ],
      PLACES,
      { radiusM: 25_000 },
    );
    expect(result.kept).toHaveLength(0);
    expect(result.dropped.outsideRadius).toBe(1);
  });

  it('drops posts with no matching place instead of showing them unfiled', () => {
    const result = fenceSocialItems(
      [
        {
          url: 'https://youtube.com/watch?v=colorado',
          title: 'Colorado waterfalls road trip',
        },
        {
          url: 'https://youtube.com/watch?v=siruvani',
          title: 'Siruvani Waterfalls',
        },
      ],
      PLACES,
      { radiusM: 60_000 },
    );
    expect(result.kept).toHaveLength(1);
    expect(result.kept[0].url).toBe('https://youtube.com/watch?v=siruvani');
    expect(result.dropped.noPlace).toBe(1);
  });

  it('drops duplicate URLs but keeps the strongest match', () => {
    const result = fenceSocialItems(
      [
        {
          url: 'https://youtube.com/watch?v=dup',
          title: 'Siruvani weekend',
        },
        {
          url: 'https://youtube.com/watch?v=dup',
          title: 'Siruvani Waterfalls — full access guide',
        },
      ],
      PLACES,
      { radiusM: 60_000 },
    );
    expect(result.kept).toHaveLength(1);
    expect(result.kept[0].placeSlug).toBe('siruvani');
    expect(result.kept[0].matchScore).toBeGreaterThan(100);
    expect(result.dropped.duplicate).toBe(1);
  });

  it('does not enforce distance when no radius is supplied', () => {
    const result = fenceSocialItems(
      [{ url: 'https://facebook.com/post/monkey', title: 'Monkey Falls' }],
      PLACES,
    );
    expect(result.kept).toHaveLength(1);
  });
});
