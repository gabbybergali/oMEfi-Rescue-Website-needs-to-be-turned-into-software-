// Service Worker for offline map tile caching
const CACHE_NAME = 'ph-map-tiles-v1';
const TILE_CACHE = 'map-tiles';

// Nabua, Camarines Sur bounds for priority caching
const NABUA_BOUNDS = {
  minLat: 13.30,
  maxLat: 13.65,
  minLng: 123.15,
  maxLng: 123.50,
};

function isNabuaTile(url) {
  try {
    const urlObj = new URL(url);
    const parts = urlObj.pathname.split('/');

    if (parts.length >= 4) {
      const z = parseInt(parts[parts.length - 3]);
      const x = parseInt(parts[parts.length - 2]);
      const y = parseInt(parts[parts.length - 1].split('.')[0]);

      // Convert tile coordinates back to lat/lng to check if in Nabua bounds
      const n = Math.pow(2, z);
      const lon = (x / n) * 360 - 180;
      const lat_rad = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n)));
      const lat = lat_rad * 180 / Math.PI;

      // Check if tile is within Nabua bounds
      return lat >= NABUA_BOUNDS.minLat && lat <= NABUA_BOUNDS.maxLat &&
             lon >= NABUA_BOUNDS.minLng && lon <= NABUA_BOUNDS.maxLng &&
             z >= 13 && z <= 16; // Street-level zoom
    }
  } catch (e) {
    return false;
  }
  return false;
}

function isPhilippinesTile(url) {
  try {
    const urlObj = new URL(url);
    const parts = urlObj.pathname.split('/');
    
    if (parts.length >= 4) {
      const z = parseInt(parts[parts.length - 3]);
      const x = parseInt(parts[parts.length - 2]);
      const y = parseInt(parts[parts.length - 1].split('.')[0]);
      
      // Only cache tiles for zoom levels 6-19 for full detail
      if (z < 6 || z > 19) return false;
      
      // Simple check - if it looks like a tile URL, cache it
      return !isNaN(z) && !isNaN(x) && !isNaN(y);
    }
  } catch (e) {
    return false;
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(() => {
      self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((cacheName) => cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      );
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  
  // Only handle tile requests and same-origin requests
  if (!request.url.includes('tile') && !request.url.startsWith(self.location.origin)) {
    return;
  }

  // For tile requests, prioritize Nabua tiles for caching
  if (isNabuaTile(request.url) || isPhilippinesTile(request.url)) {
    event.respondWith(
      caches.match(request).then((response) => {
        if (response) {
          return response;
        }

        return fetch(request).then((response) => {
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }

          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            // Always cache Nabua tiles, cache other Philippine tiles with lower priority
            if (isNabuaTile(request.url)) {
              cache.put(request, responseToCache);
            } else {
              // Cache other tiles but with a small delay to prioritize Nabua tiles
              setTimeout(() => cache.put(request, responseToCache), 100);
            }
          });

          return response;
        }).catch(() => {
          // Return offline placeholder if available
          return caches.match(request);
        });
      })
    );
  }
});
