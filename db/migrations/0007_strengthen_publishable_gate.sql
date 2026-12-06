-- Strengthen publishable_place gate to match TS publishable() function
-- Adds: live HTTPS URL requirement, image requirement, access claim requirement, Tamil review requirement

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