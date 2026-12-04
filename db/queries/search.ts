import { sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { cached, TTL } from '@/lib/cache';
import { FACET_META, type Facet, type Language } from '@/lib/taxonomy';
import type { PlaceCard, Suggestion } from '@/lib/types';
import {
  FACET_SUGGESTIONS,
  normalize,
} from '@/lib/search/synonyms';
import { isTourismQuery } from '@/lib/search/tourism';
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

const splitSearchTokens = (q: string, extraKeywords: string[] = []): string[] => {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const raw of [...q.split(/\s+/), ...extraKeywords]) {
    const t = raw.trim().toLowerCase();
    if (t.length < 2 || seen.has(t)) continue;
    seen.add(t);
    tokens.push(t);
    if (tokens.length >= 6) break;
  }
  return tokens;
};

const textCondition = (
  q: string,
  placeHint: string | null,
  extraKeywords: string[] = [],
): SQL => {
  const parts: SQL[] = [];
  if (q) {
    const like = `%${q}%`;
    parts.push(
      sql`p.name_en ILIKE ${like}`,
      sql`p.name_ta ILIKE ${like}`,
      sql`p.summary_en ILIKE ${like}`,
      sql`p.summary_ta ILIKE ${like}`,
      sql`coalesce(p.access_point_label_en, '') ILIKE ${like}`,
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

    const tokens = splitSearchTokens(q, extraKeywords);
    if (tokens.length > 1) {
      for (const tok of tokens) {
        const tokLike = `%${tok}%`;
        parts.push(
          sql`p.name_en ILIKE ${tokLike}`,
          sql`p.name_ta ILIKE ${tokLike}`,
          sql`p.summary_en ILIKE ${tokLike}`,
        );
      }
    }
  }
  if (placeHint) parts.push(sql`p.slug = ${placeHint}`);
  if (parts.length === 0) return sql`TRUE`;
  return sql`(${sql.join(parts, sql` OR `)})`;
};

export type SearchQueryOptions = {
  q: string;
  facets: Facet[];
  signals?: string[];
  keywords?: string[];
  town?: { id: string; slug: string } | null;
  withinMinutes?: number | null;
  placeHint?: string | null;
  limit?: number;
};

const buildOrderExpr = (
  q: string,
  keywords: string[],
  signals: string[],
  hint: string,
): SQL => {
  const rankTerm = q || keywords.join(' ');
  const tokens = splitSearchTokens(q, keywords);
  const tokenHits =
    tokens.length > 0
      ? sql`(${sql.join(
          tokens.map((tok) => {
            const tokLike = `%${tok}%`;
            return sql`(CASE WHEN p.name_en ILIKE ${tokLike} OR p.name_ta ILIKE ${tokLike} THEN 3 WHEN p.summary_en ILIKE ${tokLike} OR p.summary_ta ILIKE ${tokLike} OR coalesce(p.access_point_label_en, '') ILIKE ${tokLike} THEN 1 ELSE 0 END)`;
          }),
          sql` + `,
        )}) DESC`
      : sql`0`;

  const signalBoost = signals.includes('OBSCURITY')
    ? sql`coalesce(p.obscurity_score, 0) DESC,`
    : signals.includes('NARRATIVE')
      ? sql`coalesce(p.narrative_score, 0) DESC,`
      : signals.includes('RISING')
        ? sql`coalesce(p.rising_score, 0) DESC,`
        : sql``;

  if (rankTerm) {
    const prefixLike = `${rankTerm}%`;
    return sql`
      CASE WHEN p.slug = ${hint} THEN 0 ELSE 1 END,
      CASE WHEN p.name_en ILIKE ${prefixLike} OR p.name_ta ILIKE ${prefixLike} THEN 0 ELSE 1 END,
      ${tokenHits},
      GREATEST(similarity(p.name_en, ${rankTerm}), similarity(p.name_ta, ${rankTerm})) DESC,
      GREATEST(
        ts_rank(
          to_tsvector('simple', coalesce(p.name_en, '') || ' ' || coalesce(p.summary_en, '')),
          plainto_tsquery('simple', ${rankTerm})
        ),
        ts_rank(
          to_tsvector('simple', coalesce(p.name_ta, '') || ' ' || coalesce(p.summary_ta, '')),
          plainto_tsquery('simple', ${rankTerm})
        )
      ) DESC,
      ${signalBoost}
      p.last_verified_at DESC NULLS LAST,
      p.name_en ASC
    `;
  }

  return sql`
    CASE WHEN p.slug = ${hint} THEN 0 ELSE 1 END,
    ${tokenHits},
    ${signalBoost}
    p.last_verified_at DESC NULLS LAST,
    p.name_en ASC
  `;
};

export const searchPlaceCards = async (opts: SearchQueryOptions): Promise<PlaceCard[]> => {
  const q = opts.q.trim();
  const hasText = q.length > 0;
  const facets = opts.facets;
  const keywords = opts.keywords ?? [];
  const signals = opts.signals ?? [];
  if (!hasText && facets.length === 0 && !opts.placeHint) return [];

  const conditions: SQL[] = [];
  if (hasText || opts.placeHint) {
    conditions.push(textCondition(hasText ? q : '', opts.placeHint ?? null, keywords));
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
  const limit = Math.min(50, Math.max(1, opts.limit ?? 50));
  const orderExpr = buildOrderExpr(q, keywords, signals, hint);

  const result = await db.execute(sql`
    ${placeCardSelect({
      town: opts.town ?? null,
      withinMinutes: opts.withinMinutes ?? null,
      limit,
    })}
    ${where}
    ORDER BY ${orderExpr}
    LIMIT ${limit}
  `);

  const rows = toRows<PlaceCardRow>(result);
  if (rows.length > 0) return rows.map(mapPlaceCard);

  // Relaxed tourism fallback: if strict text + facet filter returned 0 rows,
  // return places matching the requested tourism facets/town ranked by keywords.
  if (facets.length > 0 && hasText) {
    const relaxedConditions: SQL[] = [sql`p.facets && ${sql.param(facets)}::text[]`];
    if (opts.town && opts.withinMinutes) {
      relaxedConditions.push(sql`pt.drive_minutes <= ${opts.withinMinutes}`);
    }
    const relaxed = await db.execute(sql`
      ${placeCardSelect({
        town: opts.town ?? null,
        withinMinutes: opts.withinMinutes ?? null,
        limit,
      })}
      WHERE ${sql.join(relaxedConditions, sql` AND `)}
      ORDER BY ${orderExpr}
      LIMIT ${limit}
    `);
    return toRows<PlaceCardRow>(relaxed).map(mapPlaceCard);
  }

  return [];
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
  if (!isTourismQuery(rawQuery).allowed) return [];
  const query = normalize(rawQuery);
  if (!query) return [];

  const like = `%${query}%`;
  const [placeResult, townResult, facetCounts] = await Promise.all([
    db.execute(sql`
      SELECT slug, name_en, name_ta, facets
      FROM public_place
      WHERE name_en ILIKE ${like}
         OR name_ta ILIKE ${like}
         OR summary_en ILIKE ${like}
         OR summary_ta ILIKE ${like}
         OR EXISTS (
           SELECT 1 FROM unnest(name_variants) AS variant WHERE variant ILIKE ${like}
         )
         OR name_en % ${query}
         OR name_ta % ${query}
      ORDER BY
        CASE WHEN name_en ILIKE ${`${query}%`} OR name_ta ILIKE ${`${query}%`} THEN 0 ELSE 1 END,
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
