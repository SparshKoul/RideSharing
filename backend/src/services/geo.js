/**
 * OpenStreetMap geocoding (Nominatim) and road routing (OSRM), plus fare maths.
 * Uses the global fetch; no API keys needed.
 */

const NOMINATIM = 'https://nominatim.openstreetmap.org';
const OSRM = 'https://router.project-osrm.org';
const USER_AGENT = process.env.GEO_USER_AGENT || 'RideEzz/1.0 (ride-hailing demo)';
const TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 1000;
const MAX_QUEUE = 20;

export const DRIVER_SHARE = 0.82;

// ---------- pure helpers ----------

const toNum = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));

/** { lat, lng } when both are valid coordinates (numbers or numeric strings), otherwise null. */
export const toLatLng = (lat, lng) => {
  const la = toNum(lat);
  const ln = toNum(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
  return { lat: la, lng: ln };
};

export const haversineKm = (a, b) => {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

/** Pickup and drop closer than 100 m count as the same place. */
export const isSamePlace = (a, b) => haversineKm(a, b) < 0.1;

const round1 = (n) => Math.round(n * 10) / 10;

/** Straight line × 1.3 at 25 km/h, used when OSRM is unavailable. */
export const fallbackRoute = (from, to) => {
  const distanceKm = round1(haversineKm(from, to) * 1.3);
  return {
    distanceKm,
    durationMins: Math.max(1, Math.round((distanceKm / 25) * 60)),
    geometry: [[from.lat, from.lng], [to.lat, to.lng]],
    estimated: true,
  };
};

export const fareFor = (category, distanceKm, durationMins) =>
  Math.round(
    (Number(category?.base_fare) || 0) +
      distanceKm * (Number(category?.rate_per_km) || 0) +
      durationMins * (Number(category?.rate_per_min) || 0)
  );

export const driverEarningsFor = (fare) => Math.round(fare * DRIVER_SHARE);

export const toPlace = (item) => {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  const address = item.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  return {
    id: `osm:${String(item.osm_type || '').charAt(0).toUpperCase()}${item.osm_id ?? ''}`,
    name: item.name || address.split(',')[0],
    address,
    lat,
    lng,
  };
};

// ---------- network ----------

const cache = new Map();

const cached = (key) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit;
  cache.delete(key);
  return null;
};

const remember = (key, value) => {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), value });
  return value;
};

const fetchJson = async (url) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`Upstream HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

// Nominatim's usage policy allows ~1 request/second, so calls are chained and spaced out.
let chain = Promise.resolve();
let lastCallAt = 0;
let queued = 0;

const nominatim = async (path, params) => {
  const url = `${NOMINATIM}${path}?${new URLSearchParams({ format: 'jsonv2', ...params })}`;
  const hit = cached(url);
  if (hit) return hit.value;
  if (queued >= MAX_QUEUE) throw Object.assign(new Error('Geocoder busy'), { busy: true });

  queued += 1;
  const run = chain.then(async () => {
    const wait = lastCallAt + 1000 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    try {
      return await fetchJson(url);
    } finally {
      lastCallAt = Date.now();
    }
  });
  chain = run.catch(() => {});
  try {
    return remember(url, await run);
  } finally {
    queued -= 1;
  }
};

/** Up to 6 places in India matching `q`, nudged towards `near` when given. */
export const searchPlaces = async (q, near) => {
  const params = { q, countrycodes: 'in', limit: '6' };
  if (near) {
    const d = 0.5;
    params.viewbox = [near.lng - d, near.lat + d, near.lng + d, near.lat - d].join(',');
  }
  const rows = await nominatim('/search', params);
  return (Array.isArray(rows) ? rows : []).slice(0, 6).map(toPlace);
};

/** Address for a point; falls back to a "Pinned location" place when nothing is found. */
export const reversePlace = async ({ lat, lng }) => {
  const row = await nominatim('/reverse', { lat: String(lat), lon: String(lng), zoom: '18' });
  if (!row || row.error) {
    return { id: null, name: 'Pinned location', address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`, lat, lng };
  }
  return { ...toPlace(row), lat, lng };
};

/** Road route via OSRM; straight-line estimate when OSRM fails. */
export const routeBetween = async (from, to) => {
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `${OSRM}/route/v1/driving/${coords}?overview=simplified&geometries=geojson`;
  const hit = cached(url);
  if (hit) return hit.value;
  try {
    const body = await fetchJson(url);
    const best = body?.routes?.[0];
    if (body?.code !== 'Ok' || !best) throw new Error('No route');
    return remember(url, {
      distanceKm: round1(best.distance / 1000),
      durationMins: Math.max(1, Math.round(best.duration / 60)),
      geometry: best.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      estimated: false,
    });
  } catch {
    return fallbackRoute(from, to);
  }
};
