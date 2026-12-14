import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet';
import { generateRoutePoints } from '../utils/routeSimulator';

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
const VEHICLE_ICON = marker(24, '50%', '#05944f');

// shortcut: vehicle position is derived from ride status, not GPS; replace with live driver coordinates once the backend streams them
const VEHICLE_PROGRESS = { driver_assigned: 0, driver_arriving: 0, in_progress: 0.5, completed: 1 };

const hasCoords = (loc) => Number.isFinite(loc?.lat) && Number.isFinite(loc?.lng);

function FitRoute({ points }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(points, { padding: [40, 40] });
  }, [map, points]);
  return null;
}

export default function MapPanel({ pickup, destination, activeStatus, height = 'h-72 sm:h-96' }) {
  const ready = hasCoords(pickup) && hasCoords(destination);
  const [pLat, pLng, dLat, dLng] = ready
    ? [pickup.lat, pickup.lng, destination.lat, destination.lng]
    : [];
  // Memoised on coordinates so FitRoute only refits when the route actually changes
  const routePoints = useMemo(
    () =>
      pLat == null
        ? []
        : generateRoutePoints({ lat: pLat, lng: pLng }, { lat: dLat, lng: dLng }, 24),
    [pLat, pLng, dLat, dLng]
  );

  const progress = VEHICLE_PROGRESS[activeStatus];
  const vehiclePoint =
    progress != null && routePoints.length
      ? routePoints[Math.round(progress * (routePoints.length - 1))]
      : null;

  return (
    <div className={`relative w-full ${height} overflow-hidden rounded-2xl bg-[#eef1ef]`}>
      {ready ? (
        <MapContainer center={routePoints[0]} zoom={12} scrollWheelZoom={false} className="absolute inset-0">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitRoute points={routePoints} />
          <Polyline positions={routePoints} pathOptions={{ color: '#000000', weight: 4 }} />
          <Marker position={[pLat, pLng]} icon={PICKUP_ICON}>
            <Tooltip>Pickup: {pickup.name}</Tooltip>
          </Marker>
          <Marker position={[dLat, dLng]} icon={DESTINATION_ICON}>
            <Tooltip>Dropoff: {destination.name}</Tooltip>
          </Marker>
          {vehiclePoint && (
            <Marker position={vehiclePoint} icon={VEHICLE_ICON}>
              <Tooltip>Your ride</Tooltip>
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
