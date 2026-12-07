import { describe, expect, it } from 'vitest';
import type { SearchCatalog } from './intent';
import { parseIntent } from './intent';
import { isTourismQuery } from './tourism';

const catalog: SearchCatalog = {
  places: [
    {
      slug: 'siruvani-falls',
      nameEn: 'Siruvani Falls',
      nameTa: 'சிறுவாணி அருவி',
      variants: ['Siruvani Waterfalls'],
    },
    {
      slug: 'valparai',
      nameEn: 'Valparai',
      nameTa: 'வால்பாறை',
      variants: [],
    },
  ],
  towns: [
    {
      slug: 'coimbatore',
      nameEn: 'Coimbatore',
      nameTa: 'கோயம்புத்தூர்',
    },
  ],
};

describe('parseIntent', () => {
  it('turns a generic category query into a facet, not a geocoding target', () => {
    const intent = parseIntent('waterfalls near Coimbatore', catalog);
    expect(intent.townHint).toBe('coimbatore');
    expect(intent.facets).toContain('WATER');
    expect(intent.placeHint).toBeNull();
    expect(intent.freeText).toBe('');
  });

  it('recognises a known dossier name before treating it as free text', () => {
    const intent = parseIntent('Siruvani Falls', catalog);
    expect(intent.placeHint).toBe('siruvani-falls');
    expect(intent.freeText).toBe('');
  });

  it('keeps an unknown specific destination as free text for the region guard', () => {
    const intent = parseIntent('Munnar tea gardens', catalog);
    expect(intent.placeHint).toBeNull();
    expect(intent.freeText.length).toBeGreaterThan(0);
  });

  it('extracts sacred facets from temple searches', () => {
    const intent = parseIntent('temples in Coimbatore', catalog);
    expect(intent.facets).toContain('SACRED');
    expect(intent.townHint).toBe('coimbatore');
  });
});

describe('isTourismQuery', () => {
  it('allows access-intelligence searches', () => {
    expect(isTourismQuery('waterfalls near Coimbatore').allowed).toBe(true);
    expect(isTourismQuery('Topslip safari permit').allowed).toBe(true);
  });

  it('blocks commercial and civic queries before any geocoding happens', () => {
    expect(isTourismQuery('hospital in Coimbatore').allowed).toBe(false);
    expect(isTourismQuery('grocery shop near Gandhipuram').allowed).toBe(false);
  });

  it('allows a mixed query when a tourism term is present', () => {
    expect(isTourismQuery('temple near the hospital').allowed).toBe(true);
  });
});
