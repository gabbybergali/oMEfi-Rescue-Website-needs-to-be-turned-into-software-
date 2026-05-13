#!/usr/bin/env node

/**
 * Pre-cache Nabua, Camarines Sur tiles for offline deployment
 * Run this script before building/deploying the app
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Nabua municipality bounds (covers all barangays and rural areas)
const NABUA_BOUNDS = {
  minLat: 13.30,    // Southern areas
  maxLat: 13.65,    // Northern areas
  minLng: 123.15,   // Western areas
  maxLng: 123.50,   // Eastern areas
};

const ZOOM_LEVELS = [14, 15, 16]; // Focus on higher zoom levels for street detail

/**
 * Convert lat/lng to tile coordinates
 */
function latLngToTile(lat, lng, zoom) {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * n);
  return { x, y };
}

/**
 * Get all tile coordinates within bounds
 */
function getTileCoordinates(zoomLevel) {
  const topLeft = latLngToTile(NABUA_BOUNDS.maxLat, NABUA_BOUNDS.minLng, zoomLevel);
  const bottomRight = latLngToTile(NABUA_BOUNDS.minLat, NABUA_BOUNDS.maxLng, zoomLevel);

  const tiles = [];
  for (let x = topLeft.x; x <= bottomRight.x; x++) {
    for (let y = topLeft.y; y <= bottomRight.y; y++) {
      tiles.push({ z: zoomLevel, x, y });
    }
  }
  return tiles;
}

/**
 * Generate tile URLs for CARTO basemap
 */
function generateTileUrls() {
  const allUrls = [];
  const subdomains = ['a', 'b', 'c', 'd'];

  ZOOM_LEVELS.forEach(zoom => {
    const tiles = getTileCoordinates(zoom);
    tiles.forEach(tile => {
      subdomains.forEach(subdomain => {
        const url = `https://${subdomain}.basemaps.cartocdn.com/light_all/${tile.z}/${tile.x}/${tile.y}.png`;
        allUrls.push(url);
      });
    });
  });

  return allUrls;
}

/**
 * Create a service worker cache manifest
 */
function createCacheManifest(urls) {
  const manifest = `// Auto-generated Nabua tile cache manifest
// Generated on: ${new Date().toISOString()}
// Total tiles: ${urls.length}

const NABUA_TILE_URLS = [
${urls.map(url => `  "${url}"`).join(',\n')}
];

export { NABUA_TILE_URLS };
`;

  const manifestPath = path.join(__dirname, 'nabua-cache-manifest.js');
  fs.writeFileSync(manifestPath, manifest);
  console.log(`✅ Created cache manifest: ${manifestPath}`);
  console.log(`📊 Total tiles to cache: ${urls.length}`);
}

/**
 * Update service worker to pre-cache Nabua tiles
 */
function updateServiceWorker() {
  const swPath = path.join(__dirname, 'public', 'sw.js');
  let swContent = fs.readFileSync(swPath, 'utf8');

  // Add pre-cache installation
  const preCacheCode = `
// Pre-cache Nabua tiles on service worker install
const NABUA_TILE_URLS = [
  // This will be populated by the build script
  // Run: node scripts/precache-nabua.js
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) => {
        console.log('Pre-caching ${NABUA_TILE_URLS.length} Nabua tiles...');
        return cache.addAll(NABUA_TILE_URLS);
      }),
      caches.open(CACHE_NAME).then(() => {
        self.skipWaiting();
      })
    ])
  );
});`;

  // Replace the existing install event listener
  const installRegex = /self\.addEventListener\('install', \(event\) => \{[\s\S]*?\}\);/;
  swContent = swContent.replace(installRegex, preCacheCode);

  fs.writeFileSync(swPath, swContent);
  console.log('✅ Updated service worker with pre-cache logic');
}

/**
 * Main execution
 */
function main() {
  console.log('🏗️  Pre-caching Nabua, Camarines Sur tiles for offline deployment...');
  console.log('📍 Coverage: All barangays and rural areas');
  console.log('🔍 Zoom levels: 13-16 (street view with buildings)');

  console.log('📊 Calculating tile coordinates...');
  const urls = generateTileUrls();
  console.log(`📊 Generated ${urls.length} tile URLs`);

  console.log('📝 Creating cache manifest...');
  createCacheManifest(urls);

  console.log('🔧 Updating service worker...');
  updateServiceWorker();

  console.log('✅ Pre-cache setup complete!');
  console.log('📝 Next steps:');
  console.log('   1. Run: npm run build');
  console.log('   2. Deploy the built app');
  console.log('   3. Nabua tiles will be cached on first load');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}