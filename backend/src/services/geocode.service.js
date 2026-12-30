/**
 * Address -> coordinates using OpenStreetMap Nominatim (free, no API key).
 *
 * Nominatim's usage policy asks for an identifying User-Agent and at most one
 * request per second, so lookups are queued and results are cached in memory.
 * Every failure resolves to null: callers must have a fallback, because a
 * geocoder outage should never block posting or claiming food.
 */
const ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const MIN_GAP_MS = 1100;
const TIMEOUT_MS = 5000;
const MAX_CACHE_ENTRIES = 500;

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

function isDisabled() {
  return String(process.env.GEOCODING_DISABLED || '').toLowerCase() === 'true';
}

function userAgent() {
  const contact = process.env.GEOCODER_CONTACT || 'https://github.com/Risi2004/FoodLoop-SLIIT-Mini-Hackathon';
  return `FoodLoop/1.0 (${contact})`;
}

async function lookup(address) {
  const wait = lastRequestAt + MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequestAt = Date.now();

  const params = new URLSearchParams({ q: address, format: 'jsonv2', limit: '1' });
  // Bias results to the countries the app serves; set to an empty string to search worldwide
  const countries = process.env.GEOCODE_COUNTRY_CODES ?? 'lk';
  if (countries) params.set('countrycodes', countries);

  const response = await fetch(`${ENDPOINT}?${params}`, {
    headers: { 'User-Agent': userAgent(), Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Nominatim responded ${response.status}`);

  const [match] = await response.json();
  const lat = Number(match?.lat);
  const lng = Number(match?.lon);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

/**
 * @param {String} address free-text address
 * @returns {Promise<{lat: Number, lng: Number} | null>} null when not found or unavailable
 */
async function geocodeAddress(address) {
  const key = String(address || '').trim().toLowerCase();
  if (!key || isDisabled()) return null;
  if (cache.has(key)) return cache.get(key);

  const result = queue.then(() => lookup(key)).then(
    (point) => {
      // Cache "not found" too, so a bad address is not looked up repeatedly
      if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value);
      cache.set(key, point);
      return point;
    },
    (err) => {
      console.warn(`[geocode] lookup failed for "${key}": ${err.message}`);
      return null;
    }
  );
  queue = result;
  return result;
}

/** Run a Nominatim call through the same one-per-second queue as lookups. */
function queued(task) {
  const result = queue.then(async () => {
    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
    return task();
  });
  queue = result.catch(() => null);
  return result;
}

async function nominatim(path, params) {
  const response = await fetch(`https://nominatim.openstreetmap.org/${path}?${new URLSearchParams(params)}`, {
    headers: { 'User-Agent': userAgent(), Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Nominatim responded ${response.status}`);
  return response.json();
}

const reverseCache = new Map();

/**
 * Point -> a readable address, for filling the address box after a donor or
 * receiver drops a pin. Resolves to null when nothing is found or the service is down.
 */
async function reverseGeocode(point) {
  if (isDisabled()) return null;
  const key = `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`;
  if (reverseCache.has(key)) return reverseCache.get(key);
  try {
    const data = await queued(() =>
      nominatim('reverse', { lat: point.lat, lon: point.lng, format: 'jsonv2', zoom: '18', addressdetails: '0' })
    );
    const address = data?.display_name || null;
    if (reverseCache.size >= MAX_CACHE_ENTRIES) reverseCache.delete(reverseCache.keys().next().value);
    reverseCache.set(key, address);
    return address;
  } catch (err) {
    console.warn(`[geocode] reverse failed: ${err.message}`);
    return null;
  }
}

/** Free-text search -> up to 5 { label, lat, lng } matches for a search box. */
async function searchAddresses(text) {
  const q = String(text || '').trim();
  if (!q || q.length < 3 || isDisabled()) return [];
  try {
    const params = { q, format: 'jsonv2', limit: '5' };
    const countries = process.env.GEOCODE_COUNTRY_CODES ?? 'lk';
    if (countries) params.countrycodes = countries;
    const rows = await queued(() => nominatim('search', params));
    return (rows || [])
      .map((row) => ({ label: row.display_name, lat: Number(row.lat), lng: Number(row.lon) }))
      .filter((row) => Number.isFinite(row.lat) && Number.isFinite(row.lng));
  } catch (err) {
    console.warn(`[geocode] search failed: ${err.message}`);
    return [];
  }
}

module.exports = { geocodeAddress, reverseGeocode, searchAddresses };
