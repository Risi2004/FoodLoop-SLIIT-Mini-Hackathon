/**
 * Driving time between two points from the public OSRM router (free, no key),
 * with a straight-line estimate when it is slow, down or disabled.
 * Results are cached, since the same donor/receiver pairs come up repeatedly.
 */
const { haversineKm } = require('../utils/geo');

const ENDPOINT = 'https://router.project-osrm.org/route/v1/driving';
const TIMEOUT_MS = 4000;
const MAX_CACHE_ENTRIES = 500;
// Roads wind: a straight line is roughly 1.35x shorter than the drive in a city
const ROAD_FACTOR = 1.35;
const CITY_SPEED_KMH = 25;

const cache = new Map();

function isDisabled() {
  return String(process.env.ROUTING_DISABLED || '').toLowerCase() === 'true';
}

/** Rough minutes for a drive of `km` straight-line kilometres. */
function estimateMinutes(km) {
  if (km == null) return null;
  return Math.max(1, Math.round(((km * ROAD_FACTOR) / CITY_SPEED_KMH) * 60));
}

function cacheKey(a, b) {
  const r = (n) => n.toFixed(4);
  return `${r(a.lat)},${r(a.lng)};${r(b.lat)},${r(b.lng)}`;
}

/**
 * @returns {Promise<{ minutes: number, km: number, source: 'road' | 'estimate' } | null>}
 *   null only when a point is missing.
 */
async function driveTime(a, b) {
  const straight = haversineKm(a, b);
  if (straight == null) return null;
  const fallback = { minutes: estimateMinutes(straight), km: straight, source: 'estimate' };
  if (isDisabled()) return fallback;

  const key = cacheKey(a, b);
  if (cache.has(key)) return cache.get(key);

  try {
    const url = `${ENDPOINT}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`;
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return fallback;
    const route = (await response.json())?.routes?.[0];
    if (!route) return fallback;
    const result = {
      minutes: Math.max(1, Math.round(route.duration / 60)),
      km: Number((route.distance / 1000).toFixed(2)),
      source: 'road',
    };
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(key, result);
    return result;
  } catch {
    return fallback;
  }
}

module.exports = { driveTime, estimateMinutes };
