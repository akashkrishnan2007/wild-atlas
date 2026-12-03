import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { cached, TTL } from '@/lib/cache';
import { FACET_META, type Facet, type Language } from '@/lib/taxonomy';
import type { PlaceCard, Suggestion } from '@/lib/types';
import {
  FACET_SUGGESTIONS,
  normalize,
} from '@/lib/search/synonyms';
import type { SearchCatalog } from '@/lib/search/intent';
import {
  mapPlaceCard,
  placeCardSelect,
  type PlaceCardRow,
} from './places';
import { getTownCatalog } from './towns';
import { localized, stringArray, toRows } from './util';

export const getSearchCatalog = async (): Promise<SearchCatalog> =>
  cached('search:catalog', TTL.places, async () => {
    const [placeResult, towns] = await Promise.all([
      db.execute(sql`
        SELECT slug, name_en, name_ta, name_variants
        FROM public_place
        ORDER BY name_en ASC
        LIMIT 200
      `),
      getTownCatalog(),
    ]);

    return {
      places: toRows<{
        slug: string;
        name_en: string;
        name_ta: string;
        name_variants: string[] | null;
      }>(placeResult).map((place) => ({
        slug: place.slug,
        nameEn: place.name_en,
        nameTa: place.name_ta,
        variants: stringArray(place.name_variants),
      })),
      towns: towns.map((town) => ({
        slug: town.slug,
        nameEn: town.nameEn,
        nameTa: town.nameTa,
      })),
    };
  });

const textCondition = (q: string, placeHint: string | null): SQL => {
  const parts: SQL[] = [];
  if (q) {
    const like = `%${q}%`;
    parts.push(
      sql`p.name_en ILIKE ${like}`,
      sql`p.name_ta ILIKE ${like}`,
      sql`EXISTS (
        SELECT 1 FROM unnest(p.name_variants) AS variant
        WHERE variant ILIKE ${like}
      )`,
      sql`p.name_en % ${q}`,
      sql`p.name_ta % ${q}`,
      sql`to_tsvector(
        'simple',
        coalesce(p.name_en, '') || ' ' || coalesce(p.summary_en, '')
      ) @@ plainto_tsquery('simple', ${q})`,
      sql`to_tsvector(
        'simple',
        coalesce(p.name_ta, '') || ' ' || coalesce(p.summary_ta, '')
      ) @@ plainto_tsquery('simple', ${q})`,
    );
  }
  if (placeHint) parts.push(sql`p.slug = ${placeHint}`);
  if (parts.length === 0) return sql`TRUE`;
  return sql`(${sql.join(parts, sql` OR `)})`;
};

export type SearchQueryOptions = {
  q: string;
  facets: Facet[];
  town?: { id: string; slug: string } | null;
  withinMinutes?: number | null;
  placeHint?: string | null;
  limit?: number;
};

export const searchPlaceCards = async (opts: SearchQueryOptions): Promise<PlaceCard[]> => {
  const q = opts.q.trim();
  const hasText = q.length > 0;
  const facets = opts.facets;
  if (!hasText && facets.length === 0 && !opts.placeHint) return [];

  const conditions: SQL[] = [];
  if (hasText || opts.placeHint) {
    conditions.push(textCondition(hasText ? q : '', opts.placeHint ?? null));
  }
  if (facets.length > 0) {
    conditions.push(sql`p.facets && ${sql.param(facets)}::text[]`);
  }
  if (opts.town && opts.withinMinutes) {
    conditions.push(sql`pt.drive_minutes <= ${opts.withinMinutes}`);
  }

  const where = conditions.length
    ? sql`WHERE ${sql.join(conditions, sql` AND `)}`
    : sql``;

  const hint = opts.placeHint ?? '';
  const rank = hasText
    ? sql`
        GREATEST(similarity(p.name_en, ${q}), similarity(p.name_ta, ${q})) DESC,
        GREATEST(
          ts_rank(
            to_tsvector('simple', coalesce(p.name_en, '') || ' ' || coalesce(p.summary_en, '')),
            plainto_tsquery('simple', ${q})
          ),
          ts_rank(
            to_tsvector('simple', coalesce(p.name_ta, '') || ' ' || coalesce(p.summary_ta, '')),
            plainto_tsquery('simple', ${q})
          )
        ) DESC,
        p.last_verified_at DESC NULLS LAST,
        p.name_en ASC
      `
    : sql`p.last_verified_at DESC NULLS LAST, p.name_en ASC`;

  const result = await db.execute(sql`
    ${placeCardSelect({
      town: opts.town ?? null,
      withinMinutes: opts.withinMinutes ?? null,
      limit: opts.limit ?? 50,
    })}
    ${where}
    ORDER BY
      CASE WHEN p.slug = ${hint} THEN 0 ELSE 1 END,
      ${rank}
    LIMIT ${Math.min(50, Math.max(1, opts.limit ?? 50))}
  `);

  return toRows<PlaceCardRow>(result).map(mapPlaceCard);
};

export const nearestPlaceCards = async (options: {
  lon: number;
  lat: number;
  town?: { id: string; slug: string } | null;
  limit?: number;
}): Promise<PlaceCard[]> => {
  const limit = Math.min(3, Math.max(1, options.limit ?? 3));
  const result = await db.execute(sql`
    ${placeCardSelect({
      nearest: { lon: options.lon, lat: options.lat },
      town: options.town ?? null,
      limit,
    })}
    ORDER BY crow_m ASC NULLS LAST, p.name_en ASC
    LIMIT ${limit}
  `);
  return toRows<PlaceCardRow>(result).map(mapPlaceCard);
};

const getFacetCounts = async (): Promise<Record<string, number>> =>
  cached('search:facet-counts', TTL.places, async () => {
    const result = await db.execute(sql`
      SELECT facet, count(*)::int AS places
      FROM public_place p, unnest(p.facets) AS facet
      GROUP BY facet
    `);
    const counts: Record<string, number> = {};
    for (const row of toRows<{ facet: string; places: number | string }>(result)) {
      counts[row.facet] = Number(row.places) || 0;
    }
    return counts;
  });

const otherLabel = (lang: Language, en: string, ta: string): string =>
  lang === 'en' ? ta : en;

export const getSuggestions = async (rawQuery: string, lang: Language): Promise<Suggestion[]> => {
  const query = normalize(rawQuery);
  if (!query) return [];

  const like = `%${query}%`;
  const [placeResult, townResult, facetCounts] = await Promise.all([
    db.execute(sql`
      SELECT slug, name_en, name_ta, facets
      FROM public_place
      WHERE name_en ILIKE ${like}
         OR name_ta ILIKE ${like}
         OR EXISTS (
           SELECT 1 FROM unnest(name_variants) AS variant WHERE variant ILIKE ${like}
         )
         OR name_en % ${query}
         OR name_ta % ${query}
      ORDER BY
        GREATEST(similarity(name_en, ${query}), similarity(name_ta, ${query})) DESC,
        name_en ASC
      LIMIT 5
    `),
    db.execute(sql`
      SELECT slug, name_en, name_ta
      FROM town
      WHERE name_en ILIKE ${like}
         OR name_ta ILIKE ${like}
         OR name_en % ${query}
         OR name_ta % ${query}
      ORDER BY
        GREATEST(similarity(name_en, ${query}), similarity(name_ta, ${query})) DESC,
        name_en ASC
      LIMIT 3
    `),
    getFacetCounts(),
  ]);

  const suggestions: Suggestion[] = [];

  for (const place of toRows<{
    slug: string;
    name_en: string;
    name_ta: string;
    facets: string[] | null;
  }>(placeResult)) {
    const facets = stringArray<Facet>(place.facets);
    const facetLabel = facets[0] ? FACET_META[facets[0]] : null;
    const label = lang === 'en' ? place.name_en : place.name_ta;
    const secondary = otherLabel(lang, place.name_en, place.name_ta);
    suggestions.push({
      type: 'place',
      slug: place.slug,
      label,
      subLabel: facetLabel ? `${secondary} · ${lang === 'en' ? facetLabel.en : facetLabel.ta}` : secondary,
    });
    if (suggestions.length >= 8) return suggestions.slice(0, 8);
  }

  for (const town of toRows<{ slug: string; name_en: string; name_ta: string }>(townResult)) {
    suggestions.push({
      type: 'town',
      slug: town.slug,
      label: lang === 'en' ? town.name_en : town.name_ta,
      subLabel: otherLabel(lang, town.name_en, town.name_ta),
    });
    if (suggestions.length >= 8) return suggestions.slice(0, 8);
  }

  for (const facet of FACET_SUGGESTIONS) {
    const matches = facet.terms.some((term) => {
      const normalized = normalize(term);
      return normalized.startsWith(query) || query.startsWith(normalized);
    });
    if (!matches) continue;
    const count = facetCounts[facet.facet] ?? 0;
    if (count === 0) continue;
    suggestions.push({
      type: 'facet',
      slug: null,
      label: lang === 'en' ? facet.label.en : facet.label.ta,
      subLabel: `${count} places`,
    });
    if (suggestions.length >= 8) break;
  }

  return suggestions.slice(0, 8);
};

export const facetLabel = (facet: Facet, lang: Language): string =>
  lang === 'en' ? FACET_META[facet].en : FACET_META[facet].ta;

export const localizedFacet = (facet: Facet) => localized(FACET_META[facet].en, FACET_META[facet].ta);
