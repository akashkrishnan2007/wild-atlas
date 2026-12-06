-- Public safety contracts: views, recommendation function, search indexes,
-- and the updated_at trigger. This migration is intentionally hand-written.

CREATE OR REPLACE VIEW publishable_place AS
SELECT p.id
FROM place p
WHERE
  (SELECT count(*) FROM source s
    WHERE s.place_id = p.id AND s.grade IN ('A','B')) >= 1
  AND (SELECT count(*) FROM source s WHERE s.place_id = p.id) >= 2
  AND p.confidence = 'SOURCED'
  AND NOT EXISTS (
    SELECT 1 FROM claim c
    WHERE c.place_id = p.id AND c.section <> 'lore' AND c.source_id IS NULL
  )
  AND p.name_en <> '' AND p.name_ta <> ''
  AND p.summary_en <> '' AND p.summary_ta <> ''
  AND p.body_en->>'documented' <> '' AND p.body_ta->>'documented' <> ''
  AND p.access_point IS NOT NULL
  AND p.access_status IS NOT NULL
  AND p.last_verified_at IS NOT NULL
  AND p.last_verified_at >= current_date - 180
  AND NOT (p.access_status = 'RESTRICTED' AND p.publish_site_coordinates)
  AND NOT (p.access_status IN ('PERMIT','SEASONAL')
           AND (p.season_start_month IS NULL OR p.season_end_month IS NULL))
  AND NOT (p.cultural_status <> 'SECULAR' AND p.narrative_score IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM image i
    WHERE i.place_id = p.id
      AND (i.license IS NULL OR i.license = '' OR i.attribution IS NULL OR i.attribution = '')
  )
  AND EXISTS (
    SELECT 1 FROM image i WHERE i.place_id = p.id
  )
  AND EXISTS (
    SELECT 1 FROM claim c
    WHERE c.place_id = p.id AND c.section = 'access' AND c.source_id IS NOT NULL
  )
  AND p.tamil_reviewed_by IS NOT NULL AND p.tamil_reviewed_by NOT LIKE '%pending%'
  AND p.authored_by IS NOT NULL AND p.authored_by NOT LIKE 'ai%'
  AND p.reviewed_by IS NOT NULL
  -- At least one A/B source with live HTTPS URL (not example.*)
  AND EXISTS (
    SELECT 1 FROM source s
    WHERE s.place_id = p.id
      AND s.grade IN ('A','B')
      AND s.url IS NOT NULL
      AND s.url ~* '^https://'
      AND s.url NOT ILIKE '%example.%'
  );

CREATE OR REPLACE VIEW public_place AS
SELECT
  p.id, p.slug,
  p.name_en, p.name_ta, p.name_variants,
  p.summary_en, p.summary_ta,
  p.body_en, p.body_ta,
  p.access_point, p.access_point_label_en, p.access_point_label_ta,
  p.facets, p.access_status,
  p.season_start_month, p.season_end_month,
  p.access_opens, p.access_closes, p.closed_days,
  p.permit_required, p.permit_note_en, p.permit_note_ta,
  p.night_driving_banned,
  p.safety_class, p.cultural_status,
  p.carrying_capacity_note_en, p.carrying_capacity_note_ta,
  p.last_mile_surface, p.last_mile_km, p.last_mile_minutes,
  p.last_mile_note_en, p.last_mile_note_ta,
  p.confidence, p.obscurity_score, p.narrative_score, p.rising_score,
  p.authored_by, p.reviewed_by, p.tamil_reviewed_by,
  p.last_verified_at, p.created_at, p.updated_at
FROM place p
JOIN publishable_place pp ON pp.id = p.id;

CREATE OR REPLACE FUNCTION is_recommendable(
  p_id uuid,
  at timestamptz DEFAULT now(),
  tz text DEFAULT 'Asia/Kolkata'
) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public_place p
    WHERE p.id = p_id
      AND (
        p.access_status IN ('OPEN', 'PERMIT')
        OR (
          p.access_status = 'SEASONAL'
          AND (
            (p.season_start_month <= p.season_end_month
              AND EXTRACT(month FROM at AT TIME ZONE tz)::int
                  BETWEEN p.season_start_month AND p.season_end_month)
            OR
            (p.season_start_month > p.season_end_month
              AND (
                EXTRACT(month FROM at AT TIME ZONE tz)::int >= p.season_start_month
                OR EXTRACT(month FROM at AT TIME ZONE tz)::int <= p.season_end_month
              ))
          )
        )
      )
      AND p.safety_class IN ('LOW','MODERATE')
      AND p.cultural_status = 'SECULAR'
      AND NOT (
        (EXTRACT(hour FROM at AT TIME ZONE tz)::int >= 18
         OR EXTRACT(hour FROM at AT TIME ZONE tz)::int < 6)
        AND p.facets && ARRAY['WATER','DARK_HISTORY']::text[]
      )
      AND NOT (
        EXTRACT(month FROM at AT TIME ZONE tz)::int BETWEEN 6 AND 9
        AND p.facets && ARRAY['WATER']::text[]
      )
      AND NOT (
        (EXTRACT(hour FROM at AT TIME ZONE tz)::int >= 18
         OR EXTRACT(hour FROM at AT TIME ZONE tz)::int < 6)
        AND p.night_driving_banned
      )
  );
$$;

-- Trigram and FTS indexes used by /api/search and /api/search/suggest.
CREATE INDEX IF NOT EXISTS place_name_en_trgm_idx
  ON place USING gin (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS place_name_ta_trgm_idx
  ON place USING gin (name_ta gin_trgm_ops);
CREATE INDEX IF NOT EXISTS place_name_variants_gin_idx
  ON place USING gin (name_variants);
CREATE INDEX IF NOT EXISTS place_search_en_idx
  ON place USING gin (to_tsvector('simple', coalesce(name_en, '') || ' ' || coalesce(summary_en, '')));
CREATE INDEX IF NOT EXISTS place_search_ta_idx
  ON place USING gin (to_tsvector('simple', coalesce(name_ta, '') || ' ' || coalesce(summary_ta, '')));
CREATE INDEX IF NOT EXISTS town_name_ta_trgm_idx
  ON town USING gin (name_ta gin_trgm_ops);

-- Keep updated_at correct without relying on application discipline.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS place_updated_at_trg ON place;
CREATE TRIGGER place_updated_at_trg
  BEFORE UPDATE ON place
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trip_updated_at_trg ON trip;
CREATE TRIGGER trip_updated_at_trg
  BEFORE UPDATE ON trip
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
