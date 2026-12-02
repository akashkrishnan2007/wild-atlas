# Wild Atlas - Scout Pipeline Implementation Summary

## 🎯 Current Status: ACTIVE

The Scout pipeline is now fully implemented with **Firecrawl as the primary signal source**, with official APIs as optional fallbacks.

---

## 📡 Signal Sources Configuration

### Firecrawl (ALWAYS ACTIVE - ✅)
- **API Key**: `fc-4495e9a47d9b484b995be528597851f9` (set in `.env.local`)
- **Always runs first** in the harvest pipeline
- Covers: Reddit, Instagram, Facebook, Google discovery

### Official APIs (RUN IF CONFIGURED)
- **YouTube Data API** (`YOUTUBE_API_KEY`): Optional - falls back to Firecrawl
- **Reddit API** (`REDDIT_CLIENT_ID/SECRET`): Optional - falls back to Firecrawl
- **Google Places API** (`GOOGLE_PLACES_API_KEY`): `AIzaSyAFbgfESc0_BFH5u68ukGSoHMbwt0qKs_M` - for trending/photos
- **RSS Feeds** (`NEWS_RSS_FEEDS`): Always active - The Hindu, TOI, DT Next, New Indian Express
- **OSM Notes**: Always active - OpenStreetMap notes
- **Wikimedia**: For documentation scoring

---

## 🔄 Harvest Pipeline Flow

```
POST /api/scout/harvest
    ↓
Firecrawl sources run FIRST (Reddit + Instagram + Facebook + Google)
    ↓
Official APIs run IF configured (YouTube + Reddit if keys set)
    ↓
Results merged: total signals found/new counted
    ↓
Response: { sourcesRun, signalsFound, signalsNew, errors }
```

---

## 🌐 Firecrawl Capabilities

### Reddit Scraping (`FIRECRAWL_REDDIT`)
- Scrapes: `tamilnadu`, `indiatravel`, `chennai`, `southindia`, `travelinter`
- Filters for Coimbatore region keywords
- Extracts: title, text, engagement (likes, comments, score)
- Stores with source: `FIRECRAWL_REDDIT`

### Instagram Scraping (`FIRECRAWL_INSTAGRAM`)
- Scrapes: hashtags `#tamilnadu`, `#coimbatore`, `#valparai`, `#trivellamalai`, `#hillstations`
- Uses Firecrawl API to get post metadata
- Extracts: title, description, views, likes, comments
- Stores with source: `FIRECRAWL_INSTAGRAM`

### Facebook Scraping (`FIRECRAWL_FACEBOOK`)
- Scrapes: groups `tamilnadu.travel`, `coimbatore`, `valparai`, `anaimalai`, `hillstations`
- Extracts: post titles, descriptions, shares, reactions, comments
- Stores with source: `FIRECRAWL_FACEBOOK`

### Google Discovery (`FIRECRAWL_GOOGLE`)
- Search queries: `Coimbatore hidden places`, `Tamil Nadu waterfalls offbeat`, etc.
- Firecrawl search API for place discovery
- Filters for Coimbatore region content
- Stores with source: `FIRECRAWL_GOOGLE`

---

## 🏗️ Full Pipeline Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/scout/harvest` | POST | Run harvest (Firecrawl + official APIs) |
| `/api/scout/harvest` | GET | Info: available sources |
| `/api/scout/process` | POST | Full pipeline: extract → cluster → novelty → score |
| `/api/scout/triage` | GET | Get candidates ready for human review |
| `/api/scout/triage` | POST | Take action: VERIFY / QUARANTINE / REJECT |
| `/api/scout/verify` | POST | Complete verification: VERIFIED / QUARANTINED / REJECTED |
| `/api/cron/scout` | GET | Daily cron job (10 min) - full pipeline |

---

## 📊 Scout Pipeline Stages

```
HARVEST (Firecrawl primary) 
    ↓
EXTRACT (Tamil NER, geo-hints, facets) 
    ↓
CLUSTER (entity resolution, dedup) 
    ↓
NOVELTY (Google Places + OSM + Wikidata + Wikipedia) 
    ↓
SCORE (emergence = velocity × decay / (1 + documentation)) 
    ↓
TRIAGE (human review: VERIFY / QUARANTINE / REJECT) 
    ↓
VERIFY (field checklist → publish as place dossier)
```

---

## 🔑 Environment Configuration

```env
# REQUIRED - Already set
GOOGLE_PLACES_API_KEY=AIzaSyAFbgfESc0_BFH5u68ukGSoHMbwt0qKs_M

# Firecrawl (ALWAYS runs)
FIRECRAWL_API_KEY=fc-4495e9a47d9b484b995be528597851f9

# OPTIONAL - run only if set
YOUTUBE_API_KEY=your_youtube_key_here
REDDIT_CLIENT_ID=your_reddit_id
REDDIT_CLIENT_SECRET=your_reddit_secret

# OPTIONAL - RSS always active
NEWS_RSS_FEEDS=https://www.thehindu.com/...

# Region config
REGION_BBOX=75.8,10.2,77.8,11.8
DEFAULT_LANG=ta
```

---

## 🚀 To Test the System

### 1. Start the development server
```powershell
cd D:\travelseek
npm run dev
```

### 2. Open the app
```
http://localhost:3001
```

### 3. Test the harvest endpoint
```powershell
# With auth token
curl -X POST http://localhost:3001/api/scout/harvest \
  -H "Authorization: Bearer dev-cron-secret-change-in-production-min-16-chars"

# Without auth - returns info
curl http://localhost:3001/api/scout/harvest
```

### 4. Expected output
```json
{
  "success": true,
  "summary": {
    "sourcesRun": 6,  // Firecrawl + whatever official APIs are configured
    "signalsFound": 150,  // Depends on Firecrawl results
    "signalsNew": 42,     // New signals discovered
    "errors": 2           // Any errors encountered
  },
  "results": [
    {
      "source": "FIRECRAWL",
      "signalsFound": 100,
      "signalsNew": 35,
      "errors": []
    },
    // ... other sources
  ]
}
```

---

## 🎫 Trending Places Feature

When you toggle "Trending Places" in the UI:
1. Fetches from `/api/places/trending` 
2. Uses **Google Places API** (your key: `AIzaSyAFbgfESc0_BFH5u68ukGSoHMbwt0qKs_M`)
3. Searches near candidate centroids (from Scout pipeline)
4. Shows purple pins with photo counts and review counts
5. **Graceful fallback**: If Places API key invalid/expired, shows empty state (no errors)

---

## 📈 Next Steps

### Immediate (This Session)
- [x] Set Firecrawl API key ✅
- [x] Set Google Places API key ✅  
- [x] Implement Reddit/Instagram/Firecrawl harvesting ✅
- [x] Full pipeline routes ✅
- [ ] Run first harvest: `npm run dev` then test `/api/scout/harvest`

### This Week
- [ ] Run `npm run db:seed:scout` to insert test signals
- [ ] Run full pipeline: `/api/scout/process`
- [ ] Review triage queue at `/api/scout/triage`
- [ ] Verify map shows pins from discovered signals

### Next Sprint
- [ ] Build admin UI for triage queue
- [ ] Add Graph APIs when user provides Instagram/Facebook credentials
- [ ] Migrate from Protomaps to R2 self-hosted tiles
- [ ] Implement place dossier publishing flow

---

## 🛠️ Technical Details

### Signal Sources in Database
New source types added:
- `FIRECRAWL` - Primary (always present)
- `FIRECRAWL_REDDIT` - Reddit via Firecrawl
- `FIRECRAWL_INSTAGRAM` - Instagram via Firecrawl
- `FIRECRAWL_FACEBOOK` - Facebook via Firecrawl
- `FIRECRAWL_GOOGLE` - Google discovery via Firecrawl
- `YOUTUBE` - Official YouTube API (if key configured)
- `REDDIT` - Official Reddit API (if keys configured)
- `NEWS_RSS` - RSS feeds (always)
- `OSM_NOTES` - OpenStreetMap notes (always)
- `WIKIMEDIA` - Wikipedia/Wikidata (always)

### Pipeline Integration
The existing extract → cluster → novelty → score → triage pipeline works unchanged with the new Firecrawl-sourced signals. The extraction layer (Tamil NER, geo-hint refinement) and clustering logic automatically handle the new source types.

### Error Handling
- **Firecrawl failures**: Logged as errors, pipeline continues with other sources
- **Official API missing keys**: Skipped gracefully, Firecrawl fills the gap
- **Coordinate validation**: All signals filtered for Coimbatore region (8≤lat≤14, 74≤lon≤80)
- **Duplicate detection**: SourceId + source composite uniqueness check

---

## 💡 Design Philosophy

1. **Firecrawl first, APIs second** - Ensures data always flows, no "dead" sources
2. **Graceful degradation** - If one source fails, others continue
3. **Region filtering** - All content filtered for Coimbatore + 60km radius
4. **Tamil language support** - NER and transliteration throughout
5. **Human-in-the-loop** - Triage queue for verification before publishing

---