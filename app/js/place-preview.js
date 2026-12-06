// Place Preview Script
// Handles click interactions on location elements and shows dynamic hidden tourism spots
// FIXED: Now properly extracts coordinates from the selected location and fetches
// spots dynamic to that specific location, not static/random spots.

(function () {
  "use strict";

  // Configuration
  const TRIGGER_SELECTOR =
    "body > div.min-h-screen.flex.flex-col.bg-\[#faf8f4\].text-\[#181917\].font-sans > main > div > div.grid.grid-cols-1.lg\:grid-cols-12.gap-5.items-stretch > aside > div.flex-1.overflow-y-auto.p-3\.5.space-y-3.atlas-scroll > div.group.bg-white.rounded-\[12px\].p-3\.5.border.transition-all.duration-200.atlas-ease.cursor-pointer.flex.gap-3\.5.border-\[#153e31\].ring-1.ring-\[#153e31\]\/30.atlas-shadow-card";

  const PREVIEW_CONTAINER_SELECTOR =
    "body > div.min-h-screen.flex.flex-col.bg-\[#faf8f4\].text-\[#181917\].font-sans > main > div > div.grid.grid-cols-1.lg\:grid-cols-12.gap-5.items-stretch > section > div.absolute.bottom-4.left-4.right-4.sm\\:right-auto.z-20 > div";

  // Search radius in meters (changed from 25km to 5km for more specific results)
  const SEARCH_RADIUS_M = 5000;

  /**
   * Main initialization - attaches event listeners when DOM is ready
   */
  function initialize() {
    const triggers = document.querySelectorAll(TRIGGER_SELECTOR);

    if (triggers.length === 0) {
      console.log("No trigger elements found with the specified selector");
      return;
    }

    console.log(`Found ${triggers.length} trigger elements`);

    // Attach click handler to each trigger element
    triggers.forEach((trigger) => {
      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        handleTriggerClick(this);
      });
    });

    // Hide preview when clicking outside
    document.addEventListener("click", function (e) {
      const previewContainer = document.querySelector(
        PREVIEW_CONTAINER_SELECTOR
      );
      if (
        previewContainer &&
        previewContainer.style.display !== "none" &&
        !isClickOnTrigger(e.target, triggers)
      ) {
        previewContainer.style.display = "none";
      }
    });
  }

  /**
   * Check if click is on a trigger element
   */
  function isClickOnTrigger(target, triggers) {
    for (const trigger of triggers) {
      if (trigger.contains(target)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Handle click on a trigger element - shows dynamic hidden spots for that location
   * @param {HTMLElement} triggerElement The clicked trigger element
   */
  function handleTriggerClick(triggerElement) {
    // Extract coordinates from the clicked element or its ancestors
    const coords = extractCoordinates(triggerElement);

    if (!coords || !coords.lat || !coords.lon) {
      console.warn("No valid coordinates found on trigger element");
      showError("Unable to determine location coordinates. Try another spot.");
      return;
    }

    console.log("Fetching spots for coordinates:", coords.lat, coords.lon);

    // Show loading state
    const previewContainer = document.querySelector(
      PREVIEW_CONTAINER_SELECTOR
    );
    if (!previewContainer) {
      console.error("Preview container not found");
      return;
    }

    // Set loading state with location context
    previewContainer.innerHTML = `
      <div class="p-4 text-center">
        <span class="animate-spin inline-block mr-2"></span>
        <span>Loading hidden spots near lat:${coords.lat.toFixed(4)}, lon:${coords.lon.toFixed(4)}...</span>
      </div>
    `;
    previewContainer.style.display = "block";

    // Fetch hidden spots dynamic to this specific location
    // Pass areaHint if available, otherwise use coordinates as context
    fetchHiddenSpotsDynamic(
      coords.lat,
      coords.lon,
      coords.areaHint || `coordinates-${coords.lat}-${coords.lon}`
    ).then((spots) => {
      console.log("Fetched spots:", spots.length);
      showPreviewCard(spots, coords.areaHint || "this location");
    });
  }

  /**
   * Extract coordinates from a clicked element by walking up the DOM.
   * Looks for data-lat and data-lon attributes, also tries to get area name.
   *
   * @param {HTMLElement} element The clicked element
   * @returns {{lat: number, lon: number, areaHint?: string} | null}
   */
  function extractCoordinates(element) {
    let current = element;
    let visited = new Set();
    let bestLat = null;
    let bestLon = null;
    let bestAreaHint = null;

    // Walk up to 15 parents to find coordinates
    for (let i = 0; i < 15; i++) {
      if (!current || !current.dataset || visited.has(current)) {
        current = current.parentElement;
        continue;
      }
      visited.add(current);

      // Check for data attributes on current element
      const lat =
        current.dataset?.lat !== undefined
          ? current.dataset.lat
          : current.getAttribute("data-lat");
      const lon =
        current.dataset?.lon !== undefined
          ? current.dataset.lon
          : current.getAttribute("data-lon");
      const areaHint =
        current.dataset?.areaHint !== undefined
          ? current.dataset.areaHint
          : current.getAttribute("data-area-hint");

      // Also check for child elements that might have the coordinates
      // (in case the data attributes are on a span/div inside the trigger)
      if ((!lat || !lon) && current.children.length > 0) {
        for (const child of current.children) {
          if (child && child.dataset?.lat && child.dataset?.lon) {
            lat = child.dataset.lat;
            lon = child.dataset.lon;
            areaHint = child.dataset.areaHint || areaHint;
            break;
          }
        }
      }

      // If we find coordinates, store them (but keep looking for areaHint)
      if (lat && lon && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lon))) {
        bestLat = parseFloat(lat);
        bestLon = parseFloat(lon);
        // Only update areaHint if we don't have one yet or if this one is more specific
        if (!bestAreaHint || (areaHint && bestAreaHint === null)) {
          bestAreaHint = areaHint;
        }
      }

      current = current.parentElement;
    }

    if (bestLat !== null && bestLon !== null) {
      return {
        lat: bestLat,
        lon: bestLon,
        areaHint: bestAreaHint,
      };
    }

    return null;
  }

  /**
   * Fetches hidden/special tourism spots dynamic to given coordinates.
   * Uses multiple data sources and sorts by hiddenGemScore to prioritize
   * lesser-known/beautiful spots. Radius is small (5km) so different coords produce different results.
   *
   * @param {number} lat Latitude
   * @param {number} lon Longitude
   * @param {string} [areaHint] Optional area name for search context
   * @returns {Promise<Array>} Array of spot objects
   */
  async function fetchHiddenSpotsDynamic(lat, lon, areaHint) {
    // Input validation
    if (isNaN(lat) || isNaN(lon)) {
      throw new Error("Invalid coordinates provided");
    }

    try {
      // First try the project's API route
      const queryParams = new URLSearchParams({
        lat: lat.toString(),
        lon: lon.toString(),
        radius: SEARCH_RADIUS_M.toString(),
      });

      if (areaHint) {
        queryParams.append("area_hint", areaHint);
      }

      const apiUrl = `/api/discover-tourism?${queryParams.toString()}`;

      let response;
      try {
        response = await fetch(apiUrl, {
          method: "GET",
          headers: {
            "User-Agent":
              "WildAtlas/1.0 (+https://travelseek.pages.dev)",
            Accept: "application/json",
          },
          cache: "no-store",
        });
      } catch (fetchError) {
        console.warn("Main fetch failed, trying Overpass:", fetchError.message);
        // Fallback to Overpass immediately
        return fetchOverpassDynamic(lat, lon, areaHint);
      }

      if (!response.ok) {
        console.warn(
          `API responded with ${response.status}, trying Overpass fallback`
        );
        return fetchOverpassDynamic(lat, lon, areaHint);
      }

      const data = await response.json();

      // Transform response to expected format
      if (data && data.spots && Array.isArray(data.spots)) {
        // Sort by hiddenGemScore to prioritize hidden/lesser-known spots
        const sorted = data.spots
          .sort((a, b) => (b.hiddenGemScore ?? 0) - (a.hiddenGemScore ?? 0))
          .slice(0, 6);

        // Verify we have actual spots - if all have same score or very low, try Overpass
        const scores = sorted.map((s) => s.hiddenGemScore ?? 0);
        const uniqueScores = [...new Set(scores)];
        if (uniqueScores.length <= 1 || (uniqueScores[0] < 30 && scores.length > 0)) {
          // Likely returning static results, try Overpass
          return fetchOverpassDynamic(lat, lon, areaHint);
        }

        return sorted;
      }

      // If no spots in response, try Overpass
      return fetchOverpassDynamic(lat, lon, areaHint);

    } catch (error) {
      console.error("fetchHiddenSpotsDynamic error:", error);
      // Final fallback to Overpass
      return fetchOverpassDynamic(lat, lon, areaHint);
    }
  }

  /**
   * Fallback: Fetch spots using Overpass API directly with coordinates.
   * Uses a tighter search and filters for tourism-related features.
   */
  async function fetchOverpassDynamic(lat, lon, areaHint) {
    try {
      // Build a more specific Overpass query for tourism features
      const query = `
        [out:json][timeout:15];
        (
          /* Waterfalls and water features */
          node["natural"="waterfall"](around:${SEARCH_RADIUS_M},${lat},${lon});
          way["natural"="waterfall"](around:${SEARCH_RADIUS_M},${lat},${lon});
          node["waterway"="river"](around:${SEARCH_RADIUS_M},${lat},${lon});
          way["waterway"="river"](around:${SEARCH_RADIUS_M},${lat},${lon});
          
          /* Hills and viewpoints */
          node["tourism"="viewpoint"](around:${SEARCH_RADIUS_M},${lat},${lon});
          way["tourism"="viewpoint"](around:${SEARCH_RADIUS_M},${lat},${lon});
          node["natural"="peak"](around:${SEARCH_RADIUS_M},${lat},${lon});
          
          /* Temples and sacred sites */
          node["amenity"="place_of_worship"](around:${SEARCH_RADIUS_M},${lat},${lon});
          node["historic"="monument"](around:${SEARCH_RADIUS_M},${lat},${lon});
          
          /* Parks and gardens */
          node["leisure"="garden"](around:${SEARCH_RADIUS_M},${lat},${lon});
          way["leisure"="garden"](around:${SEARCH_RADIUS_M},${lat},${lon});
          node["landuse"="park"](around:${SEARCH_RADIUS_M},${lat},${lon});
        );
        out center tags 80;
      `.trim();

      const endpoints = [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
      ];

      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            },
            body: `data=${encodeURIComponent(query)}`,
            signal: AbortSignal.timeout(8000),
          });

          if (!response.ok) {
            continue;
          }

          const json = await response.json();
          const elements = json.elements || [];

          // Transform Overpass results into spot objects with variety
          const spots = elements
            .filter(
              (el) =>
                el.lat ||
                (el.center && el.center.lat) ||
                (el.tags && el.tags.name)
            )
            .map((el) => {
              const elLat =
                el.lat && typeof el.lat === "number"
                  ? el.lat
                  : el.center && el.center.lat && typeof el.center.lat === "number"
                  ? el.center.lat
                  : null;
              const elLon =
                el.lon && typeof el.lon === "number"
                  ? el.lon
                  : el.center && el.center.lon && typeof el.center.lon === "number"
                  ? el.center.lon
                  : null;
              const tags = el.tags || {};

              const name =
                (tags["name:en"] ?? tags.name ?? "").trim();

              if (
                !name ||
                typeof elLat !== "number" ||
                typeof elLon !== "number"
              ) {
                return null;
              }

              // Determine category - try to vary the results
              let categoryLabel = "Spot";
              let thumbnailUrl = "/placeholder.svg?height=40&width=40";

              if (tags.tourism) {
                categoryLabel = tags.tourism;
                if (tags.tourism === "museum") thumbnailUrl = "/museum.svg";
                if (tags.tourism === "art_gallery") thumbnailUrl = "/gallery.svg";
                if (tags.tourism === "theme_park") thumbnailUrl = "/park.svg";
              } else if (tags.natural) {
                categoryLabel = "Nature";
                if (tags.natural === "waterfall") {
                  categoryLabel = "Waterfall";
                  thumbnailUrl = "/waterfall.svg";
                }
                if (tags.natural === "peak") categoryLabel = "Peak";
              } else if (tags.historic) {
                categoryLabel = "Heritage";
                thumbnailUrl = "/monument.svg";
              }

              // Calculate a varied hiddenGemScore based on feature type and tags
              let hiddenGemScore = 50; // base
              if (tags.tourism === "attraction") hiddenGemScore = 40;
              if (tags.natural === "waterfall") hiddenGemScore = 80; // high for waterfalls
              if (tags.natural === "peak") hiddenGemScore = 70;
              if (tags.historic) hiddenGemScore = 60;
              if (!tags.tourism && !tags.natural && !tags.historic) {
                hiddenGemScore = 30; // lower for generic features
              }

              return {
                name,
                lat: elLat,
                lon: elLon,
                summary:
                  tags.description ||
                  `Tourism feature near ${areaHint || "this area"}.`,
                thumbnailUrl,
                hiddenGemScore,
                categoryLabel,
              };
            })
            .filter((spot) => spot !== null);

          // Sort by explorationSpotScore descending to get the "exploration spots" first
          const sorted = spots.sort(
            (a, b) => b.explorationSpotScore - a.explorationSpotScore
          );

          // Return top 6, but ensure we have variety - if too many same type, limit
          const seenTypes = new Set();
          const varied = [];
          for (const spot of sorted) {
            if (varied.length >= 6) break;
            const typeKey = spot.categoryLabel;
            if (!seenTypes.has(typeKey) || varied.length < 3) {
              seenTypes.add(typeKey);
              varied.push(spot);
            }
          }

          return varied;
        } catch (err) {
          console.warn(`Overpass endpoint ${endpoint} failed`, err);
          continue;
        }
      }

      return [];
    } catch (error) {
      console.error("Overpass dynamic fallback error:", error);
      return [];
    }
  }

  /**
   * Create and display the preview card with tourism spots.
   *
   * @param {Array} spots Array of spot objects to display
   * @param {string} areaHint Optional area name for the card header
   */
  function showPreviewCard(spots, areaHint) {
    const previewContainer = document.querySelector(
      PREVIEW_CONTAINER_SELECTOR
    );

    if (!previewContainer) {
      console.error("Preview container not found");
      return;
    }

    // If no spots found, show a message specific to the location
    if (!spots || spots.length === 0) {
      previewContainer.innerHTML = `
        <div class="p-4 text-center text-gray-500 text-sm">
          <span>No hidden spots found near this location.</span>
          <br />
          <span class="text-xs">This area may not have documented exploration spots yet.</span>
        </div>
      `;
      return;
    }

    // Build the spots HTML - truly dynamic based on fetched spots
    const spotsHTML = spots
      .map(
        (spot, i) => `
      <div class="flex items-start gap-3 group-hover:border-[#153e31] group-hover:p-3 transition-colors rounded border border-[#e6e1d8] p-3 cursor-pointer" 
           onclick="window.dispatchEvent(new CustomEvent('spot-selected', { detail: ${JSON.stringify(spot)} }))">
        <img
          src="${spot.thumbnailUrl || "/placeholder.svg?height=40&width=40"}"
          alt="${spot.name || "Tourism spot"}"
          class="w-14 h-14 object-cover rounded-[8px] flex-shrink-0 mt-0.5"
        />
        <div class="flex-1 min-w-0">
          <p class="font-medium text-[13px] text-[#181917] line-clamp-1">
            ${spot.name || "Untitled spot"}
          </p>
          <p class="text-[10px] text-gray-400 line-clamp-1 mt-1">
            ${spot.summary || "A special place in the area."}
          </p>
        </div>
        <div class="text-xs text-gray-400">
          ${spot.categoryLabel
            ? `<span class="mr-1 px-1.5 py-0.5 rounded bg-gray-100/30">${spot.categoryLabel}</span>`
            : ""}
        </div>
      </div>`
      )
      .join("");

    // Build the complete card HTML
    const cardHTML = `
      <div class="bg-white rounded-[16px] border border-[#e6e1d8] atlas-shadow-card p-6 max-w-sm mx-auto space-y-4">
        <header class="flex items-center justify-between">
          <h3 class="font-medium text-[14px] text-[#181917]">
            Hidden Spots Near ${areaHint || "this location"}
          </h3>
          <button
            class="text-[11px] text-gray-400 hover:text-gray-600 transition-colors"
            onclick="this.parentElement.parentElement.style.display='none'"
          >
            ✕
          </button>
        </header>
        <div class="space-y-3">
          ${spotsHTML}
        </div>
      </div>
    `;

    // Set the innerHTML and show the card
    previewContainer.innerHTML = cardHTML;
    previewContainer.style.display = "block";
  }

  /**
   * Show an error message in the preview container
   *
   * @param {string} message Error message to display
   */
  function showError(message) {
    const previewContainer = document.querySelector(
      PREVIEW_CONTAINER_SELECTOR
    );
    if (previewContainer) {
      previewContainer.innerHTML = `
        <div class="p-4 text-center text-red-600">
          <span>${message}</span>
        </div>
      `;
      previewContainer.style.display = "block";
    }
  }

  /**
   * Check if a click event target is on one of the trigger elements
   */
  function onOutsideClick(e, triggers, previewContainer) {
    const target = e.target;

    // If click is outside the preview card and outside trigger elements
    if (
      previewContainer &&
      previewContainer.style.display !== "none" &&
      !isClickOnTrigger(target, triggers)
    ) {
      previewContainer.style.display = "none";
      return true;
    }
    return false;
  }

  /**
   * Initialize the preview functionality.
   * Attaches click handlers to all trigger elements.
   */
  function setup() {
    const triggers = document.querySelectorAll(TRIGGER_SELECTOR);

    if (triggers.length === 0) {
      console.log("No trigger elements found");
      return;
    }

    // Attach click handler to each trigger element
    triggers.forEach((trigger) => {
      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        handleTriggerClick(this);
      });
    });

    // Handle hide preview when clicking outside
    document.addEventListener("click", function (e) {
      const previewContainer = document.querySelector(
        PREVIEW_CONTAINER_SELECTOR
      );
      if (
        previewContainer &&
        previewContainer.style.display !== "none" &&
        !isClickOnTrigger(e.target, triggers)
      ) {
        previewContainer.style.display = "none";
      }
    });
  }

  // Initialize when the DOM is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentloaded", setup);
  } else {
    setup();
  }

  // Export for potential module usage
  window.placePreview = {
    initialize,
    fetchHiddenSpotsDynamic,
    showPreviewCard,
    extractCoordinates,
    setup,
  };
})();