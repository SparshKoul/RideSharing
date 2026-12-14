/**
 * HTTP client for the RideEzz Express backend (see docs/API_CONTRACT.md).
 * Adapters turn the snake_case rows into the camelCase shapes the UI uses.
 */

import { RIDE_CATEGORIES } from '../data/rideCategories';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
const TOKEN_KEY = 'rideezz_auth_token';

// Category rows from before slugs existed are matched by their seeded UUID.
const CATEGORY_SLUGS = {
  '20000000-0000-0000-0000-000000000001': 'moto',
  '20000000-0000-0000-0000-000000000002': 'economy',
  '20000000-0000-0000-0000-000000000003': 'comfort',
  '20000000-0000-0000-0000-000000000004': 'xl',
  '20000000-0000-0000-0000-000000000005': 'electric',
  '20000000-0000-0000-0000-000000000006': 'black',
};

export const getAuthToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setAuthToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable - auth will be in-memory only */
  }
};

async function request(path, { method = 'GET', body, auth = true, signal } = {}) {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error("Can't reach the server. Check your connection and try again.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ----------------------------- adapters ----------------------------- */

const num = (value) => (value == null || value === '' ? null : Number(value));

/** A place is { id, name, address, lat, lng }; places without an id get one from their coordinates. */
export const adaptPlace = (place) => {
  if (!place) return null;
  const lat = num(place.lat);
  const lng = num(place.lng);
  return { ...place, lat, lng, id: place.id || `place:${lat},${lng}` };
};

export const adaptCategory = (row) => {
  if (!row) return null;
  const slug = row.slug || CATEGORY_SLUGS[row.id] || row.id;
  const local = RIDE_CATEGORIES.find((c) => c.id === slug) || {};
  return {
    ...local,
    id: slug,
    uuid: row.id,
    // Display names come from the frontend catalog so branding matches everywhere; prices come from the DB.
    name: local.name ?? row.name,
    baseFare: Number(row.base_fare ?? local.baseFare),
    ratePerKm: Number(row.rate_per_km ?? local.ratePerKm),
    ratePerMin: Number(row.rate_per_min ?? local.ratePerMin),
    capacity: Number(row.capacity ?? local.capacity),
  };
};

export const adaptDriver = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    rating: num(row.rating),
    tripsCompleted: Number(row.trips_completed ?? 0),
    vehicle: row.vehicle_jsonb || null,
    isOnline: Boolean(row.is_online),
  };
};

export const adaptRide = (row) => {
  if (!row) return null;
  const driverLocation = row.driver_location;
  return {
    id: row.id,
    riderId: row.rider_id,
    driverId: row.driver_id,
    riderName: row.riderName || 'Rider',
    pickup: adaptPlace(row.pickup),
    destination: adaptPlace(row.destination),
    category: adaptCategory(row.category),
    distanceKm: num(row.distance_km),
    durationMins: num(row.duration_mins),
    routeGeometry: Array.isArray(row.route_geometry) && row.route_geometry.length > 1 ? row.route_geometry : null,
    estimatedFare: Number(row.estimated_fare ?? row.final_fare ?? 0),
    // A ride has a final fare only once it is completed
    finalFare: row.status === 'completed' && row.final_fare != null ? Number(row.final_fare) : null,
    driverEarnings: Number(row.driver_earnings ?? 0),
    paymentMethod: row.payment_method || null,
    paymentStatus: row.payment_status || null,
    otp: row.otp ?? null,
    driverLocation:
      driverLocation && Number.isFinite(Number(driverLocation.lat))
        ? { lat: Number(driverLocation.lat), lng: Number(driverLocation.lng), at: driverLocation.at }
        : null,
    status: row.status,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    assignedDriver: adaptDriver(row.assignedDriver),
    cancellationReason: row.cancellation_reason || null,
    rating: row.rating ?? null,
    ratingFeedback: row.rating_feedback || '',
  };
};

// Endpoints whose response shape the contract leaves open: use it when it is a ride.
const maybeRide = (row) => (row?.id && row?.status ? adaptRide(row) : null);

/* ------------------------------- auth ------------------------------- */

export const login = async (email, password, role) => {
  const data = await request('/auth/login', {
    method: 'POST',
    body: { email, password, ...(role ? { role } : {}) },
    auth: false,
  });
  setAuthToken(data.token);
  return data;
};

export const register = async (payload) => {
  const data = await request('/auth/register', { method: 'POST', body: payload, auth: false });
  setAuthToken(data.token);
  return data;
};

export const me = () => request('/auth/me');

/* ------------------------------ catalog ----------------------------- */

export const getCategories = async () => (await request('/categories')).map(adaptCategory);

/* -------------------------------- geo ------------------------------- */

export const geoSearch = async (q, near, signal) => {
  const params = new URLSearchParams({ q });
  if (Number.isFinite(near?.lat) && Number.isFinite(near?.lng)) {
    params.set('lat', near.lat);
    params.set('lng', near.lng);
  }
  return (await request(`/geo/search?${params}`, { auth: false, signal })).map(adaptPlace);
};

export const reverseGeocode = async (lat, lng) =>
  adaptPlace(await request(`/geo/reverse?${new URLSearchParams({ lat, lng })}`, { auth: false }));

/** → { distanceKm, durationMins, geometry, estimated, options: [{ categoryId, slug, name, capacity, fare }] } */
export const quoteRide = (pickup, destination, signal) =>
  request('/rides/quote', {
    method: 'POST',
    auth: false,
    signal,
    body: { pickup: { lat: pickup.lat, lng: pickup.lng }, destination: { lat: destination.lat, lng: destination.lng } },
  });

/* ------------------------------- rides ------------------------------ */

export const getRides = async () => (await request('/rides')).map(adaptRide);

export const getRide = async (id) => adaptRide(await request(`/rides/${id}`));

const toPlace = ({ name, address, lat, lng }) => ({ name, address: address || name, lat, lng });

export const bookRide = async ({ pickup, destination, category, paymentMethod }) =>
  adaptRide(
    await request('/rides/book', {
      method: 'POST',
      body: {
        pickup: toPlace(pickup),
        destination: toPlace(destination),
        categoryId: category.id,
        paymentMethod,
      },
    })
  );

export const updateRideStatus = async (id, status, extra = {}) =>
  adaptRide(await request(`/rides/${id}/status`, { method: 'POST', body: { status, ...extra } }));

export const submitRating = (id, rating, feedback) =>
  request(`/rides/${id}/rate`, { method: 'POST', body: { rating, feedback } });

export const acceptRide = async (id) =>
  adaptRide(await request(`/rides/${id}/accept`, { method: 'POST', body: {} }));

export const postDriverLocation = (rideId, { lat, lng }) =>
  request(`/rides/${rideId}/location`, { method: 'POST', body: { lat, lng } });

export const cashCollected = async (rideId) =>
  maybeRide(await request(`/rides/${rideId}/cash-collected`, { method: 'POST', body: {} }));

/* ------------------------------ drivers ----------------------------- */

export const getMyDriverProfile = async () => adaptDriver(await request('/drivers/me'));

export const updateMyDriverProfile = async (patch) =>
  adaptDriver(await request('/drivers/me', { method: 'PATCH', body: patch }));

export const updateDriverStatus = async ({ online, lat, lng }) =>
  adaptDriver(
    await request('/drivers/me/status', {
      method: 'POST',
      body: { online, ...(Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : {}) },
    })
  );

/* ----------------------------- app state ---------------------------- */

export const getState = () => request('/state');

export const saveState = (partial) =>
  request('/state', { method: 'PUT', body: partial });

/* ------------------------------ payments ---------------------------- */

/** → { keyId, orderId, amount, currency, name, description, prefill } */
export const createPaymentOrder = (rideId) =>
  request('/payments/order', { method: 'POST', body: { rideId } });

export const verifyPayment = async (payload) =>
  maybeRide(await request('/payments/verify', { method: 'POST', body: payload }));

/* ---------------------------- live events --------------------------- */

/**
 * Server-sent events for ride changes. Reconnects with exponential backoff (1 s → 30 s).
 * handlers: { onRide(ride), onRequest(ride), onRequestClosed(id), onOpen() }. Returns a close function.
 */
export function openEventStream({ onRide, onRequest, onRequestClosed, onOpen } = {}) {
  let source = null;
  let timer = null;
  let attempt = 0;
  let closed = false;

  const parse = (handler, map) => (event) => {
    try {
      handler?.(map(JSON.parse(event.data)));
    } catch {
      /* malformed event - the fallback poll will catch up */
    }
  };

  const connect = () => {
    const token = getAuthToken();
    if (closed || !token || typeof EventSource === 'undefined') return;
    source = new EventSource(`${BASE_URL}/events?token=${encodeURIComponent(token)}`);
    source.onopen = () => {
      attempt = 0;
      onOpen?.();
    };
    source.addEventListener('ride', parse(onRide, adaptRide));
    source.addEventListener('request', parse(onRequest, adaptRide));
    source.addEventListener('request_closed', parse(onRequestClosed, (data) => data.id));
    source.onerror = () => {
      source.close();
      if (closed) return;
      timer = window.setTimeout(connect, Math.min(30000, 1000 * 2 ** attempt));
      attempt += 1;
    };
  };

  connect();
  return () => {
    closed = true;
    window.clearTimeout(timer);
    source?.close();
  };
}

/* ------------------------------ health ------------------------------ */

export const health = async () => {
  const root = BASE_URL.replace(/\/api\/?$/, '');
  const response = await fetch(`${root}/health`);
  return response.json();
};
