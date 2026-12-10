# Wild Atlas — The Last Mile of Trust

**Award submission: problem statement, pain points, market analysis, positioning and revenue model**

| | |
|---|---|
| **Project** | Wild Atlas (repo: `travelseek`) |
| **Region** | Coimbatore district + 60 km, Western Ghats, Tamil Nadu |
| **Stage** | Working prototype: 11 sourced dossiers, 19 routed base towns, 27 sources, 43 claims |
| **Product in one line** | Dossiers, not pins. |
| **Business in one line** | Inspiration is the funnel. Utility is the revenue. |

---

## 0. The one-slide version

**The problem.**
India has solved travel *discovery*. It has not solved travel *access*. Billions of domestic visits a year still run on pins, stale reviews and guesswork about gates, permits, last miles and whether the information is true.

**The cost.**
Wasted trips. Unsafe decisions. Language exclusion. Cultural harm. Tourism concentrated in a handful of overcrowded hotspots while hundreds of worthy places stay invisible or unusable.

**The gap.**
Google Maps knows *where*. Atlas Obscura tells *stories*. AllTrails covers *trails*. None of them tells you whether you can actually get in, when, on what road, with what permit, on what evidence, in your language.

**The solution.**
Wild Atlas is a bilingual, source-graded, access-aware field companion. Every place is a dossier: access point, base town, drive time, last mile, gate window, permit, fact/lore split, source grade, verification date — in Tamil and English.

**The business.**
Free dossiers build trust and search traffic. The Trip Pack subscription and B2B access-data licensing generate revenue. No sponsored placement. No paywalled facts.

**The ask.**
Funding or pilot partnership to take the Coimbatore corridor from 11 to 60 dossiers, launch the paid Trip Pack, and prove the playbook for 10 regions.

---

## 1. The problem statement

### 1.1 One sentence

> India's travel discovery layer is world-class, but its access layer is broken: billions of visits a year still depend on unverified pins, stale content and guesswork about whether a place is open, reachable, safe and true.

### 1.2 The 100-word version

> In 2025, India recorded 4.29 billion domestic tourist visits. Tamil Nadu recorded 362.9 million. Coimbatore district alone records more than 15 million a year. Yet a traveller standing at a forest gate at 5:45 pm still cannot answer the only question that matters: *can I actually get in?* Existing maps show where a place is, not whether the road is drivable, the gate is open, the permit is valid, the last mile is walkable, the information is current, or the site is culturally appropriate. That gap between discovery and arrival is the last mile of trust. Wild Atlas closes it, one sourced dossier at a time.

### 1.3 The full statement

India's travel internet is extraordinarily good at making places *look* discoverable.

Search "waterfalls near Coimbatore" and you will get a hundred pins, a thousand reels and a million opinions. Search "Valparai permit" and the certainty collapses. The pin is not the place. The reel is not the road. The review is not the gate.

The result is a systemic failure at the exact moment that matters: the last mile between wanting to go and actually arriving. A family drives four hours to a forest checkpost and finds it closed. A solo traveller reaches a "hidden" waterfall at dusk, unaware that the last 3 km is a jeep track and the gate shuts at 5 pm. A Tamil-speaking local reads a thin English blog while richer Tamil knowledge sits offline, in the community that lives beside the place. A viral reel sends thousands of visitors to a fragile site that has no carrying-capacity plan, no verified access point, and no way to tell anyone that the temple is active, the land is restricted, or the road is unsafe after rain.

This is not a content problem. India has more travel content than any traveller can consume. It is not a mapping problem either. India has been mapped to the doorstep. It is an **access problem**: the decision-critical facts — *Is it open? Can I drive there? How long is the last mile? Do I need a permit? Is it safe today? Is it respectful to go? Is this information true?* — are nobody's business model.

That is the insight Wild Atlas is built on:

> **Discovery is solved. Access is not. The last mile is not a distance; it is a trust gap.**

The gap is not hypothetical. It is measurable in the market:

- **Atlas Obscura**, the global category leader for unusual places, has a page for the Gass Forest Museum in Coimbatore that says the place is not published, with zero approved photos and zero saves. The dossier format has never been applied to this region — not even by the company whose brand is doing exactly that globally.
- **AllTrails**, with 100 million members and more than a million paying subscribers, has **zero trail pins** across the Coimbatore–Anaimalai–Valparai region. Not thin coverage. None.
- A live OpenStreetMap query across a bounding box containing Siruvani, Kovai Kutralam, Monkey Falls, Thirumoorthy Falls and Chinnakallar returned **zero waterfalls** tagged. The open data layer does not carry the region either.
- **Zafari**, the most visible India-specific "hidden gems" app, has **100+ installs**. The demand hypothesis is real; the execution has not met it.

Meanwhile demand is not slowing down. India recorded **4.29 billion domestic tourist visits in 2025**. Tamil Nadu recorded **362.9 million**, up 18.3% year on year. Coimbatore district recorded **15.3 million domestic visits in 2024**, up from 13.7 million in 2022. The Nilgiris receives roughly **3 million tourists a year**, with Ooty's boat house alone recording 1.97 million visits in 2025. This is one of the highest-volume, most accessible, most under-documented travel regions in India.

The traveller does not need another list. They need a **trust surface**: a record that says not just *where* a place is, but *whether you can get there, get in, and go respectfully* — and shows the evidence behind every practical claim.

That is the product. That is the market. That is the moat.

---

## 2. The insight: the access gap is an incentive gap

Every incumbent is optimised for a different question.

| Player | What they are paid to do | What they leave unanswered |
|---|---|---|
| **Google Maps** | Index the world and route to it | Is the gate open? Is the last mile drivable? Is the source true? |
| **Atlas Obscura** | Tell compelling stories about unusual places | Can I actually go? When? With what permit? |
| **AllTrails** | Map and navigate trails | What about temples, museums, dams, estates, restricted valleys? |
| **TripAdvisor / OTA** | Generate reviews and bookings | What is verified, current and access-specific? |
| **Instagram / YouTube** | Maximise attention | What happens to the place after it goes viral? |
| **Tourism boards** | Promote the destination | Who maintains the daily access record? |

The most decision-critical facts in travel are nobody's core business. That is why they remain missing at scale, and why a small, disciplined, locally rooted team can own them.

Wild Atlas makes access the product, not a by-product.

---

## 3. The five pains Wild Atlas solves

Each pain below is tied to observed evidence, not assumption.

### Pain 1 — "We drove three hours and the gate was closed."

**What the traveller experiences.** A seasonal closure, a permit-only entry, a forest gate that shuts at 5 pm, a temple that closes between 12 and 4, a ghat road with a night-driving ban. The place existed. The trip did not.

**Why it persists.** Opening hours are treated as a nice-to-have metadata field. Permits, seasonal windows, closed days and night-driving restrictions are hard to maintain, so most products omit them or let them rot.

**The cost.** A wasted 4–8 hour round trip, ₹1,500–₹4,000 in fuel and tolls, a lost leave day, and in the worst case a safety incident at dusk on a ghat road.

**What Wild Atlas does.** Every dossier carries `access_status` (Open / Seasonal / Permit / Restricted / Closed), `access_opens`, `access_closes`, `closed_days`, `permit_required`, `permit_note`, `night_driving_banned`, `last_verified_at` and a named reviewer. Four of the first 11 published dossiers are permit-required. The badge is on the card before the user clicks.

**Why it is defensible.** This is labour, not code. It requires phone calls, official pages, local relationships and re-verification every 90–180 days. Google cannot reconstruct a forest gate's daily reality from satellite imagery. AllTrails has no people here.

---

### Pain 2 — "It said 7 km. It took 50 minutes."

**What the traveller experiences.** A straight-line distance that ignores a valley, a road distance that ignores the last mile, and a last mile that ignores the surface. A sedan is sent up a jeep track. A family misses the safari window. A biker arrives after the gate closes.

**Why it persists.** One number is cheap. Three numbers are honest. Most products stop at the pin.

**The cost.** Missed bookings, damaged vehicles, late arrivals, and the low-grade but constant uncertainty that makes people choose the same overcrowded hotspot again.

**What Wild Atlas does.** The published unit is three numbers, not one:

```
town → access point     road_km, drive_minutes
access point → site     last_mile_km, last_mile_minutes, surface
access window           opens, closes, closed_days, permit, night driving
```

The first build already has **209 town-to-place routes** across **19 base towns**, precomputed in a batch matrix and stored for instant reads. No request-time routing. No vendor dependency at the moment of use.

**Why it matters commercially.** This is exactly the axis AllTrails monetises: offline maps, current conditions and safety alerts. A million people pay $35.99 a year for that certainty. Wild Atlas applies the same utility to a much broader category of places.

---

### Pain 3 — "Nobody tells me if the information is true."

**What the traveller experiences.** A blog from 2016. A reel with no date. An AI-written listicle that hallucinates a gate timing. A review that confuses two places with the same name. A "hidden gem" that has been closed for two seasons.

**Why it persists.** Content is optimised for clicks, not claims. Provenance is expensive. Fact and folklore are blended because blending them is easier to write.

**The cost.** Wrong decisions, wasted days, eroded trust — and for destinations, reputational damage that outlasts the content cycle.

**What Wild Atlas does.** Every practical claim carries a source and a grade. Every dossier separates **documented history** from **local lore**. Every record has a `confidence` state (`SOURCED`, `PARTIAL`, `UNVERIFIED`) and a visible `last_verified_at`. The publishing contract is enforced in code, not in an editorial guideline:

- at least one A/B source;
- at least two sources in total;
- no unsourced non-lore claim;
- bilingual required fields;
- an access point, not just a site coordinate;
- a verification date within 180 days;
- a human author and reviewer.

**The proof point.** The current corpus has **27 sources, 24 graded A/B, 43 mapped claims**, and **10/10 official pages passing an automated evidence check**. The product calls a desk review a desk review. It does not claim a field audit it has not done.

**Why it is a moat.** Anyone can write a list. Very few teams will do claim-level provenance, bilingual authoring and 90-day re-verification. The discipline is the differentiator.

---

### Pain 4 — "The best information is in English. The place is not."

**What the traveller experiences.** A Tamil-speaking family in Coimbatore reads a thin English blog about a place 40 km away while the richest knowledge — the name variants, the local history, the gatekeeper's actual timing — sits in Tamil, offline, in the community beside the site.

**Why it persists.** English content scales faster. Tamil content requires a Tamil speaker, a toponym gazetteer and editorial review. Most products machine-translate and call it localisation.

**The cost.** Language exclusion for the majority of the region's travellers, and the erosion of local knowledge as the English internet becomes the default record.

**What Wild Atlas does.** Tamil and English are authored separately, not machine-translated. Search handles Tamil input and name variants. The interface has a Tamil-first mode. The corpus is built around Kongu Nadu toponyms, not English transliterations.

**The market fact behind it.** Tamil Nadu is India's second-largest domestic tourism state by visits, with **362.9 million domestic visits in 2025**. A Tamil-first product is not a niche accessibility feature; it is the mainstream market.

---

### Pain 5 — "It went viral, and then it was ruined."

**What the traveller experiences.** A place explodes on Instagram. The road clogs. The waterfall is littered. The temple courtyard is treated as a photo set. The fragile site has no capacity plan, no interpretation, and no way to tell visitors what respectful access looks like.

**Why it persists.** Attention is rewarded; stewardship is not. Algorithms detect emergence but have no concept of access, carrying capacity or cultural sensitivity.

**The cost.** Environmental degradation, cultural harm, overcrowding, and the gradual destruction of the very places that made the content valuable.

**What Wild Atlas does.** The product separates **attention** from **access** and **sensitivity**:

- `obscurity`, `narrative` and `rising` are independent signals, never a single popularity score;
- safety class and cultural status are separate fields;
- restricted or sacred sites publish an access point, not an exact site coordinate;
- carrying-capacity notes are part of the dossier where a source exists;
- the Scout pipeline detects the *gap between rising attention and thin documentation* — not just "what is trending."

This is how the product can catch a place as it begins to rise and intervene with verified access and stewardship, instead of arriving after the damage.

---

## 4. Who feels the pain

| Persona | Job to be done | Why current tools fail | What they would pay for |
|---|---|---|---|
| **The Coimbatore weekend traveller** (25–40, family or friends, 1–2 trips a month) | "Give me a place I can actually reach and enter this Saturday." | Pins, stale blogs, no gate timing, English-first | A reliable Trip Pack, alerts when access changes, Tamil copy |
| **The Bangalore / Chennai experience-seeker** (22–35, Gen Z/millennial) | "Take me somewhere real, not another Ooty checklist." | Same overcrowded lists, no provenance, no last-mile truth | Offbeat dossiers, offline packs, Telegram delivery |
| **The responsible homestay / guide / car-rental operator** | "Help my guests arrive without wasted trips and damage." | Guests arrive late, misinformed, or unable to enter | White-label access data, guest itineraries, correction workflow |
| **The destination manager** (tourism board, panchayat, forest department) | "Disperse visitors, protect sites, know what is open." | No auditable access record, no carrying-capacity view | Bilingual data, access audits, dashboards |
| **The Tamil diaspora / local host** | "Show my guests the real place, in our language." | English-only content flattens the story | Tamil-first dossiers, shareable cards |

---

## 5. Market analysis

### 5.1 The demand wave

| Indicator | Figure | Why it matters |
|---|---:|---|
| India domestic tourist visits, 2025 | **4.29 billion** | The demand base is enormous, recurrent and domestic. |
| Tamil Nadu domestic visits, 2025 | **362.9 million** | Tamil Nadu is India's #2 domestic destination by visits; the product's home market is mainstream, not niche. |
| Tamil Nadu growth, 2024 → 2025 | **+18.3%** | The region is growing faster than the national non-Kumbh baseline. |
| Coimbatore district domestic visits, 2024 | **15.3 million** | The beachhead is a high-volume origin and destination market. |
| Nilgiris annual tourists | **~3 million** | Ooty, Coonoor and Kotagiri are the region's overcrowded anchor; dispersion is the opportunity. |
| India experiential travel market, 2027 | **~$45 billion** | The willingness to pay for curated, immersive travel is real and growing. |
| India adventure tourism market, 2025 → 2033 | **$19.5B → $86.4B** (20.9% CAGR) | Soft adventure, nature and outdoor experiences are the fastest-growing slice. |

**The demand is not "people who want to travel."** It is the much more specific and valuable segment that is already travelling, already spending, and still failing at the access layer. They do not need inspiration. They need certainty.

### 5.2 TAM / SAM / SOM

The model below is deliberately conservative. It counts *visits*, not unique people; it applies a modest digital-first share; it assumes low paid conversion; and it excludes advertising, booking commissions and sponsored placement, which the product deliberately refuses.

| Layer | Definition | Annual visits | Addressable paid users | Blended ARPU | Annual value |
|---|---|---:|---:|---:|---:|
| **TAM** | India domestic leisure travel, digital access utility | 4.29B | ~3.6M (5% of digital-first unique travellers) | ₹499 | **~₹1,780 crore** (~$210M) |
| **SAM** | Tamil Nadu + Western Ghats corridors | 362.9M | ~300k paying travellers | ₹599 | **~₹18 crore subscriptions + ₹5–7 crore B2B** |
| **SOM** | Coimbatore + Nilgiris + Anaimalai, 3 years | ~20M | ~20k paying travellers | ₹599 | **~₹1.2 crore subscriptions + ₹1.5 crore B2B/destination** |

**How to read it.** The TAM is the long-run category: verified access as a layer of India's travel stack. The SAM is the realistic multi-corridor opportunity in the Western Ghats. The SOM is what a disciplined three-year build can own: one region, three corridors, a repeatable playbook.

The numbers are small enough to be credible and large enough to build a real company. That is the right shape for an award submission: ambition with arithmetic.

### 5.3 The competitive gap

| Capability | Google Maps | Atlas Obscura | AllTrails | Zafari | Wild Atlas |
|---|---|---|---|---|---|
| POI coverage | Strong | Partial | Trails | Partial | **Deliberately deep, not broad** |
| Coverage of Coimbatore–Anaimalai | Strong | Stub | **None** | Thin | **Target** |
| Source grading + citation | None | Partial | None | None | **Core** |
| Fact vs. lore separation | None | Partial | None | None | **Core** |
| Access status + gate window | Partial | None | Partial (Conditions) | None | **Core** |
| Last mile + surface | None | None | Partial | None | **Core** |
| Drive time from a base town | Partial | None | Partial | Partial | **Core** |
| Visible verification date | None | None | Partial | None | **Core** |
| Tamil authority | Partial | None | None | None | **Core** |
| Offline field pack | Partial | None | Paid | None | **Core** |
| Zero-install delivery | None | None | None | Partial | **Core** |
| No sponsored placement | No | No | No | No | **Core promise** |

The row that matters is the second one. Everyone else is either deep somewhere else, or empty here.

### 5.4 Why now

1. **Domestic travel is at record volume.** 4.29 billion visits in 2025; Tamil Nadu alone at 362.9 million and growing. The market does not need to be created.
2. **The trust vacuum is widening.** AI-generated listicles and stale SEO content are making "is this true?" the defining travel question. Provenance becomes a premium.
3. **The tooling is finally cheap.** PostGIS, MapLibre, PMTiles, Telegram, serverless hosting and open official data make a solo-built, offline-capable, bilingual product viable at low cost.
4. **Payments are frictionless.** UPI and micro-subscriptions make a ₹499 annual utility purchase normal.
5. **Overtourism is forcing the issue.** Ooty's e-pass, Valparai's crowding and the Nilgiris' carrying-capacity debate create institutional demand for dispersion and access data.
6. **The incumbents are structurally disincentivised.** Google optimises coverage; Meta optimises attention; OTAs optimise bookings. None is paid to maintain a forest gate's opening time. That is the white space.

### 5.5 Why Coimbatore first

- **Demand density:** 15.3 million domestic visits in Coimbatore district, roughly 3 million in the Nilgiris, and the Palakkad/Anaimalai gateway all sit within one weekend travel market. The beachhead is not a pilot town; it is a high-volume region.
- **Tight enough to verify:** a 60 km radius, 19 base towns and 209 routes. One disciplined team can own the corpus end-to-end before expanding.
- **Proven incumbent gap:** zero AllTrails pins, an Atlas Obscura stub, zero OSM waterfalls. The first market is also the clearest white space.
- **Language advantage:** Tamil-first region with a rich toponym base. A Tamil-speaking editorial team can build a corpus that global players cannot copy quickly.
- **Repeatable geometry:** the same base-town, access-point, gate-window and source-grade model travels directly to Kodaikanal, Munnar, Coorg, Chikmagalur and the Goa hinterland.
- **Distribution hub:** Coimbatore has an international airport, a major railway junction and road access to Bangalore, Chennai, Kochi and the Nilgiris. Weekend inflow is structural, not seasonal.

---

## 6. Positioning

### 6.1 The category

Wild Atlas is not another travel guide, map or booking app. It is **access intelligence for regional travel**: the trust layer between discovery and arrival.

### 6.2 The positioning statement

> For independent travellers in Tamil Nadu who are tired of generic lists and unreliable pins, **Wild Atlas** is the bilingual field companion that turns "I've heard of it" into "I can actually go." Every place is a dossier with a verified access point, a drive time, a gate window, a source grade and a Tamil name — so you know not just where it is, but whether you can get in, when, and on what evidence. Unlike Google Maps, Atlas Obscura and AllTrails, we do not stop at the pin.

### 6.3 The three-word wedge

**Dossiers, not pins.**

### 6.4 The emotional promise

**Go anyway. Know before you go.**

### 6.5 The category story

- **Google Maps** is the *where*.
- **Atlas Obscura** is the *wow*.
- **AllTrails** is the *how far*.
- **Wild Atlas** is the ***can I?***

That is a different question, a different dataset, and a different business.

---

## 7. The solution in one page

Every Wild Atlas record answers six questions:

1. **Where do I start?** The access point, not just the site coordinate.
2. **How do I get there?** Base town → access point road distance and drive time.
3. **What is the last mile?** Distance, time and surface from the access point to the site.
4. **When can I get in?** Opening window, closed days, season, permit, night-driving restrictions.
5. **Is it true?** Claim-level sources, A–D grades, fact/lore separation, verification date.
6. **Can I read it?** Authored Tamil and English, with Tamil search and toponyms.

The delivery surfaces:

- **Web app** — map, search, dossier pages, saved places, method page.
- **Telegram bot** — zero-install discovery and proximity digests, using live location the browser cannot access in the background.
- **Trip Pack** — cached dossiers, sources and precomputed drive times for offline use on the ghats.
- **B2B access data** — white-label dossiers and correction workflows for hotels, operators and destination teams.

The publication contract is enforced in code: a place cannot publish without sources, a reviewer, an access point, bilingual fields and a current verification date. A place cannot enter a recommendation if it is closed, hazardous, sacred-sensitive, or on a night-driving-ban road at night.

**The product is not a feed. It is a trust surface for a small, hand-researched corpus. The corpus is the moat. The app is the reading surface. Telegram is the delivery trick.**

---

## 8. Business model and revenue

### 8.1 The principle

> **Inspiration is the funnel. Utility is the revenue.**

The dossier stays free. Trust cannot be paywalled without destroying the reason people trust it. Revenue comes from the utility built on top of the trust: offline packs, access alerts, licensed data and destination services.

This is the AllTrails lesson, applied to a broader category. AllTrails does not charge for trail descriptions. It charges for offline maps, current conditions and safety alerts — and has more than a million paying subscribers.

### 8.2 Revenue streams

| # | Stream | Who pays | Price | Why they pay | Gross margin |
|---|---|---|---|---|---|
| 1 | **Explorer subscription** | Weekend travellers | **₹499/year** | Offline Trip Packs, access-change alerts, unlimited saves, Telegram digest | ~88% |
| 2 | **Field Pro subscription** | Serious travellers, photographers, guides | **₹1,499/year** | All corridors, offline map packs, GPX export, group planning, priority corrections | ~88% |
| 3 | **Access Licence** | Homestays, resorts, tour operators, car rentals | **From ₹15,000/year** per property/operator | White-label access widget, guest itineraries, bilingual dossiers, correction workflow | ~80% |
| 4 | **Destination contracts** | Tourism boards, district administrations, eco-tourism boards | **₹5–15 lakh/year** per region | Access audits, bilingual destination data, carrying-capacity dashboards, dispersion reporting | ~70% |
| 5 | **API / data licensing** | OTAs, navigation, mobility, insurance | **₹2–5 lakh/year + usage** | Verified access and drive-time data for their own products | ~90% |
| 6 | **Grants / awards** | Non-dilutive | Variable | Public-interest tourism, language access, safety, heritage | — |

**What is not for sale:**

- No paid ranking or sponsored pins.
- No removal of an inconvenient source.
- No dossier hidden behind a subscription.
- No unverified pin presented as a dossier.
- No booking commission that distorts the ranking.

That refusal is not a moral flourish. It is the commercial moat. The moment access data becomes advertising, it stops being access data.

### 8.3 Pricing logic

| Tier | Price | Anchor |
|---|---:|---|
| Free dossier access | ₹0 | Trust, SEO, word of mouth |
| Explorer | ₹499/year | Less than one tank of fuel for a weekend trip; impulse-priced |
| Field Pro | ₹1,499/year | Roughly half of AllTrails Plus; for people who travel monthly |
| Access Licence | ₹15,000+/year | A single avoided guest complaint or wasted transfer pays for it |
| Destination contract | ₹5–15 lakh/year | Cheaper than a single tourism campaign, and auditable |

The ₹1,399 figure already sketched in the product's plans page maps to the Field Pro tier. The mass-market Explorer tier at ₹499 is the volume engine. The two-tier structure protects both adoption and ARPU.

### 8.4 Unit economics

| Metric | Value | Note |
|---|---:|---|
| Blended ARPU | **₹650/year** | Mix of Explorer, Pro and B2B |
| Gross margin | **~85%** | Content is a fixed cost; hosting and payments are variable |
| Customer acquisition cost (blended) | **~₹100** | SEO, Telegram, referrals and partner placements |
| Lifetime (paid) | **~2.5 years** | Annual subscription with low churn once access alerts become habitual |
| LTV | **~₹1,380** | ARPU × gross margin × lifetime |
| LTV / CAC | **~13.8×** | Healthy for a content-led utility |
| CAC payback | **< 3 months** | Annual upfront payment |
| Content cost per dossier | **₹5,000–₹8,000** | Research, authoring, Tamil review, source capture |
| Re-verification cost per dossier | **₹800–₹1,500 / 90–180 days** | The ongoing moat expense |
| Break-even | **~1,200 subscribers or ~40 B2B accounts** | Before founder salaries |

### 8.5 Three-year base case

| | Year 1 | Year 2 | Year 3 |
|---|---:|---:|---:|
| Corridors | 1 (Coimbatore–Valparai–Topslip) | 5 | 10 |
| Published dossiers | 30 | 90 | 180 |
| Free users | 25,000 | 100,000 | 300,000 |
| Explorer subscribers | 800 | 5,000 | 17,000 |
| Field Pro subscribers | 100 | 800 | 2,500 |
| B2B access licences | 10 | 60 | 200 |
| Destination contracts | 1 | 3 | 8 |
| Subscription revenue | ₹5.5L | ₹36.9L | ₹1.22Cr |
| B2B + destination + API | ₹6.5L | ₹30L | ₹1.20Cr |
| **Total revenue** | **₹12.0L** | **₹66.9L** | **₹2.42Cr** |
| Content + re-verification | ₹2.8L | ₹10L | ₹22L |
| Team + marketing + tech | ₹3.0L | ₹42L | ₹1.05Cr |
| **Operating result** | **+₹6.2L** | **+₹14.9L** | **+₹1.15Cr** |

Assumptions are deliberately conservative: no advertising revenue, no booking commission, no sponsored placement, no paid acquisition at scale, no international tourists, and founder time excluded from the cost line. The model is designed to be believable, not impressive on a slide.

### 8.6 Upside case

If the playbook travels to 25 corridors across the Western Ghats and Tamil Nadu:

- 100,000 paying travellers at ₹599 blended = **₹6 crore**;
- 1,000 B2B accounts at ₹18,000 = **₹1.8 crore**;
- 25 destination contracts at ₹8 lakh = **₹2 crore**;
- API/data licensing = **₹1–2 crore**;

**~₹11–12 crore ARR**, with the same trust constraints and a stronger data moat.

---

## 9. Go-to-market

### Phase 0 — Prove the corridor (now)

- 11 published dossiers, 19 routed towns, 27 sources, 43 claims.
- Telegram bot, offline Trip Pack, bilingual search, map, dossier pages.
- 10/10 official evidence pages passing an automated check.
- **Goal:** a credible, end-to-end prototype that can be shown, audited and used.

### Phase 1 — Own the weekend (0–6 months)

- Expand to **30 dossiers** in the Coimbatore–Valparai–Topslip–Anaikatti corridor.
- Launch the **Explorer** tier at ₹499/year (free during beta, paid after).
- Ship access-change alerts and the Telegram proximity digest.
- Partner with **5 homestays and 2 local guides** for ground truth and distribution.
- Publish Tamil-first SEO pages for high-intent queries: *Siruvani falls timings*, *Valparai permit*, *Topslip safari*, *Monkey Falls access*.
- **Targets:** 25,000 free users, 900 paying, 10 B2B pilots.

### Phase 2 — Become the regional default (6–18 months)

- **90 dossiers** across 5 corridors.
- B2B access licence with 60 properties/operators.
- Destination pilot with one tourism/forest body: access audit + bilingual data + dashboard.
- Offline map packs and GPX export for Field Pro.
- **Targets:** 100,000 free users, 5,800 paying, ₹68L revenue.

### Phase 3 — License the layer (18–36 months)

- **180 dossiers** across 10 corridors in Tamil Nadu and the Western Ghats.
- API/data licensing to OTAs, mobility and insurance partners.
- Replicate the playbook in Kodaikanal, Munnar, Coorg, Chikmagalur and the Goa hinterland.
- **Targets:** 300,000 free users, 19,500 paying, ₹2.42Cr revenue.

### The growth loops

1. **Search loop:** bilingual dossier pages rank for high-intent access queries → free users → email/Telegram → paid Trip Pack.
2. **Trust loop:** user corrections → desk triage → re-verification → visible update → more trust → more corrections.
3. **Partner loop:** homestays and guides use the access widget → their guests arrive better prepared → they co-market → more users.
4. **Data loop:** more regions → more access data → more B2B licensing → more re-verification capacity → better data.
5. **Telegram loop:** zero-install bot → live location → proximity digest → shareable dossier cards → new users.

---

## 10. The moat

| # | Moat | Why it holds | Who could copy it |
|---|---|---|---|
| 1 | **Verified access data, maintained** | Requires ground truth, relationships and re-verification every 90–180 days. Google cannot reconstruct gate timings; AllTrails has no people here. | Nobody quickly. It is labour, not code. |
| 2 | **The discovery ledger** | An append-only record of when a place entered public awareness, which signals surfaced it, and what verification confirmed. Only exists if captured from day one. | Nobody, retrospectively. |
| 3 | **Tamil-language authority** | Toponym gazetteer, transliteration, Tamil editorial review and local source relationships. | A competitor with a Tamil team and 12+ months. |
| 4 | **Narrative provenance** | Fact/lore split, claim-level citations, source grades, visible verification dates — encoded in the schema and enforced by CI. | Anyone willing to do the unglamorous work. |
| 5 | **Regional density** | 150 excellent dossiers in one district beats 15,000 thin pins at the point of use. | A local team, slowly. |
| 6 | **Trust brand** | No sponsored placement, no paywalled facts, no inflated counts. | Hard to copy without giving up the ad model. |

The durable asset is not the app. It is the **corpus plus the verification cadence plus the language graph**. Code can be copied. A maintained record of reality cannot.

---

## 11. Impact

### 11.1 Safety

- Fewer travellers arriving at dusk on banned ghat roads.
- Fewer waterfall and wildlife incidents caused by missing last-mile information.
- Clearer permit and closed-day guidance.
- A visible "last verified" date instead of false certainty.

### 11.2 Local economy

- Disperses spending from Ooty/Valparai hotspots to smaller towns and villages.
- Gives homestays, guides and drivers a verified access story to sell.
- Extends stays by making the second and third stop legible.
- Creates a paid market for local research and verification work.

### 11.3 Language and inclusion

- Tamil-first dossiers for the majority of the region's travellers.
- Tamil search and toponyms, not machine translation.
- A durable digital record of local names, lore and access knowledge.

### 11.4 Culture and environment

- Access points instead of exact coordinates for restricted or sacred sites.
- Cultural-status fields and carrying-capacity notes.
- Emergence detection that catches rising places before they are damaged.
- A stewardship layer that social algorithms do not have.

### 11.5 Governance

- An auditable access record for tourism, forest and district teams.
- A correction workflow with a desk-triage trail.
- Bilingual destination data that can be licensed, cited and updated.

---

## 12. What is already built

This is not a concept deck. The prototype exists.

| What | Status |
|---|---|
| Published dossiers | **11** (including Siruvani, Valparai, Topslip, Anaikatti, Aliyar and Amaravathi) |
| Base towns with drive-time routes | **19** |
| Recorded sources | **27** (24 graded A/B) |
| Mapped claims | **43** |
| Town-to-place routes | **209** |
| Permit-required dossiers | **4** |
| Official pages passing evidence check | **10 / 10** |
| App surfaces | Map, search, dossier, method, trip pack, saved, plans, privacy, offline |
| Delivery | Telegram bot, PWA, service-worker dossier cache |
| Publication contract | Enforced by `publishable()` and `recommendable()` in code |
| Coordinate safety | Public DTOs expose access points, not restricted site coordinates |
| Scout pipeline | Harvest → extract → cluster → novelty → score, for emerging-place detection |
| Tests | Unit tests, content checks, source checks, banned-copy checks, plan coverage, CI |

The honest boundary: the corpus is **11 dossiers**, not 150. Every published record is `SOURCED` by desk review, not field audit. The product says so in the UI. That honesty is part of the brand.

---

## 13. Risks and how they are handled

| Risk | Why it matters | Mitigation |
|---|---|---|
| **Content cost and slowness** | Verification is labour-intensive and does not scale like scraping | Corridor-by-corridor playbook; local researchers; paid re-verification; B2B/destination contracts fund the work |
| **Access data changes** | A closed gate can reopen; a road can wash out | 90–180 day re-verification; visible date; user corrections; confidence states |
| **Incumbent response** | Google or AllTrails could add access fields | They are structurally disincentivised from hyper-local labour; our moat is the corpus, language and trust, not the feature |
| **Monetisation resistance** | Travellers expect free travel content | Free dossiers; pay for offline utility and alerts; B2B licensing; price anchored to a tank of fuel |
| **Safety and legal liability** | Access advice can be wrong or consequential | Source-graded claims, explicit limits, no guarantees, coordinate safety, disclaimers, correction workflow |
| **Seasonality** | Monsoon and summer peaks | B2B contracts; seasonal content; diaspora and local users; off-season maintenance |
| **Cultural sensitivity** | Publishing sacred or restricted sites can cause harm | Cultural-status gating; access point not site; no recommendation for sensitive sites; community review |
| **Founder bandwidth** | Solo build | Narrow wedge; automated checks; repeatable templates; partner editors |

---

## 14. Why this wins

Award juries tend to score five things. Wild Atlas maps to each:

| Criterion | How Wild Atlas scores |
|---|---|
| **Real problem, sharply framed** | "Discovery is solved; access is not." A universal traveller pain, made specific and measurable in one region. |
| **Evidence, not assertion** | Competitor teardowns, zero-coverage findings, official visit data, 27 sources, 43 claims, 10/10 evidence checks. |
| **Working proof** | A live bilingual PWA with map, search, dossiers, Telegram, offline packs and a code-enforced publishing contract. |
| **Defensible business** | Free trust layer + paid utility + B2B licensing; 85% gross margin; 13.8× LTV/CAC; three-year model. |
| **Impact beyond revenue** | Safety, Tamil inclusion, cultural protection, local economic dispersion, sustainable tourism. |
| **Scalable playbook** | One corridor → five → ten → 25. The corpus, cadence and language graph travel; the trust brand compounds. |

The one-line award pitch:

> **4.29 billion visits a year. One unanswered question: can I actually get in? Wild Atlas is the trust layer that answers it — starting with the Western Ghats, in Tamil and English, one sourced dossier at a time.**

---

## 15. Appendix: sources and evidence

| Claim | Source |
|---|---|
| India domestic tourist visits, 2025: 4.29 billion | Ministry of Tourism, India Tourism Statistics 2026 (state visits, Sep 2026); includes Kumbh Mela; visits are not unique people |
| Tamil Nadu domestic visits, 2025: 362.9 million; +18.3% | Tamil Nadu Tourism statistics; Lok Sabha Starred Question No. 118, answered 27 July 2026 |
| Coimbatore district domestic visits, 2024: 15.3 million | Times of India, "Coimbatore an emerging tourism hub," 16 April 2025; Tamil Nadu Tourism district data |
| Nilgiris ~3 million tourists/year; Ooty boat house 1.97 million in 2025 | The Hindu, 3 January 2025; Nilgiris District Decarbonisation Action Plan; Dinamalar / DT Next, January 2026 |
| India experiential travel ~$45B by 2027; 60%+ bookings from 18–35 | WanderOn / ETTravelWorld, 11 June 2025 |
| India adventure tourism $19.5B (2025) → $86.4B (2033), 20.9% CAGR | Grand View Research, India Adventure Tourism Market Outlook, 2026–2033 |
| AllTrails 100M members, 1M+ paid, Plus $35.99/yr, Peak $79.99/yr | AllTrails press release, 25 August 2026; AllTrails plans page; TechCrunch, 12 May 2025 |
| Atlas Obscura Gass Forest Museum is an unpublished stub | Wild Atlas competitor research, 25 November 2026 (captured page) |
| AllTrails has zero trail pins across Coimbatore–Anaimalai–Valparai | Wild Atlas competitor research, 25 November 2026 (captured map) |
| OpenStreetMap bbox returns zero waterfalls | Live Overpass query, 25 November 2026 |
| Zafari 100+ installs | Google Play listing, captured 25 November 2026 |
| Wild Atlas corpus metrics (11 dossiers, 19 towns, 27 sources, 43 claims) | `docs/STATUS.md`, 7 December 2026; live database |

**Note on numbers.** Visit counts are not unique travellers. The TAM/SAM/SOM model applies explicit assumptions to translate visits into addressable paid users; those assumptions are conservative and should be re-validated with primary research before fundraising. The product's own metrics are reported honestly, including the small corpus and the desk-review (not field-audit) status.

---

*Prepared for award and pitch submissions. The strongest version of this story is not "we built another travel app." It is: we found the one layer of travel that nobody is paid to verify, and we made it the product.*
