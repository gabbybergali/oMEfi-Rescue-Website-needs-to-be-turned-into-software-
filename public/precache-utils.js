/**
 * Offline Map Pre-Caching Utility
 * Generates and caches map tiles for offline access
 */

const CACHE_NAME = 'ph-map-tiles-v1';

/**
 * Get all tile coordinates within bounds for a specific zoom level
 * Uses Web Mercator projection
 */
function getTileCoordinates(zoomLevel, minLat, maxLat, minLng, maxLng) {
  function deg2tile(lat, lng, zoom) {
    const n = Math.pow(2, zoom);
    const x = Math.floor(((lng + 180) / 360) * n);
    const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
    return { x, y };
  }

  const topLeft = deg2tile(maxLat, minLng, zoomLevel);
  const bottomRight = deg2tile(minLat, maxLng, zoomLevel);

  const tiles = [];
  for (let x = topLeft.x; x <= bottomRight.x; x++) {
    for (let y = topLeft.y; y <= bottomRight.y; y++) {
      tiles.push({ z: zoomLevel, x, y });
    }
  }
  return tiles;
}

/**
 * Build tile URL for CARTO basemap
 */
function getTileUrl(z, x, y) {
  const subdomains = ['a', 'b', 'c', 'd'];
  const subdomain = subdomains[Math.floor(Math.random() * subdomains.length)];
  return `https://${subdomain}.basemaps.cartocdn.com/light_all/${z}/${x}/${y}.png`;
}

/**
 * Pre-cache tiles for specified region and zoom levels
 * @param {number} minZoom - Starting zoom level
 * @param {number} maxZoom - Ending zoom level
 * @param {object} bounds - {minLat, maxLat, minLng, maxLng}
 * @param {function} onProgress - Callback for progress updates
 */
async function precacheTiles(minZoom, maxZoom, bounds, onProgress) {
  const cache = await caches.open(CACHE_NAME);
  let totalTiles = 0;
  let cachedCount = 0;
  let failedCount = 0;

  // Calculate total tiles for progress
  for (let z = minZoom; z <= maxZoom; z++) {
    const tiles = getTileCoordinates(z, bounds.minLat, bounds.maxLat, bounds.minLng, bounds.maxLng);
    totalTiles += tiles.length;
  }

  // Cache tiles level by level
  for (let z = minZoom; z <= maxZoom; z++) {
    const tiles = getTileCoordinates(z, bounds.minLat, bounds.maxLat, bounds.minLng, bounds.maxLng);
    
    for (const tile of tiles) {
      try {
        const url = getTileUrl(tile.z, tile.x, tile.y);
        const response = await fetch(url);
        
        if (response.ok) {
          await cache.put(url, response.clone());
          cachedCount++;
        } else {
          failedCount++;
        }
      } catch (error) {
        failedCount++;
      }

      // Progress update every 10 tiles
      if ((cachedCount + failedCount) % 10 === 0) {
        onProgress?.({
          cached: cachedCount,
          failed: failedCount,
          total: totalTiles,
          percentage: Math.round(((cachedCount + failedCount) / totalTiles) * 100),
        });
      }
    }

    // Small delay between zoom levels to avoid overwhelming the network
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return {
    success: cachedCount,
    failed: failedCount,
    total: totalTiles,
  };
}

/**
 * Pre-cache Nabua, Camarines Sur region at high zoom levels (13-16) for street view
 * Covers the entire municipality area including all barangays and rural areas
 */
async function precacheNabuaStreetView() {
  const bounds = {
    minLat: 13.20,    // Southernmost barangays (San Miguel, San Roque)
    maxLat: 13.75,    // Northernmost barangays (Angustia, La Purisima)
    minLng: 123.10,   // Westernmost areas (rivers and coastal)
    maxLng: 123.55,   // Easternmost barangays (San Antonio, San Francisco)
  };

  try {
    console.log('Starting full Nabua, Camarines Sur offline cache (including all rural areas)...');
    const result = await precacheTiles(13, 16, bounds, (progress) => {
      console.log(`Caching Nabua: ${progress.cached}/${progress.total} tiles (${progress.percentage}%)`);
    });
    console.log(`Nabua cache complete: ${result.success} cached, ${result.failed} failed`);
    return result;
  } catch (error) {
    console.error('Nabua cache failed:', error);
    return null;
  }
}

// Export for use in app
window.precacheUtils = {
  precacheTiles,
  precacheNabuaStreetView,
};
