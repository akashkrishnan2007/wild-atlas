# Safety alerts, multilingual video, Maps redirect, and monetization

Status: implemented in the same change set as this document.

## Product rule

The safety feed is not a marketing feed. A **RED** alert that is confirmed by an
official source is always delivered to a linked Telegram chat, even when place
notifications are off. Money never gates the immediate-danger path. The paid
Safety Pass buys breadth (AMBER/GREEN), multilingual video, and a wider
monitoring radius.

## Vertical slice

1. **Ingest**
   - Open-Meteo forecast for eight corridor points. Free, no key, model output.
   - Tamil/English publisher RSS filtered for travel-safety events.
   - Optional official-domain Firecrawl search (TN SDMA / IMD / Relief TN) and
     optional official RSS feeds through `ALERT_OFFICIAL_FEEDS`.
2. **Classify**
   - Categories: landslide, flood, road closure, severe weather, wildlife,
     protest, fire, other.
   - Severity: RED (immediate), AMBER (next digest), GREEN (weekly / in-app only).
   - Official > weather > news. News is stored as `verified = false` and labelled
     as an unconfirmed media report in every surface.
3. **Store**
   - `alert_source`, `safety_alert`, `alert_video`, `alert_delivery`.
   - Alerts carry a point, affect radius, geohash-5 cell, start/end time, and a
     unique external key for idempotent ingestion.
4. **Match**
   - A user matches when the alert point is inside the user's chosen safety
     radius **or** the user is inside the alert's affected radius.
   - Weather is refreshed on demand when older than 10 minutes so the app still
     works without a cron. News/official refresh runs after the response and via
     `/api/cron/alerts`.
5. **Deliver**
   - In-app: `/alerts`, home strip, map banner, place safety panel.
   - Telegram: separate safety messages before the place digest, up to two
     alerts per evaluation, deduplicated for 24 hours per device. The proactive
     cron sweep sends only RED and uses the coarse `home_geohash5` cell.
6. **Act**
   - Multilingual video link: YouTube search cached per alert and language
     (`ta`, `hi`, `en`), with a language-specific search fallback.
   - Google Maps: `origin` (current location) + `destination` +
     `travelmode=driving` + `dir_action=navigate`.
   - Monetization: Safety Pass CTA inside every free alert, in `/alerts`,
     `/settings`, and `/plans`. Safety Pass details are never hidden behind a
     payment wall in this beta; an invite-code activation endpoint records the
     entitlement.

## Environment

```
BETA_PRO_CODE=            # invite code that upgrades a device to PRO
ALERT_RSS_FEEDS=          # comma-separated publisher RSS URLs
ALERT_OFFICIAL_FEEDS=     # comma-separated official RSS URLs
ALERT_FIRECRAWL_ENABLED=true
ALERT_WEATHER_POINTS=     # optional overrides: slug|label|lat|lon,...
```

## Operations

```
GET|POST /api/cron/alerts   Authorization: Bearer $CRON_SECRET
npm run alerts:ingest       # local one-off
```

The cron route expires ended alerts older than 30 days and returns per-source
counts. `GET /api/alerts` self-heals the first weather fetch, then schedules a
background sweep; `POST /api/alerts` forces a full refresh for the in-app
"Check now" button. No coordinates are written to `device` or `preference` by
this feature: Telegram sweeps use the coarse `home_geohash5` cell only.
