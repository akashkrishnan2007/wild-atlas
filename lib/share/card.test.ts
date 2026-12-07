import { describe, expect, it } from 'vitest';
import {
  buildBilingualCaption,
  buildDeepLink,
  buildShareCaption,
  buildShareCardModel,
  buildShareHashtags,
  shareCardFileName,
  type ShareCardInput,
} from './card';

const INPUT: ShareCardInput = {
  slug: 'siruvani',
  name: { en: 'Siruvani Waterfalls', ta: 'சிறுவாணி அருவி' },
  summary: {
    en: 'A forest waterfall fed by the Siruvani river.',
    ta: 'சிறுவாணி ஆற்றால் வளரும் காட்டு அருவி.',
  },
  facets: ['NATURE', 'WATER'],
  accessStatus: 'PERMIT',
  accessWindow: {
    opens: '06:00',
    closes: '17:00',
    permitRequired: true,
    nightDrivingBanned: true,
  },
  lastMile: { surface: 'JEEP', km: 4.2, minutes: 25 },
  distanceLabel: {
    en: 'Coimbatore · 32 km · 55 min',
    ta: 'கோயம்புத்தூர் · 32 கி.மீ · 55 நிமிடம்',
  },
  verifiedDate: '2026-11-20T00:00:00.000Z',
  siteUrl: 'https://wildatlas.app',
};

describe('share links and hashtags', () => {
  it('builds a deep link without double slashes', () => {
    expect(buildDeepLink('https://wildatlas.app/', 'siruvani')).toBe(
      'https://wildatlas.app/place/siruvani',
    );
    expect(buildDeepLink('https://wildatlas.app', 'a b')).toBe(
      'https://wildatlas.app/place/a%20b',
    );
  });

  it('builds six hashtags with the slug and facets', () => {
    const tags = buildShareHashtags(INPUT);
    expect(tags[0]).toBe('#WildAtlas');
    expect(tags).toContain('#Siruvani');
    expect(tags).toContain('#Coimbatore');
    expect(tags).toContain('#WesternGhats');
    expect(tags).toContain('#Waterfalls');
    expect(tags.length).toBeLessThanOrEqual(6);
  });
});

describe('captions', () => {
  it('includes the published gate window, deep link and honesty line', () => {
    const caption = buildShareCaption(
      INPUT,
      'en',
      buildDeepLink(INPUT.siteUrl, INPUT.slug),
      buildShareHashtags(INPUT),
    );
    expect(caption).toContain('Gate 06:00–17:00');
    expect(caption).toContain('permit at the checkpost');
    expect(caption.toLowerCase()).toContain('desk-reviewed');
    expect(caption).toContain('https://wildatlas.app/place/siruvani');
    expect(caption).toContain('#WildAtlas');
    expect(caption).not.toContain('independently verified');
  });

  it('produces a Tamil caption and an English caption', () => {
    const captions = buildBilingualCaption(INPUT, INPUT.siteUrl);
    expect(captions.en).toContain('Siruvani Waterfalls');
    expect(captions.ta).toContain('சிறுவாணி அருவி');
    expect(captions.ta).toContain('மேசை மதிப்பாய்வு');
    expect(captions.deepLink).toBe('https://wildatlas.app/place/siruvani');
  });
});

describe('share card model', () => {
  it('uses the requested language for the title and keeps the alternate', () => {
    const model = buildShareCardModel(INPUT, 'en');
    expect(model.title).toBe('Siruvani Waterfalls');
    expect(model.titleAlt).toBe('சிறுவாணி அருவி');
    expect(model.width).toBe(1080);
    expect(model.height).toBe(1350);
  });

  it('prints the published window, not a live countdown', () => {
    const model = buildShareCardModel(INPUT, 'en');
    expect(model.accessLine).toContain('Gate 06:00–17:00');
    expect(model.accessLine).not.toMatch(/closes in|opens in/);
  });

  it('does not claim independent verification', () => {
    const model = buildShareCardModel(INPUT, 'en');
    expect(model.statusLine).toContain('Desk-reviewed');
    expect(model.statusLine).not.toContain('Verified');
    expect(model.caption).not.toContain('independently verified');
  });

  it('uses the current host in the footer', () => {
    const model = buildShareCardModel({ ...INPUT, siteUrl: 'http://localhost:3000' }, 'ta');
    expect(model.footerLine).toBe('localhost:3000/place/siruvani');
    expect(model.footerLine).not.toContain('wildatlas.app');
  });

  it('names the download file with the language', () => {
    expect(shareCardFileName('siruvani', 'ta')).toBe('wild-atlas-siruvani-ta.png');
  });
});
