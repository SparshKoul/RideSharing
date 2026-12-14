import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet';

// divIcon instead of Leaflet's default image marker, whose asset paths break under Vite
const marker = (size, radius, ring = '#ffffff') =>
  L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:${radius};background:#000;border:3px solid ${ring};box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>`,
  });

const PICKUP_ICON = marker(18, '50%');
const DESTINATION_ICON = marker(16, '2px');
const CAR_ICON = L.divIcon({
  className: '',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  html: '<div style="width:34px;height:34px;border-radius:50%;background:#000;border:3px solid #05944f;box-shadow:0 1px 4px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 17h6"/></svg></div>',
});

const hasCoords = (loc) => Number.isFinite(loc?.lat) && Number.isFinite(loc?.lng);

/** Refit when the route changes, or once when the driver first shows up; live moves don't steal the view. */
function FitRoute({ points, fitKey }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(points, { padding: [40, 40], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when fitKey changes
  }, [map, fitKey]);
  return null;
}

export default function MapPanel({ pickup, destination, routeGeometry, driverLocation, height = 'h-72 sm:h-96', animateRoute = false }) {
  const ready = hasCoords(pickup) && hasCoords(destination);
  const [pLat, pLng, dLat, dLng] = ready ? [pickup.lat, pickup.lng, destination.lat, destination.lng] : [];

  // Road path from the server when available, otherwise a straight line
  const routePoints = useMemo(
    () => (pLat == null ? [] : routeGeometry?.length > 1 ? routeGeometry : [[pLat, pLng], [dLat, dLng]]),
    [pLat, pLng, dLat, dLng, routeGeometry]
  );

  const car = hasCoords(driverLocation) ? [driverLocation.lat, driverLocation.lng] : null;
  const fitKey = `${pLat},${pLng},${dLat},${dLng},${routePoints.length},${Boolean(car)}`;
  const fitPoints = car ? [...routePoints, car] : routePoints;

  return (
    <div className={`relative w-full ${height} overflow-hidden rounded-2xl bg-[#eef1ef]`}>
      {ready ? (
        <MapContainer center={[pLat, pLng]} zoom={12} scrollWheelZoom={false} className="absolute inset-0">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitRoute points={fitPoints} fitKey={fitKey} />
          <Polyline
            // Re-mount per route so the draw-in animation replays when the route changes.
            key={animateRoute ? routePoints.map((p) => p.join(',')).join(';') : 'route'}
            positions={routePoints}
            pathOptions={{ color: '#000000', weight: 4, className: animateRoute ? 'route-draw' : undefined }}
          />
          <Marker position={[pLat, pLng]} icon={PICKUP_ICON}>
            <Tooltip>Pickup: {pickup.name}</Tooltip>
          </Marker>
          <Marker position={[dLat, dLng]} icon={DESTINATION_ICON}>
            <Tooltip>Dropoff: {destination.name}</Tooltip>
          </Marker>
          {car && (
            <Marker position={car} icon={CAR_ICON}>
              <Tooltip>Driver's live location</Tooltip>
            </Marker>
          )}
        </MapContainer>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-[#5e5e5e]">
          Select a pickup and dropoff to see the route
        </div>
      )}

      {/* Route summary */}
      {pickup && destination && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[400] sm:inset-x-4 sm:bottom-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-white px-4 py-3 text-sm text-black shadow-[0_2px_8px_rgba(0,0,0,0.16)]">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-black" aria-hidden="true" />
              <span className="sr-only">From </span>
              <span className="truncate font-medium">{pickup.name}</span>
            </div>
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="h-2.5 w-2.5 shrink-0 bg-black" aria-hidden="true" />
              <span className="sr-only">To </span>
              <span className="truncate font-medium">{destination.name}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
